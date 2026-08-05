import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from overlay_engine.plan.runner import _build_overlay_prompt
from api.services.project_registry import normalize_project_style
from overlay_engine.utils.overlay_plan import _normalize_styles, tool_analyze_subtitle


class OverlayPromptTests(unittest.TestCase):
    def test_normalize_styles_accepts_json_array(self) -> None:
        self.assertEqual(_normalize_styles('["luxury","modern","missing"]'), ["luxury", "modern"])

    def test_analyze_subtitle_returns_only_selected_styles(self) -> None:
        with patch("overlay_engine.utils.overlay_plan.aggregator.get_subtitle_items", return_value=[{"id": 1}]):
            result = tool_analyze_subtitle("demo.srt", '["luxury","modern"]')
        self.assertEqual(result["available_styles"], ["luxury", "modern"])
        self.assertTrue(all(item["theme"] in {"luxury", "modern"} for item in result["template_specs"]))

    def test_project_style_is_canonicalized(self) -> None:
        self.assertEqual(normalize_project_style('[" Luxury ","modern","luxury"]'), '["luxury", "modern"]')

    def test_prompt_requires_style_rotation(self) -> None:
        prompt = _build_overlay_prompt(
            subtitle_items=[{"id": 1, "text": "demo"}],
            template_specs=[{"template_id": "luxury/a", "theme": "luxury"}],
            styles=["luxury", "modern"],
            preferred_template_id="luxury/a",
        )
        self.assertIn("tránh lặp liên tiếp cùng một style", prompt)
        self.assertIn("Không dùng liên tiếp cùng một template_id", prompt)
        self.assertIn("tour/review cơ sở giáo dục", prompt)
        self.assertIn("học phí", prompt)
        self.assertNotIn("công thức", prompt)


if __name__ == "__main__":
    unittest.main()
