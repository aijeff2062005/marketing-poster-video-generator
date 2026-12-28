"""E-Learning / Lecture Slide Video API router (`POST /v1/lectures/generate`)."""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse, HTMLResponse
from pydantic import BaseModel, Field

from common.paths import runtime_dir
from director_engine.lecture_player import (
    build_image_motion_scene_html,
    collect_lecture_playlist,
    render_lecture_player_html,
    resolve_scene_dir,
    sanitize_gsap_cdn_urls,
)
from director_engine.lecture_prompt import build_lecture_user_prompt
from jobs.tasks import generate_full_lecture_video, generate_prompt_video

router = APIRouter(tags=["Lectures"])


class GenerateLectureVideoRequest(BaseModel):
    script: str = Field(
        ...,
        min_length=20,
        description="Nội dung bài giảng hoặc đoạn đối thoại Giảng viên - Sinh viên.",
    )
    lesson_code: str = Field(default="", description="Mã mục bài học (vd: 1.1).")
    lesson_title: str = Field(default="", description="Tiêu đề bài học hiển thị trên Header slide.")
    course_code: str = Field(default="", description="Mã học phần hiển thị ở Footer (vd: 28113006).")
    course_name: str = Field(default="", description="Tên học phần hiển thị ở Footer.")
    institution_name: str = Field(default="GIA DINH UNIVERSITY", description="Tên đơn vị đào tạo.")
    website: str = Field(default="giadinh.edu.vn", description="Website hiển thị ở Footer.")
    aspect_ratio: Literal["16:9", "9:16"] = Field(
        default="16:9",
        description="Khung hình video bài giảng (mặc định 16:9 chuẩn slide).",
    )
    quality: Literal["1080p", "720p", "final", "preview"] = Field(default="1080p")
    voice: str | None = Field(default="bschool-9s.wav", description="File giọng đọc trong secrets/.")
    enable_bgm: bool = Field(default=False, description="Mặc định tắt nhạc nền để nghe giảng rõ nhất.")
    bgm_name: str | None = Field(default=None, description="Tên file nhạc nền trong assets/bgm/ nếu bật BGM.")
    allow_image_scenes: bool = Field(
        default=True,
        description="Mặc định True để xen kẽ 1–2 cảnh ảnh minh họa AI thực tế cùng các cảnh Motion Graphics.",
    )
    preserve_exact_script: bool = Field(
        default=True,
        description="Mặc định True: đọc nguyên văn 100% text gốc của giảng viên, AI chỉ tách cảnh và vẽ animation.",
    )
    output_format: Literal["html_player", "mp4"] = Field(
        default="html_player",
        description="html_player (mặc định, nhanh ~1 phút/slide, phát 60fps tương tác) hoặc mp4 (render video MP4).",
    )
    target_duration_sec: int | None = Field(
        default=None,
        ge=15,
        le=300,
        description="Thời lượng mục tiêu (giây). Nếu để trống sẽ tự ước lượng theo số từ trong script.",
    )


@router.post("/lectures/generate", status_code=202, summary="Generate an E-Learning 16:9 animated lecture video")
async def generate_lecture_video(body: GenerateLectureVideoRequest):
    job_id = uuid.uuid4().hex[:8]
    out_dir = runtime_dir() / "generated" / job_id
    out_dir.mkdir(parents=True, exist_ok=True)

    word_count = len(body.script.split())
    estimated_sec = body.target_duration_sec or max(25, min(240, int(round(word_count / 2.6))))
    normalized_quality = "preview" if body.quality in ("720p", "preview") else "final"

    lecture_prompt = build_lecture_user_prompt(
        script=body.script,
        lesson_code=body.lesson_code,
        lesson_title=body.lesson_title,
        course_code=body.course_code,
        course_name=body.course_name,
        institution_name=body.institution_name,
        website=body.website,
        preserve_exact_script=body.preserve_exact_script,
    )

    payload = {
        "prompt": lecture_prompt,
        "content_style": "lecture",
        "output_format": body.output_format,
        "theme": "modern-light",
        "target_duration_sec": estimated_sec,
        "allow_image_scenes": body.allow_image_scenes,
        "creative_mode": "dynamic_html",
        "quality": normalized_quality,
        "aspect_ratio": body.aspect_ratio,
        "voice": body.voice,
        "enable_bgm": body.enable_bgm,
        "bgm_name": body.bgm_name,
    }

    created_at = datetime.now(timezone.utc).isoformat()
    initial_status = {
        "job_id": job_id,
        "status": "queued",
        "mode": "lecture_html_player" if body.output_format == "html_player" else "lecture_video",
        "output_format": body.output_format,
        "aspect_ratio": body.aspect_ratio,
        "quality": body.quality,
        "status_url": f"/v1/projects/generated/{job_id}",
        "player_url": f"/v1/lectures/{job_id}/player",
        "video_url": f"/v1/projects/generated/{job_id}/video" if body.output_format == "mp4" else None,
        "created_at": created_at,
    }
    (out_dir / "status.json").write_text(
        json.dumps(initial_status, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    await generate_prompt_video.kiq(job_id, payload)
    return initial_status


class LectureSectionInput(BaseModel):
    lesson_code: str = Field(default="", description="Mã mục bài học (vd: 1.1, 1.2).")
    lesson_title: str = Field(default="", description="Tiêu đề mục bài học.")
    script: str = Field(..., min_length=20, description="Lời giảng / đối thoại của mục này.")
    target_duration_sec: int | None = Field(default=None, ge=15, le=300)


class GenerateFullLectureRequest(BaseModel):
    course_code: str = Field(default="", description="Mã học phần (vd: 28113006).")
    course_name: str = Field(default="", description="Tên học phần.")
    institution_name: str = Field(default="GIA DINH UNIVERSITY")
    website: str = Field(default="giadinh.edu.vn")
    sections: list[LectureSectionInput] = Field(
        ...,
        min_length=1,
        max_length=40,
        description="Danh sách các mục bài giảng (1–40 phần) sẽ được render tuần tự/song song và tự nối thành 1 MP4 duy nhất.",
    )
    aspect_ratio: Literal["16:9", "9:16"] = Field(default="16:9")
    quality: Literal["1080p", "720p", "final", "preview"] = Field(default="1080p")
    voice: str | None = Field(default="bschool-9s.wav")
    enable_bgm: bool = Field(default=False)
    bgm_name: str | None = Field(default=None)
    allow_image_scenes: bool = Field(default=True)
    preserve_exact_script: bool = Field(
        default=True,
        description="Mặc định True: đọc nguyên văn 100% text gốc từng mục, không cho AI viết lại lời giảng.",
    )
    output_format: Literal["html_player", "mp4"] = Field(
        default="html_player",
        description="html_player (mặc định, nhanh ~1 phút/slide, phát 60fps tương tác) hoặc mp4 (nối thành 1 file MP4).",
    )
    resume_job_id: str | None = Field(
        default=None,
        description="Nếu truyền job_id cũ, hệ thống sẽ tự bỏ qua các mục đã render xong và chạy tiếp phần còn lại.",
    )


@router.post(
    "/lectures/generate-full",
    status_code=202,
    summary="Generate a multi-section long-form lecture video merged into a single MP4",
)
async def generate_full_lecture(body: GenerateFullLectureRequest):
    job_id = (body.resume_job_id or "").strip() or uuid.uuid4().hex[:8]
    out_dir = runtime_dir() / "generated" / job_id
    out_dir.mkdir(parents=True, exist_ok=True)

    normalized_quality = "preview" if body.quality in ("720p", "preview") else "final"
    prepared_sections = []
    for sec in body.sections:
        wc = len(sec.script.split())
        est = sec.target_duration_sec or max(25, min(240, int(round(wc / 2.6))))
        prepared_sections.append(
            {
                "lesson_code": sec.lesson_code,
                "lesson_title": sec.lesson_title,
                "target_duration_sec": est,
                "prompt": build_lecture_user_prompt(
                    script=sec.script,
                    lesson_code=sec.lesson_code,
                    lesson_title=sec.lesson_title,
                    course_code=body.course_code,
                    course_name=body.course_name,
                    institution_name=body.institution_name,
                    website=body.website,
                    preserve_exact_script=body.preserve_exact_script,
                ),
            }
        )

    payload = {
        "sections": prepared_sections,
        "output_format": body.output_format,
        "quality": normalized_quality,
        "aspect_ratio": body.aspect_ratio,
        "voice": body.voice,
        "enable_bgm": body.enable_bgm,
        "bgm_name": body.bgm_name,
        "allow_image_scenes": body.allow_image_scenes,
    }

    created_at = datetime.now(timezone.utc).isoformat()
    initial_status = {
        "job_id": job_id,
        "status": "queued",
        "mode": "full_lecture_html_player" if body.output_format == "html_player" else "full_lecture_video",
        "output_format": body.output_format,
        "aspect_ratio": body.aspect_ratio,
        "quality": body.quality,
        "completed_sections": 0,
        "total_sections": len(prepared_sections),
        "status_url": f"/v1/projects/generated/{job_id}",
        "player_url": f"/v1/lectures/{job_id}/player",
        "video_url": f"/v1/projects/generated/{job_id}/video" if body.output_format == "mp4" else None,
        "created_at": created_at,
    }
    (out_dir / "status.json").write_text(
        json.dumps(initial_status, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    await generate_full_lecture_video.kiq(job_id, payload)
    return initial_status


@router.get(
    "/lectures/{job_id}/player",
    response_class=HTMLResponse,
    summary="Interactive 60fps HTML + Audio Lecture Player (E-Learning only)",
)
async def get_lecture_player(job_id: str):
    job_dir = runtime_dir() / "generated" / job_id
    if not job_dir.is_dir():
        raise HTTPException(status_code=404, detail="Lecture job not found.")
    playlist = collect_lecture_playlist(job_dir, job_id)
    if not playlist["items"]:
        raise HTTPException(status_code=409, detail="Lecture scenes are not ready yet.")
    return HTMLResponse(content=render_lecture_player_html(playlist))


@router.get(
    "/lectures/{job_id}/scenes/{section_idx}/{scene_id}/html",
    response_class=HTMLResponse,
    include_in_schema=False,
)
async def get_lecture_scene_html(job_id: str, section_idx: int, scene_id: int):
    sec_dir = resolve_scene_dir(runtime_dir() / "generated" / job_id, section_idx)
    sb_path = sec_dir / "storyboard.json"
    if not sb_path.is_file():
        raise HTTPException(status_code=404, detail="Storyboard not found.")
    sb = json.loads(sb_path.read_text(encoding="utf-8"))
    scene = next((s for s in sb.get("scenes") or [] if int(s["scene_id"]) == scene_id), None)
    if not scene:
        raise HTTPException(status_code=404, detail="Scene not found.")
    if scene.get("html_code"):
        return HTMLResponse(content=sanitize_gsap_cdn_urls(scene["html_code"]))
    is_landscape = (sb.get("aspect_ratio") or "16:9") == "16:9"
    w, h = (1920, 1080) if is_landscape else (1080, 1920)
    return HTMLResponse(
        content=build_image_motion_scene_html(
            image_url=f"/v1/lectures/{job_id}/scenes/{section_idx}/{scene_id}/image",
            title=scene.get("title") or "",
            duration_sec=float(scene.get("actual_sec") or scene.get("estimated_sec") or 6.0),
            motion_type=scene.get("motion_type") or "zoom_in",
            width=w,
            height=h,
        )
    )


@router.get(
    "/lectures/{job_id}/scenes/{section_idx}/{scene_id}/audio",
    include_in_schema=False,
)
async def get_lecture_scene_audio(job_id: str, section_idx: int, scene_id: int):
    sec_dir = resolve_scene_dir(runtime_dir() / "generated" / job_id, section_idx)
    wav_path = sec_dir / "audio" / f"scene_{scene_id:02d}.wav"
    if not wav_path.is_file():
        raise HTTPException(status_code=404, detail="Scene audio not found.")
    return FileResponse(wav_path, media_type="audio/wav")


@router.get(
    "/lectures/{job_id}/scenes/{section_idx}/{scene_id}/image",
    include_in_schema=False,
)
async def get_lecture_scene_image(job_id: str, section_idx: int, scene_id: int):
    sec_dir = resolve_scene_dir(runtime_dir() / "generated" / job_id, section_idx)
    img_path = sec_dir / "scenes" / f"scene_{scene_id:02d}.png"
    if not img_path.is_file():
        raise HTTPException(status_code=404, detail="Scene image not found.")
    return FileResponse(img_path, media_type="image/png")
