import io
import unittest

from PIL import Image

from poster_engine.ai_client import PosterImageClient, PosterGenerationError, normalize_png
from poster_engine.prompts import build_poster_prompt
from poster_engine.template_renderer import list_templates, render_template


class PosterEngineTests(unittest.TestCase):
    def test_prompt_is_education_specific_and_preserves_user_brief(self) -> None:
        prompt = build_poster_prompt(
            "Ngày hội tham quan phòng thí nghiệm 20/08",
            aspect_ratio="4:5",
            width=1536,
            height=1920,
        )

        self.assertIn("Ngày hội tham quan phòng thí nghiệm 20/08", prompt)
        self.assertIn("thương hiệu giáo dục", prompt)
        self.assertIn("1536x1920", prompt)
        self.assertIn("Bố cục social feed cao cấp", prompt)
        self.assertIn("Không có ảnh tham chiếu.", prompt)
        self.assertIn("Hiển thị chính xác tiếng Việt có dấu", prompt)
        self.assertIn("tuyệt đối không tự tạo, vẽ lại, suy diễn hoặc đặt logo/huy hiệu/", prompt)

    def test_prompt_assigns_professional_roles_to_reference_assets(self) -> None:
        prompt = build_poster_prompt(
            "Ngày hội trải nghiệm đại học",
            aspect_ratio="9:16",
            width=1152,
            height=2048,
            reference_count=3,
        )

        self.assertIn("ẢNH THAM CHIẾU: 3 TÀI SẢN", prompt)
        self.assertIn("ảnh hero", prompt)
        self.assertIn("Bố cục story giàu nhịp điệu dọc", prompt)
        self.assertNotIn("Không có ảnh tham chiếu.", prompt)

    def test_generated_image_is_normalized_to_png_dimensions(self) -> None:
        source = io.BytesIO()
        Image.new("RGB", (640, 480), "navy").save(source, "JPEG")

        result = normalize_png(source.getvalue(), 1024, 1280)

        with Image.open(io.BytesIO(result)) as image:
            self.assertEqual(image.format, "PNG")
            self.assertEqual(image.size, (1024, 1280))

    def test_invalid_provider_response_is_rejected(self) -> None:
        with self.assertRaises(PosterGenerationError):
            PosterImageClient._image_url({"choices": []})

    def test_template_mode_renders_png_without_ai_provider(self) -> None:
        result = render_template(
            prompt="Ngày hội tham quan. Khám phá lớp học và phòng thí nghiệm.",
            template_id="campus-modern",
            width=1024,
            height=1280,
            reference_image=None,
        )

        with Image.open(io.BytesIO(result)) as image:
            self.assertEqual(image.format, "PNG")
            self.assertEqual(image.size, (1024, 1280))
        self.assertEqual(len(list_templates()), 3)


if __name__ == "__main__":
    unittest.main()
