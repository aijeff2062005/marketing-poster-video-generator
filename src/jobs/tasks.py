import logging
import os
import socket
import asyncio

from common.env import get_env_optional
from common.logging_utils import log_event
from jobs.broker import broker

logger = logging.getLogger("edu_media.jobs")
HEARTBEAT_SECONDS = int(get_env_optional("JOB_HEARTBEAT_SECONDS") or "60")


async def _heartbeat_step(runner, run_id: str, stage: str, worker_id: str, stop_signal: asyncio.Event) -> None:
    while not stop_signal.is_set():
        try:
            await asyncio.wait_for(stop_signal.wait(), timeout=HEARTBEAT_SECONDS)
            return
        except asyncio.TimeoutError:
            try:
                runner.renew_step_lease(run_id, stage, worker_id)
            except Exception as exc:
                log_event(logger, logging.WARNING, "project_step_heartbeat_failed", run_id=run_id, stage=stage, worker_id=worker_id, error=exc)


@broker.task(task_name="edu_media.ping")
async def ping() -> str:
    return "pong"


@broker.task(task_name="edu_media.generate_poster")
async def generate_poster(poster_id: str) -> None:
    from api.dependencies import get_poster_service

    await get_poster_service().process(poster_id)


@broker.task(task_name="edu_media.generate_course_thumbnail")
async def generate_course_thumbnail(thumbnail_id: str) -> None:
    from api.dependencies import get_course_thumbnail_service

    await asyncio.to_thread(get_course_thumbnail_service().process, thumbnail_id)


@broker.task(task_name="edu_media.generate_prompt_video")
async def generate_prompt_video(job_id: str, payload: dict) -> None:
    import json
    from datetime import datetime, timezone
    from common.paths import runtime_dir
    from director_engine.models import VideoStoryboard
    from workflows.prompt_to_video import render_from_storyboard, run_prompt_to_video

    out_dir = runtime_dir() / "generated" / job_id
    out_dir.mkdir(parents=True, exist_ok=True)
    status_path = out_dir / "status.json"

    def _write_status(data: dict) -> None:
        data["updated_at"] = datetime.now(timezone.utc).isoformat()
        status_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")

    _write_status({"job_id": job_id, "status": "running", "quality": payload.get("quality", "final")})
    prev_ref = os.environ.get("TTS_REFERENCE_AUDIO_PATH")
    voice = payload.get("voice")
    if voice:
        from pathlib import Path as _Path

        for _base in (_Path("/secrets"), _Path("/app/secrets"), _Path("/secrets/voice_bank_clean"), _Path("/app/secrets/voice_bank_clean")):
            _cand = _base / voice
            if _cand.is_file():
                os.environ["TTS_REFERENCE_AUDIO_PATH"] = str(_cand)
                break
    bgm_path = None
    if payload.get("enable_bgm", True):
        from pathlib import Path as _Path

        bgm_name = payload.get("bgm_name") or "truyen_cam_hung_uplifting.mp3"
        for _bgm_dir in (_Path("/app/assets/bgm"), _Path(__file__).resolve().parents[2] / "assets" / "bgm"):
            _cand_bgm = _bgm_dir / bgm_name
            if _cand_bgm.is_file():
                bgm_path = _cand_bgm
                break
    try:
        if "storyboard" in payload and payload["storyboard"]:
            sb = VideoStoryboard.model_validate(payload["storyboard"])
            result = await asyncio.to_thread(
                render_from_storyboard,
                sb,
                out_dir,
                quality=payload.get("quality", "final"),
                bgm_path=bgm_path,
            )
        else:
            director_override = None
            if payload.get("content_style") == "lecture":
                from director_engine.agent import DirectorAgent
                from director_engine.lecture_prompt import (
                    LECTURE_DIRECTOR_SYSTEM_PROMPT,
                    LECTURE_HTML_SCENE_SYSTEM_PROMPT,
                )

                director_override = DirectorAgent(
                    api_base=os.environ.get("LLM_GATE_BASE_URL") or None,
                    api_key=os.environ.get("LLM_GATE_API_KEY") or None,
                    model_name=os.environ.get("LLM_GATE_MODEL") or None,
                    system_prompt=LECTURE_DIRECTOR_SYSTEM_PROMPT,
                    html_system_prompt=LECTURE_HTML_SCENE_SYSTEM_PROMPT,
                )
            result = await asyncio.to_thread(
                run_prompt_to_video,
                payload["prompt"],
                out_dir,
                theme=payload.get("theme", "auto"),
                target_duration_sec=payload.get("target_duration_sec", 35),
                allow_image_scenes=payload.get("allow_image_scenes", True),
                creative_mode=payload.get("creative_mode", "dynamic_html"),
                quality=payload.get("quality", "final"),
                aspect_ratio=payload.get("aspect_ratio", "9:16"),
                bgm_path=bgm_path,
                director=director_override,
            )

        storage_key = None
        try:
            from api.dependencies import get_artifact_storage
            from pathlib import Path

            storage = get_artifact_storage()
            storage_key = f"public/generated/{job_id}/final_video.mp4"
            storage.upload_file(Path(result["video_path"]), storage_key, content_type="video/mp4")
        except Exception as upload_exc:
            log_event(logger, logging.WARNING, "prompt_video_s3_upload_skipped", job_id=job_id, error=upload_exc)

        _write_status(
            {
                "job_id": job_id,
                "status": "completed",
                "quality": payload.get("quality", "final"),
                "video_url": f"/v1/projects/generated/{job_id}/video",
                "video_path": result["video_path"],
                "storage_key": storage_key,
                "timings": result.get("timings"),
                "storyboard": result.get("storyboard"),
            }
        )
    except Exception as exc:
        _write_status({"job_id": job_id, "status": "failed", "error": str(exc)})
        log_event(logger, logging.ERROR, "prompt_video_job_failed", job_id=job_id, error=exc)
        raise
    finally:
        if voice:
            if prev_ref is None:
                os.environ.pop("TTS_REFERENCE_AUDIO_PATH", None)
            else:
                os.environ["TTS_REFERENCE_AUDIO_PATH"] = prev_ref
        try:
            from common.cleanup import cleanup_runtime_storage

            cleanup_runtime_storage(active_job_id=job_id)
        except Exception as cleanup_exc:
            log_event(logger, logging.WARNING, "runtime_cleanup_skipped", job_id=job_id, error=cleanup_exc)


@broker.task(task_name="edu_media.run_project_step")
async def run_project_step(project_id: str, run_id: str, stage: str) -> None:
    from api.dependencies import get_project_pipeline_service, get_project_runner

    runner = get_project_runner()
    worker_id = os.getenv("WORKER_ID") or f"{socket.gethostname()}:{os.getpid()}"
    try:
        if not runner.claim_step(run_id, stage, worker_id):
            return
    except ValueError:
        log_event(logger, logging.WARNING, "project_step_stale_discarded", run_id=run_id, stage=stage, worker_id=worker_id)
        return
    stop_signal = asyncio.Event()
    heartbeat_task = asyncio.create_task(_heartbeat_step(runner, run_id, stage, worker_id, stop_signal))
    try:
        await get_project_pipeline_service().run_stage(project_id, run_id, stage)
        if not runner.finish_step(run_id, stage, worker_id=worker_id):
            log_event(
                logger,
                logging.WARNING,
                "project_step_finish_skipped",
                project_id=project_id,
                run_id=run_id,
                stage=stage,
                worker_id=worker_id,
            )
            return
        next_step = runner.next_pending_step(run_id)
        if next_step is None:
            runner.finish_run(run_id, "completed")
        else:
            await runner.enqueue_pending_step(run_id)
    except Exception as exc:
        try:
            finished = runner.finish_step(run_id, stage, error=str(exc), worker_id=worker_id)
        except ValueError:
            log_event(logger, logging.WARNING, "project_step_finish_run_gone", run_id=run_id, stage=stage)
            return
        if finished:
            runner.finish_run(run_id, "failed", str(exc))
        log_event(
            logger,
            logging.ERROR,
            "project_step_failed",
            project_id=project_id,
            run_id=run_id,
            stage=stage,
            error=exc,
            finish_recorded=finished,
        )
        raise
    finally:
        stop_signal.set()
        await heartbeat_task
