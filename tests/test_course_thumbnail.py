import unittest
from types import SimpleNamespace

from fastapi import HTTPException

from api.app import create_app
from api.services.course_thumbnail_service import CourseThumbnailService
from course_thumbnail.prompts import build_prompt


class CourseThumbnailTests(unittest.TestCase):
    def test_openapi_exposes_consistent_course_thumbnail_endpoints(self) -> None:
        schema = create_app().openapi()

        self.assertIn("/v1/course-thumbnails", schema["paths"])
        self.assertIn("/v1/course-thumbnails/{thumbnail_id}", schema["paths"])
        self.assertIn("/v1/course-thumbnails/{thumbnail_id}/image", schema["paths"])
        self.assertEqual(
            schema["paths"]["/v1/course-thumbnails"]["post"]["tags"],
            ["Course Thumbnail"],
        )

    def test_completed_job_exposes_image_url(self) -> None:
        service = CourseThumbnailService(SimpleNamespace())
        row = SimpleNamespace(
            id="abc12345",
            status="completed",
            subject="Nguyên lý Marketing",
            description="Kiến thức nền tảng về marketing.",
            theme="light",
            payload={"output": {"storage_key": "public/thumbnail.png"}},
            error=None,
            created_at="2026-01-01T00:00:00Z",
            updated_at="2026-01-01T00:00:00Z",
        )

        payload = service._public(row)

        self.assertEqual(payload["thumbnail_id"], "abc12345")
        self.assertEqual(
            payload["image_url"],
            "/v1/course-thumbnails/abc12345/image",
        )

    def test_missing_output_returns_not_found(self) -> None:
        service = CourseThumbnailService(SimpleNamespace())
        service._row = lambda _thumbnail_id: SimpleNamespace(payload={"output": None})

        with self.assertRaises(HTTPException) as raised:
            service.open_image("abc12345")

        self.assertEqual(raised.exception.status_code, 404)

    def test_prompt_keeps_existing_content_rules(self) -> None:
        prompt = build_prompt("Marketing", "Customer behavior", "light", "#ffffff")

        self.assertIn("5:4 cinematic key visual", prompt)
        self.assertIn("Render no written language", prompt)
        self.assertIn("No illustration, 3D render, watermark", prompt)


if __name__ == "__main__":
    unittest.main()
