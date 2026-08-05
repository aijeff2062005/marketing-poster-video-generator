import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from scene_pipeline.prompt_builders import (
    PLANNER_SYSTEM_PROMPT,
    WRITER_SYSTEM_PROMPT,
    build_semantic_planner_prompt,
    build_transcript_writer_prompt,
)


class CampusPromptTests(unittest.TestCase):
    def test_planner_models_a_campus_tour_not_a_lesson(self) -> None:
        prompt = build_semantic_planner_prompt(
            [{"scene_index": 0, "desc": "Toàn cảnh lớp học"}],
            "Review lớp học, phòng thí nghiệm và ký túc xá.",
        )

        self.assertIn("classroom", prompt)
        self.assertIn("laboratory", prompt)
        self.assertIn("dormitory", prompt)
        self.assertIn("hành trình tham quan", prompt)
        self.assertIn("không phải video giảng bài", WRITER_SYSTEM_PROMPT)
        self.assertIn("không được", PLANNER_SYSTEM_PROMPT.lower())

    def test_writer_forbids_unverified_campus_claims(self) -> None:
        prompt = build_transcript_writer_prompt(
            [{"scene_index": 0, "desc": "Một phòng có bàn ghế"}],
            [{"scene_index": 0, "scene_type": "classroom", "should_speak": True}],
            "",
        )

        for claim in ("học phí", "kiểm định", "sức chứa", "trang thiết bị"):
            self.assertIn(claim, prompt)
        self.assertIn("Không biến nội dung thành bài giảng", prompt)


if __name__ == "__main__":
    unittest.main()
