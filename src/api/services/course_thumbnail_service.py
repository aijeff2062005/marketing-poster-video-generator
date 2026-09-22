from __future__ import annotations

import json

from fastapi import HTTPException, UploadFile
from sqlalchemy import select

from course_thumbnail.image_processor import (
    BOX_PATH,
    create_thumbnail,
    decode_upload,
    detect_theme,
    resolve_box,
    write_image,
)

from ..database import db_context
from ..models import CourseThumbnail
from ..utils.common import utc_now_iso
from ..utils.ids import generate_id
from .artifact_storage import MinioArtifactStorage

MAX_UPLOAD_BYTES = 20 * 1024 * 1024


class CourseThumbnailService:
    def __init__(self, artifact_storage: MinioArtifactStorage) -> None:
        self.artifact_storage = artifact_storage

    async def create(
        self,
        *,
        subject: str,
        description: str,
        image: UploadFile,
    ) -> dict:
        subject = subject.strip()
        description = description.strip()
        if not subject or not description:
            raise HTTPException(422, "Tên và mô tả môn học không được để trống")

        data = await image.read(MAX_UPLOAD_BYTES + 1)
        await image.close()
        if len(data) > MAX_UPLOAD_BYTES:
            raise HTTPException(413, "Ảnh upload vượt quá 20 MB")

        template_image = decode_upload(data)
        x1, y1, x2, y2 = json.loads(BOX_PATH.read_text(encoding="utf-8"))["box"]
        height, width = template_image.shape[:2]
        if width < x2 or height < y2:
        raw_box = json.loads(BOX_PATH.read_text(encoding="utf-8"))["box"]
        x1, y1, x2, y2 = resolve_box(raw_box, width, height)
        if max(raw_box) > 1.0 and (width < raw_box[2] or height < raw_box[3]):
            raise HTTPException(400, "Ảnh nhỏ hơn vùng tọa độ cố định")
        if (x2 - x1) <= 16 or (y2 - y1) <= 16:
            raise HTTPException(400, "Kích thước ảnh quá nhỏ để chèn thumbnail")

        thumbnail_id = self._unique_id()
        theme = detect_theme(template_image)
        now = utc_now_iso()
        session_id = f"course-thumbnail-{thumbnail_id}"
        upload_path = self.artifact_storage.project_root("public", session_id) / "uploads" / "template.png"
        upload_path.parent.mkdir(parents=True, exist_ok=True)
        write_image(upload_path, template_image)

        try:
            stored = self.artifact_storage.store_file(
                storage_namespace="public",
                session_id=session_id,
                artifact="course-thumbnail-template",
                source_path=upload_path,
                content_type="image/png",
            )
            payload = {"template": stored.__dict__, "output": None}
            with db_context() as db:
                db.add(
                    CourseThumbnail(
                        id=thumbnail_id,
                        status="queued",
                        subject=subject,
                        description=description,
                        theme=theme,
                        payload=payload,
                        error=None,
                        created_at=now,
                        updated_at=now,
                    )
                )
                db.commit()

            from jobs.tasks import generate_course_thumbnail

            await generate_course_thumbnail.kiq(thumbnail_id)
        except Exception:
            self._update(thumbnail_id, status="failed", error="Could not accept course thumbnail job.")
            raise
        finally:
            self.artifact_storage.cleanup_path(upload_path.parent)
        return self.get(thumbnail_id)

    def get(self, thumbnail_id: str) -> dict:
        return self._public(self._row(thumbnail_id))

    def process(self, thumbnail_id: str) -> None:
        thumbnail = self._claim(thumbnail_id)
        if thumbnail is None:
            return

        payload = dict(thumbnail.payload)
        session_id = f"course-thumbnail-{thumbnail_id}"
        work_dir = self.artifact_storage.project_root("public", session_id) / "generation"
        try:
            template = payload["template"]
            template_path = self.artifact_storage.materialize_file(
                storage_namespace="public",
                session_id=session_id,
                artifact="course-thumbnail-template",
                storage_key=template["storage_key"],
                filename=template.get("filename"),
                target_dir=work_dir,
            )
            if template_path is None:
                raise RuntimeError("Course thumbnail template is unavailable.")

            output_path = work_dir / "thumbnail.png"
            create_thumbnail(
                thumbnail.subject,
                thumbnail.description,
                thumbnail.theme,
                template_path,
                output_path,
            )
            stored = self.artifact_storage.store_file(
                storage_namespace="public",
                session_id=session_id,
                artifact="course-thumbnail-image",
                source_path=output_path,
                content_type="image/png",
            )
            payload["output"] = stored.__dict__
            self._update(thumbnail_id, status="completed", payload=payload, error=None)
        except Exception as exc:
            self._update(thumbnail_id, status="failed", error=str(exc)[:500])
            raise
        finally:
            self.artifact_storage.cleanup_path(work_dir)

    def recover_incomplete(self) -> list[str]:
        with db_context() as db:
            rows = db.scalars(
                select(CourseThumbnail).where(
                    CourseThumbnail.status.in_(("queued", "processing"))
                )
            ).all()
            thumbnail_ids = []
            now = utc_now_iso()
            for row in rows:
                row.status = "queued"
                row.updated_at = now
                thumbnail_ids.append(row.id)
            db.commit()
        return thumbnail_ids

    def open_image(self, thumbnail_id: str):
        output = self._row(thumbnail_id).payload.get("output")
        if not output:
            raise HTTPException(404, "Generated course thumbnail image not found.")
        return self.artifact_storage.open_file_stream(
            storage_key=output["storage_key"],
            filename=output.get("filename"),
            content_type="image/png",
            size_bytes=output.get("size_bytes"),
        )

    @staticmethod
    def _unique_id() -> str:
        for _ in range(10):
            candidate = generate_id(8)
            with db_context() as db:
                if db.get(CourseThumbnail, candidate) is None:
                    return candidate
        raise RuntimeError("Could not generate a unique course thumbnail id.")

    @staticmethod
    def _row(thumbnail_id: str) -> CourseThumbnail:
        with db_context() as db:
            row = db.get(CourseThumbnail, thumbnail_id)
        if row is None:
            raise HTTPException(404, "Course thumbnail job not found.")
        return row

    @staticmethod
    def _claim(thumbnail_id: str) -> CourseThumbnail | None:
        with db_context() as db:
            row = db.scalar(
                select(CourseThumbnail)
                .where(
                    CourseThumbnail.id == thumbnail_id,
                    CourseThumbnail.status == "queued",
                )
                .with_for_update(skip_locked=True)
            )
            if row is None:
                return None
            row.status = "processing"
            row.error = None
            row.updated_at = utc_now_iso()
            db.commit()
            return row

    @staticmethod
    def _update(
        thumbnail_id: str,
        *,
        status: str,
        payload: dict | None = None,
        error: str | None = None,
    ) -> None:
        with db_context() as db:
            row = db.get(CourseThumbnail, thumbnail_id)
            if row is None:
                return
            row.status = status
            if payload is not None:
                row.payload = payload
            row.error = error
            row.updated_at = utc_now_iso()
            db.commit()

    @staticmethod
    def _public(row: CourseThumbnail) -> dict:
        payload = row.payload
        return {
            "thumbnail_id": row.id,
            "status": row.status,
            "subject": row.subject,
            "description": row.description,
            "theme": row.theme,
            "image_url": (
                f"/v1/course-thumbnails/{row.id}/image"
                if payload.get("output")
                else None
            ),
            "error": row.error,
            "created_at": row.created_at,
            "updated_at": row.updated_at,
        }
