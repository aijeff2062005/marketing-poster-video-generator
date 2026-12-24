import json
from contextlib import suppress
from typing import NamedTuple

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, field_validator

from ..dependencies import get_project_pipeline_service, get_project_service, get_session_store

router = APIRouter(tags=["Video"])


class ByteRange(NamedTuple):
    start: int
    end: int


def _parse_range_header(value: str, size: int) -> ByteRange | None:
    raw = (value or "").strip()
    if not raw.startswith("bytes="):
        return None
    try:
        start_raw, end_raw = raw[6:].split("-", 1)
        if not start_raw:
            suffix = int(end_raw)
            if suffix <= 0:
                return None
            start = max(size - suffix, 0)
            end = size - 1
            return ByteRange(start, end)
        start = int(start_raw)
        end = int(end_raw) if end_raw else size - 1
    except ValueError:
        return None
    if start < 0 or end < start or start >= size:
        return None
    return ByteRange(start, min(end, size - 1))


class RenameProjectRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        from ..services.project_registry import normalize_project_title

        try:
            return normalize_project_title(value)
        except ValueError as exc:
            raise ValueError(str(exc)) from exc


class CreateRunRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    action: str = "initial"

    @field_validator("action")
    @classmethod
    def validate_action(cls, value: str) -> str:
        normalized = (value or "initial").strip().lower()
        if normalized not in {"initial", "continue"}:
            raise ValueError("action must be 'initial' or 'continue'.")
        return normalized


class GenerateStoryboardRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    prompt: str
    theme: str = "auto"
    target_duration_sec: int = 35
    allow_image_scenes: bool = True
    creative_mode: str = "dynamic_html"
    quality: str = "final"
    aspect_ratio: str = "9:16"
    render_video: bool = True
    generate_audio: bool = False
    voice: str | None = None
    enable_bgm: bool = True
    bgm_name: str | None = None

    @field_validator("prompt")
    @classmethod
    def validate_prompt(cls, value: str) -> str:
        cleaned = (value or "").strip()
        if not cleaned:
            raise ValueError("prompt must not be empty.")
        return cleaned

    @field_validator("creative_mode")
    @classmethod
    def validate_creative_mode(cls, value: str) -> str:
        normalized = (value or "dynamic_html").strip().lower()
        if normalized not in {"template", "dynamic_html"}:
            raise ValueError("creative_mode must be 'template' or 'dynamic_html'.")
        return normalized


@router.post("/projects/generate", status_code=202)
async def generate_video_from_prompt(payload: GenerateStoryboardRequest):
    import asyncio
    import secrets
    from datetime import datetime, timezone
    from common.paths import runtime_dir
    from director_engine.agent import DirectorAgent
    from jobs.tasks import generate_prompt_video

    if not payload.render_video:
        agent = DirectorAgent()
        storyboard = await asyncio.to_thread(
            agent.plan_storyboard,
            payload.prompt,
            theme=payload.theme,
            target_duration_sec=payload.target_duration_sec,
            allow_image_scenes=payload.allow_image_scenes,
            creative_mode=payload.creative_mode,
            aspect_ratio=payload.aspect_ratio,
        )
        result = {
            "mode": "prompt_to_video",
            "creative_mode": storyboard.creative_mode,
            "storyboard": storyboard.model_dump(),
            "total_duration_sec": storyboard.total_duration_sec,
        }
        if payload.generate_audio:
            from workflows.prompt_to_video import synthesize_storyboard_audio

            job_id = secrets.token_hex(4)
            out_dir = runtime_dir() / "generated" / job_id
            audio_res = await asyncio.to_thread(
                synthesize_storyboard_audio,
                storyboard,
                out_dir,
                voice=payload.voice,
                enable_bgm=payload.enable_bgm,
            )
            result.update(
                {
                    "job_id": job_id,
                    "audio_url": f"/v1/projects/generated/{job_id}/audio",
                    "storyboard": audio_res["storyboard"],
                    "total_duration_sec": audio_res["total_duration_sec"],
                    "tts_sec": audio_res["tts_sec"],
                    "cache_hits": audio_res["cache_hits"],
                }
            )
        return result

    job_id = secrets.token_hex(4)
    out_dir = runtime_dir() / "generated" / job_id
    out_dir.mkdir(parents=True, exist_ok=True)
    initial_status = {
        "job_id": job_id,
        "status": "queued",
        "mode": "prompt_to_video",
        "creative_mode": payload.creative_mode,
        "quality": payload.quality,
        "status_url": f"/v1/projects/generated/{job_id}",
        "video_url": f"/v1/projects/generated/{job_id}/video",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    (out_dir / "status.json").write_text(json.dumps(initial_status, ensure_ascii=False, indent=2), encoding="utf-8")
    await generate_prompt_video.kiq(job_id, payload.model_dump())
    return initial_status


@router.get("/projects/generated/{job_id}")
async def get_generated_video_status(job_id: str):
    from common.paths import runtime_dir

    status_path = runtime_dir() / "generated" / job_id / "status.json"
    if not status_path.is_file():
        raise HTTPException(status_code=404, detail="Generated video job not found.")
    return json.loads(status_path.read_text(encoding="utf-8"))


@router.get("/projects/generated/{job_id}/video")
async def download_generated_video(job_id: str):
    from fastapi.responses import FileResponse
    from common.paths import runtime_dir

    video_path = runtime_dir() / "generated" / job_id / "final_video.mp4"
    if not video_path.is_file():
        status_path = runtime_dir() / "generated" / job_id / "status.json"
        if status_path.is_file():
            meta = json.loads(status_path.read_text(encoding="utf-8"))
            storage_key = meta.get("storage_key")
            if storage_key:
                from ..dependencies import get_artifact_storage

                video_path.parent.mkdir(parents=True, exist_ok=True)
                get_artifact_storage().download_file(storage_key, video_path)
    if not video_path.is_file():
        raise HTTPException(status_code=404, detail="Generated video not found.")
    return FileResponse(path=str(video_path), media_type="video/mp4", filename=f"{job_id}.mp4")


class PreviewAudioRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    storyboard: dict
    voice: str | None = None
    enable_bgm: bool = False


@router.post("/projects/preview-audio")
async def preview_storyboard_audio(payload: PreviewAudioRequest):
    import asyncio
    import secrets
    from common.paths import runtime_dir
    from director_engine.models import VideoStoryboard
    from workflows.prompt_to_video import synthesize_storyboard_audio

    storyboard = VideoStoryboard.model_validate(payload.storyboard)
    job_id = secrets.token_hex(4)
    out_dir = runtime_dir() / "generated" / job_id
    audio_res = await asyncio.to_thread(
        synthesize_storyboard_audio,
        storyboard,
        out_dir,
        voice=payload.voice,
        enable_bgm=payload.enable_bgm,
    )
    return {
        "job_id": job_id,
        "audio_url": f"/v1/projects/generated/{job_id}/audio",
        "storyboard": audio_res["storyboard"],
        "total_duration_sec": audio_res["total_duration_sec"],
        "tts_sec": audio_res["tts_sec"],
        "cache_hits": audio_res["cache_hits"],
    }


@router.get("/projects/voices")
async def list_available_voices():
    """Dynamically list available TTS reference voices from secrets directories."""
    from pathlib import Path

    seen: set[str] = set()
    voices: list[dict[str, str]] = []
    search_dirs = [
        Path("/secrets"),
        Path("/app/secrets"),
        Path("/secrets/voice_bank_clean"),
        Path("/app/secrets/voice_bank_clean"),
        Path(__file__).resolve().parents[3] / "secrets",
        Path(__file__).resolve().parents[3] / "secrets" / "voice_bank_clean",
    ]
    friendly_labels = {
        "bschool-9s.wav": "Bschool (Nữ trẻ năng động)",
        "Hoai-Thu-qc-pond-forwp.wav": "Hoài Thu (Nữ quảng cáo)",
        "PNJ-forwp.wav": "PNJ (Nữ sang trọng)",
        "Ricons251026-for-wp.wav": "Ricons (Nữ doanh nghiệp)",
        "male-corporate.wav": "Nam doanh nghiệp (Trầm rõ)",
        "voice-hong-phat.wav": "Hồng Phát (Nam thuyết minh)",
        "Sean-Masan-deep-voice.wav": "Masan (Nam trầm ấm)",
        "quang_huy_clean_9s.wav": "Quang Huy (Nam truyền cảm)",
    }
    for d in search_dirs:
        if not d.is_dir():
            continue
        for f in sorted(d.glob("*.wav")):
            if f.name in seen or f.name in {"tts-reference.wav", "bschool-2.wav", "yt_sample_9s.wav"}:
                continue
            seen.add(f.name)
            voices.append({"id": f.name, "label": friendly_labels.get(f.name, f.stem.replace("-", " ").replace("_", " "))})
    return {"voices": voices}


@router.get("/projects/voices/{voice_name}")
async def stream_voice_preview(voice_name: str):
    """Stream a TTS reference voice sample for UI preview."""
    from fastapi.responses import FileResponse
    from pathlib import Path

    safe_name = Path(voice_name).name
    for d in (
        Path("/secrets"),
        Path("/app/secrets"),
        Path("/secrets/voice_bank_clean"),
        Path("/app/secrets/voice_bank_clean"),
        Path(__file__).resolve().parents[3] / "secrets",
        Path(__file__).resolve().parents[3] / "secrets" / "voice_bank_clean",
    ):
        cand = d / safe_name
        if cand.is_file() and cand.suffix.lower() in {".wav", ".mp3"}:
            media = "audio/wav" if cand.suffix.lower() == ".wav" else "audio/mpeg"
            return FileResponse(path=str(cand), media_type=media, filename=safe_name)
    raise HTTPException(status_code=404, detail="Voice sample not found.")


@router.get("/projects/bgm")
async def list_available_bgm():
    """Dynamically list available background music tracks from assets/bgm."""
    from pathlib import Path

    friendly = {
        "truyen_cam_hung_uplifting.mp3": "Truyền cảm hứng (Uplifting)",
        "vui_tuoi_happy.mp3": "Vui tươi / Tích cực (Happy)",
        "pop_hien_dai.mp3": "Pop hiện đại (TikTok/Reels)",
        "acoustic_am_ap.mp3": "Acoustic ấm áp (Tư vấn gần gũi)",
        "ambient_cong_nghe.mp3": "Ambient công nghệ / Chuyên nghiệp",
    }
    seen: set[str] = set()
    tracks: list[dict[str, str]] = []
    for d in (
        Path("/app/assets/bgm"),
        Path(__file__).resolve().parents[3] / "assets" / "bgm",
    ):
        if not d.is_dir():
            continue
        for f in sorted(d.glob("*")):
            if f.suffix.lower() not in {".mp3", ".wav", ".m4a"} or f.name in seen:
                continue
            seen.add(f.name)
            tracks.append({"id": f.name, "label": friendly.get(f.name, f.stem.replace("_", " ").replace("-", " ").title())})
    return {"tracks": tracks}


@router.get("/projects/bgm/{track_name}")
async def stream_bgm_preview(track_name: str):
    """Stream a royalty-free BGM track for UI preview."""
    from fastapi.responses import FileResponse
    from pathlib import Path

    safe_name = Path(track_name).name
    for d in (
        Path("/app/assets/bgm"),
        Path(__file__).resolve().parents[3] / "assets" / "bgm",
    ):
        cand = d / safe_name
        if cand.is_file() and cand.suffix.lower() in {".mp3", ".wav", ".m4a"}:
            media = "audio/mpeg" if cand.suffix.lower() == ".mp3" else "audio/wav"
            return FileResponse(path=str(cand), media_type=media, filename=safe_name)
    raise HTTPException(status_code=404, detail="BGM track not found.")


@router.get("/projects/generated/{job_id}/audio")
async def download_generated_audio(job_id: str):
    from fastapi.responses import FileResponse
    from common.paths import runtime_dir

    audio_dir = runtime_dir() / "generated" / job_id / "audio"
    for name in ("voiceover_preview.wav", "voiceover_full.wav"):
        cand = audio_dir / name
        if cand.is_file():
            return FileResponse(path=str(cand), media_type="audio/wav", filename=f"{job_id}.wav")
    raise HTTPException(status_code=404, detail="Generated audio not found.")


class RenderStoryboardRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    storyboard: dict
    quality: str = "final"
    voice: str | None = None
    enable_bgm: bool = True
    bgm_name: str | None = None


@router.post("/projects/render-storyboard", status_code=202)
async def render_approved_storyboard(payload: RenderStoryboardRequest):
    import secrets
    from datetime import datetime, timezone
    from common.paths import runtime_dir
    from director_engine.models import VideoStoryboard
    from jobs.tasks import generate_prompt_video

    storyboard = VideoStoryboard.model_validate(payload.storyboard)
    job_id = secrets.token_hex(4)
    out_dir = runtime_dir() / "generated" / job_id
    out_dir.mkdir(parents=True, exist_ok=True)
    initial_status = {
        "job_id": job_id,
        "status": "queued",
        "mode": "prompt_to_video",
        "quality": payload.quality,
        "status_url": f"/v1/projects/generated/{job_id}",
        "video_url": f"/v1/projects/generated/{job_id}/video",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    (out_dir / "status.json").write_text(json.dumps(initial_status, ensure_ascii=False, indent=2), encoding="utf-8")
    await generate_prompt_video.kiq(
        job_id,
        {
            "storyboard": storyboard.model_dump(),
            "quality": payload.quality,
            "voice": payload.voice,
            "enable_bgm": payload.enable_bgm,
            "bgm_name": payload.bgm_name,
        },
    )
    return initial_status


@router.get("/projects")
async def list_projects(
    request: Request,
    limit: int = 20,
    offset: int = 0,
    cursor: str | None = None,
    status: str | None = None,
    mode: str | None = None,
    execution_mode: str | None = None,
    service=Depends(get_project_service),
):
    return service.list_projects(
        request,
        limit=max(1, min(limit, 100)),
        offset=max(0, offset),
        cursor=cursor,
        status=status,
        mode=mode,
        execution_mode=execution_mode,
    )


@router.patch("/projects/{session_id}")
async def rename_project(
    session_id: str,
    payload: RenameProjectRequest,
    service=Depends(get_project_service),
):
    return service.rename_project(
        session_id,
        title=payload.title,
    )


@router.delete("/projects/{session_id}")
async def delete_project(
    session_id: str,
    service=Depends(get_project_service),
):
    return service.delete_project(session_id)


@router.get("/projects/{session_id}", name="get_project_session")
async def get_project_session(request: Request, session_id: str, service=Depends(get_project_service)):
    return service.get_project(request, session_id)


@router.get("/projects/{session_id}/files/{artifact}", name="get_project_artifact")
async def get_project_artifact(
    request: Request,
    session_id: str,
    artifact: str,
    download: bool = False,
    store=Depends(get_session_store),
):
    session = store.load(session_id)
    artifact_key = store.artifact_storage_key(session, artifact)
    if not artifact_key:
        raise HTTPException(status_code=404, detail="Project artifact not found.")
    artifact_meta = ((session.get("artifact_meta") or {}).get(store.artifact_key_name(artifact)) or {})
    stat = store.artifact_storage.stat_object(artifact_key)
    total_size = artifact_meta.get("size_bytes") or stat.size
    byte_range = _parse_range_header(request.headers.get("range", ""), total_size) if total_size is not None else None
    offset = byte_range.start if byte_range else 0
    length = (byte_range.end - byte_range.start + 1) if byte_range else None
    stream = store.artifact_storage.open_file_stream(
        storage_key=artifact_key,
        filename=artifact_meta.get("filename") or (session.get("artifact_files") or {}).get(store.artifact_key_name(artifact)),
        content_type=artifact_meta.get("content_type"),
        size_bytes=total_size,
        offset=offset,
        length=length,
    )

    def iterator():
        try:
            yield from stream.response.stream(1024 * 1024)
        finally:
            with suppress(Exception):
                stream.response.close()
            with suppress(Exception):
                stream.response.release_conn()

    headers = {"accept-ranges": "bytes"}
    if byte_range and stream.size_bytes is not None:
        headers["content-length"] = str(length)
        headers["content-range"] = f"bytes {byte_range.start}-{byte_range.end}/{stream.size_bytes}"
    elif stream.size_bytes is not None:
        headers["content-length"] = str(stream.size_bytes)
    if download:
        headers["content-disposition"] = f'attachment; filename="{stream.filename}"'
    return StreamingResponse(
        iterator(),
        media_type=stream.content_type,
        headers=headers,
        status_code=206 if byte_range else 200,
    )


@router.get("/projects/{session_id}/stream")
async def project_pipeline_stream(request: Request, session_id: str, service=Depends(get_project_pipeline_service)):
    return StreamingResponse(await service.stream(request, session_id), media_type="text/event-stream")


@router.post("/projects/{session_id}/draft")
async def save_project_draft(request: Request, session_id: str, service=Depends(get_project_service)):
    try:
        payload = await request.json()
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=400, detail=f"Invalid JSON body: {exc.msg}.") from exc
    return await service.save_draft(request, session_id, payload)


@router.post("/projects/{session_id}/continue", status_code=202)
async def continue_project_pipeline(request: Request, session_id: str, service=Depends(get_project_service)):
    return await service.continue_project(request, session_id)


@router.post("/projects/{session_id}/runs", status_code=202)
async def create_project_run(
    request: Request,
    session_id: str,
    payload: CreateRunRequest,
    service=Depends(get_project_service),
):
    return await service.create_run(
        request,
        session_id,
        action=payload.action,
    )
