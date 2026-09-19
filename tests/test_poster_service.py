import unittest
from types import SimpleNamespace

from fastapi import HTTPException

from api.services.poster_service import MAX_IMAGE_BYTES, PosterService
from api.app import create_app


class PosterServiceTests(unittest.TestCase):
    def test_openapi_exposes_reference_images_as_binary_files(self) -> None:
        schema = create_app().openapi()
        body = schema["paths"]["/v1/posters"]["post"]["requestBody"]
        reference = body["content"]["multipart/form-data"]["schema"]["$ref"]
        name = reference.rsplit("/", 1)[-1]
        images = schema["components"]["schemas"][name]["properties"]["images"]
        body_schema = schema["components"]["schemas"][name]

        self.assertEqual(images["type"], "array")
        self.assertEqual(images["items"]["type"], "string")
        self.assertEqual(images["items"]["format"], "binary")
        self.assertNotIn("template_id", body_schema.get("required", []))
        self.assertEqual(
            schema["components"]["schemas"]["PosterMode"]["enum"],
            ["ai", "template"],
        )
        self.assertEqual(
            schema["components"]["schemas"]["PosterTemplateId"]["enum"],
            ["campus-modern", "campus-clean", "campus-bold"],
        )
        self.assertEqual(schema["paths"]["/v1/posters"]["post"]["tags"], ["Poster"])
        self.assertEqual(
            [tag["name"] for tag in schema["tags"]],
            ["Video", "Poster", "Course Thumbnail", "System"],
        )
        self.assertIn("30 MB per file", body_schema["properties"]["images"]["description"])
        self.assertIn("30 MB total", body_schema["properties"]["images"]["description"])

    def test_reference_image_size_limit_is_thirty_megabytes_per_file(self) -> None:
        self.assertEqual(MAX_IMAGE_BYTES, 30 * 1024 * 1024)

    def test_completed_job_exposes_only_generated_image(self) -> None:
        service = PosterService(SimpleNamespace())
        row = SimpleNamespace(
            id="poster-1",
            status="completed",
            model="gemini-3.1-flash-image",
            payload={
                "prompt": "Giới thiệu phòng thí nghiệm",
                "aspect_ratio": "4:5",
                "image_size": "2K",
                "width": 1536,
                "height": 1920,
                "references": [{"storage_key": "private/reference.png"}],
                "output": {"storage_key": "public/poster.png"},
            },
            error=None,
            created_at="2026-01-01T00:00:00Z",
            updated_at="2026-01-01T00:00:00Z",
        )

        payload = service._public(row)

        self.assertEqual(payload["model"], "gemini-3.1-flash-image")
        self.assertEqual(payload["image_url"], "/v1/posters/poster-1/image")
        self.assertNotIn("references", payload)

    def test_missing_output_returns_not_found(self) -> None:
        service = PosterService(SimpleNamespace())
        service._row = lambda _poster_id: SimpleNamespace(payload={"output": None})

        with self.assertRaises(HTTPException) as raised:
            service.open_image("poster-1")

        self.assertEqual(raised.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
