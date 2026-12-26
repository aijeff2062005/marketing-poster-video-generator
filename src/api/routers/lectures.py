"""E-Learning / Lecture Slide Video API router (`POST /v1/lectures/generate`)."""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field

from common.paths import runtime_dir
from director_engine.lecture_prompt import build_lecture_user_prompt
from jobs.tasks import generate_prompt_video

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
        default=False,
        description="Cho phép xen kẽ cảnh ảnh minh họa AI (mặc định False để dùng slide HTML học thuật sắc nét).",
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
    )

    payload = {
        "prompt": lecture_prompt,
        "content_style": "lecture",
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
        "mode": "lecture_video",
        "aspect_ratio": body.aspect_ratio,
        "quality": body.quality,
        "status_url": f"/v1/projects/generated/{job_id}",
        "video_url": f"/v1/projects/generated/{job_id}/video",
        "created_at": created_at,
    }
    (out_dir / "status.json").write_text(
        json.dumps(initial_status, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    await generate_prompt_video.kiq(job_id, payload)
    return initial_status
