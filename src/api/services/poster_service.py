from __future__ import annotations

import asyncio
from pathlib import Path

from fastapi import HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError
from sqlalchemy import select

from common.brand_logos import brand_logo_bytes
from common.env import get_env_optional
from poster_engine.ai_client import PosterImageClient, ReferenceImage, normalize_png
from poster_engine.prompts import build_poster_prompt
from poster_engine.template_renderer import TEMPLATES, list_templates, render_template

from ..database import db_context
from ..models import Poster
from ..utils.common import utc_now_iso
from ..utils.ids import generate_id
from ..utils.uploads import sanitize_upload_filename, save_upload_file
from .artifact_storage import MinioArtifactStorage

IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp"}
MAX_IMAGE_BYTES = 30 * 1024 * 1024
MAX_TOTAL_IMAGE_BYTES = 30 * 1024 * 1024
MAX_IMAGE_PIXELS = 50_000_000
MAX_REFERENCES = 10
OUTPUTS = {
    ("1:1", "1K"): (1024, 1024),
    ("1:1", "2K"): (2048, 2048),
    ("4:5", "1K"): (1024, 1280),
    ("4:5", "2K"): (1536, 1920),
    ("9:16", "1K"): (720, 1280),
    ("9:16", "2K"): (1152, 2048),
    ("16:9", "1K"): (1280, 720),
    ("16:9", "2K"): (2048, 1152),
}


class PosterService:
    def __init__(self, artifact_storage: MinioArtifactStorage) -> None:
        self.artifact_storage = artifact_storage

    @staticmethod
    def templates() -> dict:
        return {"templates": list_templates()}

    async def create(
        self,
        *,
        prompt: str,
        mode: str,
        template_id: str | None,
        aspect_ratio: str,
        image_size: str,
        images: list[UploadFile],
    ) -> dict:
        normalized_prompt = " ".join(prompt.split())
        if not normalized_prompt:
            raise HTTPException(400, "prompt is required.")
        if len(normalized_prompt) > 4000:
            raise HTTPException(400, "prompt must not exceed 4000 characters.")
        mode = mode.strip().lower()
        if mode not in {"ai", "template"}:
            raise HTTPException(400, "mode must be 'ai' or 'template'.")
        if mode == "ai" and template_id is not None:
            raise HTTPException(400, "template_id is only allowed when mode='template'.")
        if mode == "template" and template_id is None:
            raise HTTPException(400, "template_id is required when mode='template'.")
        if mode == "template" and template_id not in TEMPLATES:
            raise HTTPException(400, "Poster template does not exist.")
        image_size = image_size.upper()
        dimensions = OUTPUTS.get((aspect_ratio, image_size))
        if dimensions is None:
            raise HTTPException(400, "Unsupported aspect_ratio and image_size combination.")
        if len(images) > MAX_REFERENCES:
            raise HTTPException(400, f"At most {MAX_REFERENCES} reference images are allowed.")

        poster_id = generate_id(12)
        now = utc_now_iso()
        model = (
            get_env_optional("POSTER_IMAGE_MODEL") or "gemini-3.1-flash-image"
            if mode == "ai"
            else f"template:{template_id}"
        )
        payload = {
            "prompt": normalized_prompt,
            "mode": mode,
            "template_id": template_id if mode == "template" else None,
            "aspect_ratio": aspect_ratio,
            "image_size": image_size,
            "width": dimensions[0],
            "height": dimensions[1],
            "references": [],
            "output": None,
        }
        with db_context() as db:
            db.add(
                Poster(
                    id=poster_id,
                    status="queued",
                    model=model,
                    payload=payload,
                    error=None,
                    created_at=now,
                    updated_at=now,
                )
            )
            db.commit()

        upload_dir = self._work_dir(poster_id) / "uploads"
        total_image_bytes = 0
        try:
            for index, upload in enumerate(images):
                filename = sanitize_upload_filename(
                    upload.filename,
                    f"reference-{index}.jpg",
                    IMAGE_SUFFIXES,
                )
                path = upload_dir / f"{index}-{filename}"
                written = await save_upload_file(upload, path, MAX_IMAGE_BYTES)
                total_image_bytes += written
                if total_image_bytes > MAX_TOTAL_IMAGE_BYTES:
                    path.unlink(missing_ok=True)
                    raise HTTPException(
                        status_code=413,
                        detail="Total reference images exceed 30MB limit.",
                    )
                content_type = await asyncio.to_thread(self._validate_image, path)
                stored = self.artifact_storage.store_file(
                    storage_namespace="public",
                    session_id=f"poster-{poster_id}",
                    artifact=f"poster-reference-{index}",
                    source_path=path,
                    content_type=content_type,
                )
                payload["references"].append(stored.__dict__)
                self.artifact_storage.cleanup_path(path)
            self._update(poster_id, payload=payload)
            from jobs.tasks import generate_poster

            await generate_poster.kiq(poster_id)
        except Exception:
            self._update(poster_id, status="failed", error="Could not accept poster job.")
            raise
        finally:
            self.artifact_storage.cleanup_path(upload_dir)
        return self.get(poster_id)

    def list(self) -> dict:
        with db_context() as db:
            rows = db.scalars(select(Poster).order_by(Poster.created_at.desc()).limit(100)).all()
        return {"items": [self._public(row) for row in rows]}

    def get(self, poster_id: str) -> dict:
        return self._public(self._row(poster_id))

    def delete(self, poster_id: str) -> dict:
        poster = self._row(poster_id)
        if poster.status == "processing":
            raise HTTPException(409, "Poster is being generated.")
        with db_context() as db:
            row = db.get(Poster, poster_id)
            if row is not None:
                db.delete(row)
                db.commit()
        self.artifact_storage.delete_project("public", f"poster-{poster_id}")
        return {"status": "success", "poster_id": poster_id}

    async def process(self, poster_id: str) -> None:
        poster = self._claim(poster_id)
        if poster is None:
            return
        payload = dict(poster.payload)
        work_dir = self._work_dir(poster_id) / "generation"
        try:
            references: list[ReferenceImage] = []
            for index, artifact in enumerate(payload.get("references") or []):
                path = self.artifact_storage.materialize_file(
                    storage_namespace="public",
                    session_id=f"poster-{poster_id}",
                    artifact=f"poster-reference-{index}",
                    storage_key=artifact["storage_key"],
                    filename=artifact.get("filename"),
                    target_dir=work_dir / "references",
                )
                if path is None:
                    raise RuntimeError("Poster reference image is unavailable.")
                references.append(
                    ReferenceImage(
                        content_type=artifact.get("content_type") or "image/jpeg",
                        data=path.read_bytes(),
                    )
                )
            if payload.get("mode") == "template":
                png = await asyncio.to_thread(
                    render_template,
                    prompt=payload["prompt"],
                    template_id=payload["template_id"],
                    width=payload["width"],
                    height=payload["height"],
                    reference_image=references[0].data if references else None,
                )
            else:
                effective_prompt = payload["prompt"]
                used_default_brand_refs = False
                if not references:
                    used_default_brand_refs = True
                    logo_bytes = brand_logo_bytes("blue-horizontal")
                    if logo_bytes:
                        references.append(
                            ReferenceImage(content_type="image/png", data=logo_bytes)
                        )
                    from common.paths import project_path

                    uniform_path = project_path("assets", "brand", "gdu_uniform_navy_polo.jpg")
                    if uniform_path.is_file():
                        references.append(
                            ReferenceImage(
                                content_type="image/jpeg",
                                data=uniform_path.read_bytes(),
                            )
                        )
                        effective_prompt = (
                            f"{effective_prompt}\n"
                            "QUY TẮC ẢNH THAM CHIẾU MẶC ĐỊNH (BẮT BUỘC): "
                            "1) Ảnh logo chỉ dùng để đặt logo GDU chuẩn thương hiệu. "
                            "2) Ảnh áo đồng phục CHỈ là mẫu tham khảo trang phục (áo polo xanh navy cổ vàng có logo GDU ngực trái) — "
                            "TUYỆT ĐỐI KHÔNG sao chép lại người, khuôn mặt, tư thế hay bối cảnh nền từ ảnh mẫu đồng phục. "
                            "Hãy TẠO MỚI hoàn toàn bối cảnh, nhân vật sinh viên và bố cục phù hợp đúng chủ đề/ngành học của poster; "
                            "sinh viên mới tạo mặc đúng kiểu áo đồng phục GDU đó, không bịa logo trường khác."
                        )
                prompt = build_poster_prompt(
                    effective_prompt,
                    aspect_ratio=payload["aspect_ratio"],
                    width=payload["width"],
                    height=payload["height"],
                    reference_count=len(references),
                    reference_fidelity="flexible" if used_default_brand_refs else "high",
                    allow_generated_background=True if used_default_brand_refs else False,
                )
                generated = await asyncio.to_thread(
                    PosterImageClient().generate,
                    prompt=prompt,
                    references=references,
                    aspect_ratio=payload["aspect_ratio"],
                    image_size=payload["image_size"],
                )
                png = await asyncio.to_thread(
                    normalize_png,
                    generated,
                    payload["width"],
                    payload["height"],
                )
            output_path = work_dir / "poster.png"
            output_path.parent.mkdir(parents=True, exist_ok=True)
            output_path.write_bytes(png)
            stored = self.artifact_storage.store_file(
                storage_namespace="public",
                session_id=f"poster-{poster_id}",
                artifact="poster-image",
                source_path=output_path,
                content_type="image/png",
            )
            payload["output"] = stored.__dict__
            self._update(poster_id, status="completed", payload=payload, error=None)
        except Exception as exc:
            self._update(poster_id, status="failed", error=str(exc)[:500])
            raise
        finally:
            self.artifact_storage.cleanup_path(work_dir)

    def recover_incomplete(self) -> list[str]:
        with db_context() as db:
            rows = db.scalars(
                select(Poster).where(Poster.status.in_(("queued", "processing")))
            ).all()
            poster_ids = []
            now = utc_now_iso()
            for row in rows:
                row.status = "queued"
                row.updated_at = now
                poster_ids.append(row.id)
            db.commit()
        return poster_ids

    def open_image(self, poster_id: str):
        output = self._row(poster_id).payload.get("output")
        if not output:
            raise HTTPException(404, "Generated poster image not found.")
        return self.artifact_storage.open_file_stream(
            storage_key=output["storage_key"],
            filename=output.get("filename"),
            content_type="image/png",
            size_bytes=output.get("size_bytes"),
        )

    def _work_dir(self, poster_id: str) -> Path:
        return self.artifact_storage.project_root("public", f"poster-{poster_id}")

    @staticmethod
    def _validate_image(path: Path) -> str:
        mime_by_format = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp"}
        try:
            with Image.open(path) as image:
                image_format = str(image.format or "").upper()
                if image_format not in mime_by_format:
                    raise HTTPException(400, "Reference image must be JPEG, PNG or WebP.")
                if image.width * image.height > MAX_IMAGE_PIXELS:
                    raise HTTPException(400, "Reference image dimensions exceed the 50-megapixel limit.")
                image.verify()
        except HTTPException:
            raise
        except (UnidentifiedImageError, OSError, ValueError) as exc:
            raise HTTPException(400, "Invalid reference image.") from exc
        return mime_by_format[image_format]

    def _row(self, poster_id: str) -> Poster:
        with db_context() as db:
            row = db.get(Poster, poster_id)
        if row is None:
            raise HTTPException(404, "Poster not found.")
        return row

    @staticmethod
    def _claim(poster_id: str) -> Poster | None:
        with db_context() as db:
            row = db.scalar(
                select(Poster)
                .where(Poster.id == poster_id, Poster.status == "queued")
                .with_for_update(skip_locked=True)
            )
            if row is None:
                return None
            row.status = "processing"
            row.error = None
            row.updated_at = utc_now_iso()
            db.commit()
            return row

    def _update(
        self,
        poster_id: str,
        *,
        status: str | None = None,
        payload: dict | None = None,
        error: str | None = None,
    ) -> None:
        with db_context() as db:
            row = db.get(Poster, poster_id)
            if row is None:
                return
            if status is not None:
                row.status = status
            if payload is not None:
                row.payload = payload
            row.error = error
            row.updated_at = utc_now_iso()
            db.commit()

    @staticmethod
    def _public(row: Poster) -> dict:
        payload = row.payload
        return {
            "poster_id": row.id,
            "status": row.status,
            "model": row.model,
            "mode": payload.get("mode", "ai"),
            "template_id": payload.get("template_id"),
            "prompt": payload.get("prompt"),
            "aspect_ratio": payload.get("aspect_ratio"),
            "image_size": payload.get("image_size"),
            "width": payload.get("width"),
            "height": payload.get("height"),
            "image_url": f"/v1/posters/{row.id}/image" if payload.get("output") else None,
            "error": row.error,
            "created_at": row.created_at,
            "updated_at": row.updated_at,
        }
