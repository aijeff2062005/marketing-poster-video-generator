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
            is_html_player = payload.get("output_format") == "html_player"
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
                skip_mp4_render=is_html_player,
            )

        storage_key = None
        if result.get("video_path"):
            try:
                from api.dependencies import get_artifact_storage
                from pathlib import Path

                storage = get_artifact_storage()
                storage_key = f"public/generated/{job_id}/final_video.mp4"
                storage.upload_file(Path(result["video_path"]), storage_key, content_type="video/mp4")
            except Exception as upload_exc:
                log_event(logger, logging.WARNING, "prompt_video_s3_upload_skipped", job_id=job_id, error=upload_exc)

        is_lecture = payload.get("content_style") == "lecture"
        _write_status(
            {
                "job_id": job_id,
                "status": "completed",
                "output_format": payload.get("output_format", "mp4"),
                "quality": payload.get("quality", "final"),
                "video_url": f"/v1/projects/generated/{job_id}/video" if result.get("video_path") else None,
                "player_url": f"/v1/lectures/{job_id}/player" if is_lecture else None,
                "video_path": result.get("video_path"),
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


@broker.task(task_name="edu_media.generate_full_lecture_video")
async def generate_full_lecture_video(job_id: str, payload: dict) -> None:
    """Render a multi-section long-form lecture video and merge with A/V-sync-safe FFmpeg concat."""
    import json
    import subprocess
    from datetime import datetime, timezone
    from pathlib import Path as _Path
    from common.paths import runtime_dir
    from director_engine.agent import DirectorAgent
    from director_engine.lecture_prompt import (
        LECTURE_DIRECTOR_SYSTEM_PROMPT,
        LECTURE_HTML_SCENE_SYSTEM_PROMPT,
    )
    from workflows.prompt_to_video import run_prompt_to_video

    out_dir = runtime_dir() / "generated" / job_id
    out_dir.mkdir(parents=True, exist_ok=True)
    status_path = out_dir / "status.json"
    sections = payload.get("sections") or []
    total_sections = len(sections)

    def _write_status(data: dict) -> None:
        data["updated_at"] = datetime.now(timezone.utc).isoformat()
        status_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")

    _write_status(
        {
            "job_id": job_id,
            "status": "running",
            "mode": "full_lecture_video",
            "quality": payload.get("quality", "final"),
            "completed_sections": 0,
            "total_sections": total_sections,
        }
    )

    prev_ref = os.environ.get("TTS_REFERENCE_AUDIO_PATH")
    voice = payload.get("voice")
    if voice:
        for _base in (_Path("/secrets"), _Path("/app/secrets"), _Path("/secrets/voice_bank_clean"), _Path("/app/secrets/voice_bank_clean")):
            _cand = _base / voice
            if _cand.is_file():
                os.environ["TTS_REFERENCE_AUDIO_PATH"] = str(_cand)
                break

    bgm_path = None
    if payload.get("enable_bgm", False):
        bgm_name = payload.get("bgm_name") or "truyen_cam_hung_uplifting.mp3"
        for _bgm_dir in (_Path("/app/assets/bgm"), _Path(__file__).resolve().parents[2] / "assets" / "bgm"):
            _cand_bgm = _bgm_dir / bgm_name
            if _cand_bgm.is_file():
                bgm_path = _cand_bgm
                break

    try:
        director = DirectorAgent(
            api_base=os.environ.get("LLM_GATE_BASE_URL") or None,
            api_key=os.environ.get("LLM_GATE_API_KEY") or None,
            model_name=os.environ.get("LLM_GATE_MODEL") or None,
            system_prompt=LECTURE_DIRECTOR_SYSTEM_PROMPT,
            html_system_prompt=LECTURE_HTML_SCENE_SYSTEM_PROMPT,
        )

        is_html_player = payload.get("output_format") == "html_player"
        section_videos: list[_Path] = []
        for idx, sec in enumerate(sections, start=1):
            sec_dir = out_dir / f"section_{idx:02d}"
            sec_dir.mkdir(parents=True, exist_ok=True)
            existing_mp4 = sec_dir / "final_video.mp4"
            existing_sb = sec_dir / "storyboard.json"
            if is_html_player and existing_sb.is_file() and existing_sb.stat().st_size > 100:
                _write_status(
                    {
                        "job_id": job_id,
                        "status": "running",
                        "mode": "full_lecture_html_player",
                        "output_format": "html_player",
                        "completed_sections": idx,
                        "total_sections": total_sections,
                        "player_url": f"/v1/lectures/{job_id}/player",
                    }
                )
                continue
            if not is_html_player and existing_mp4.is_file() and existing_mp4.stat().st_size > 10_000:
                section_videos.append(existing_mp4)
                _write_status(
                    {
                        "job_id": job_id,
                        "status": "running",
                        "mode": "full_lecture_video",
                        "quality": payload.get("quality", "final"),
                        "completed_sections": idx,
                        "total_sections": total_sections,
                    }
                )
                continue
            res = await asyncio.to_thread(
                run_prompt_to_video,
                sec["prompt"],
                sec_dir,
                theme="modern-light",
                target_duration_sec=sec.get("target_duration_sec", 45),
                allow_image_scenes=payload.get("allow_image_scenes", True),
                creative_mode="dynamic_html",
                quality=payload.get("quality", "final"),
                aspect_ratio=payload.get("aspect_ratio", "16:9"),
                bgm_path=bgm_path,
                director=director,
                skip_mp4_render=is_html_player,
            )
            if not is_html_player and res.get("video_path"):
                section_videos.append(_Path(res["video_path"]))
            _write_status(
                {
                    "job_id": job_id,
                    "status": "running",
                    "mode": "full_lecture_html_player" if is_html_player else "full_lecture_video",
                    "output_format": "html_player" if is_html_player else "mp4",
                    "quality": payload.get("quality", "final"),
                    "completed_sections": idx,
                    "total_sections": total_sections,
                    "player_url": f"/v1/lectures/{job_id}/player",
                }
            )

        if is_html_player:
            _write_status(
                {
                    "job_id": job_id,
                    "status": "completed",
                    "mode": "full_lecture_html_player",
                    "output_format": "html_player",
                    "completed_sections": total_sections,
                    "total_sections": total_sections,
                    "player_url": f"/v1/lectures/{job_id}/player",
                    "video_url": None,
                }
            )
            return

        final_mp4 = out_dir / "final_video.mp4"
        if len(section_videos) == 1:
            final_mp4.write_bytes(section_videos[0].read_bytes())
        else:
            # A/V-sync-safe concat with 0.6s breathing pause & 0.35s smooth fade between sections
            cmd: list[str] = ["ffmpeg", "-y"]
            for vp in section_videos:
                cmd.extend(["-i", str(vp)])
            filter_parts: list[str] = []
            concat_inputs: list[str] = []
            n_sec = len(section_videos)
            for i in range(n_sec):
                v_chain = f"[{i}:v]setpts=PTS-STARTPTS"
                a_chain = f"[{i}:a]aresample=44100,aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS"
                if i > 0:
                    v_chain += ",fade=t=in:st=0:d=0.35"
                    a_chain += ",afade=t=in:st=0:d=0.25"
                if i < n_sec - 1:
                    v_chain += ",tpad=stop_mode=clone:stop_duration=0.7"
                    a_chain += ",apad=pad_dur=0.7"
                filter_parts.append(f"{v_chain}[v{i}]")
                filter_parts.append(f"{a_chain}[a{i}]")
                concat_inputs.append(f"[v{i}][a{i}]")
            filter_complex = (
                ";".join(filter_parts)
                + f";{''.join(concat_inputs)}concat=n={len(section_videos)}:v=1:a=1[vout][aout]"
            )
            cmd.extend(
                [
                    "-filter_complex",
                    filter_complex,
                    "-map",
                    "[vout]",
                    "-map",
                    "[aout]",
                    "-c:v",
                    "libx264",
                    "-preset",
                    "fast",
                    "-crf",
                    "20",
                    "-pix_fmt",
                    "yuv420p",
                    "-c:a",
                    "aac",
                    "-b:a",
                    "192k",
                    "-movflags",
                    "+faststart",
                    str(final_mp4),
                ]
            )
            subprocess.run(cmd, check=True, capture_output=True)

        storage_key = None
        try:
            from api.dependencies import get_artifact_storage

            storage = get_artifact_storage()
            storage_key = f"public/generated/{job_id}/final_video.mp4"
            storage.upload_file(final_mp4, storage_key, content_type="video/mp4")
        except Exception as upload_exc:
            log_event(logger, logging.WARNING, "full_lecture_s3_upload_skipped", job_id=job_id, error=upload_exc)

        _write_status(
            {
                "job_id": job_id,
                "status": "completed",
                "mode": "full_lecture_video",
                "quality": payload.get("quality", "final"),
                "completed_sections": total_sections,
                "total_sections": total_sections,
                "video_url": f"/v1/projects/generated/{job_id}/video",
                "video_path": str(final_mp4),
                "storage_key": storage_key,
            }
        )
    except Exception as exc:
        _write_status({"job_id": job_id, "status": "failed", "error": str(exc)})
        log_event(logger, logging.ERROR, "full_lecture_job_failed", job_id=job_id, error=exc)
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
