import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from api.services.project_execution import (
    STAGE_DRAFT_SUBTITLES,
    STAGE_PLANNING_OVERLAY,
    STAGE_RENDERING_AUDIO,
    STAGE_RENDERING_VIDEO,
    build_stage_plan,
)


class ProjectExecutionPlanTests(unittest.TestCase):
    def test_initial_review_full_stops_after_plan(self) -> None:
        session = {
            "mode": "full",
            "execution_mode": "review",
            "artifacts": {},
        }
        self.assertEqual(
            build_stage_plan(session, "initial"),
            [STAGE_DRAFT_SUBTITLES, STAGE_PLANNING_OVERLAY],
        )

    def test_initial_auto_full_runs_all_missing_stages(self) -> None:
        session = {
            "mode": "full",
            "execution_mode": "auto",
            "artifacts": {},
        }
        self.assertEqual(
            build_stage_plan(session, "initial"),
            [
                STAGE_DRAFT_SUBTITLES,
                STAGE_PLANNING_OVERLAY,
                STAGE_RENDERING_AUDIO,
                STAGE_RENDERING_VIDEO,
            ],
        )

    def test_continue_overlay_only_compiles_video(self) -> None:
        session = {
            "mode": "overlay",
            "execution_mode": "review",
            "artifacts": {
                "subtitle_path": "subtitle.srt",
                "plan_path": "plan.json",
            },
        }
        self.assertEqual(build_stage_plan(session, "continue"), [STAGE_RENDERING_VIDEO])

    def test_recompile_only_enqueues_video_stage(self) -> None:
        session = {
            "mode": "full",
            "execution_mode": "review",
            "artifacts": {
                "subtitle_path": "subtitle.srt",
                "plan_path": "plan.json",
                "voiceover_video_path": "voice.mp4",
            },
        }
        self.assertEqual(build_stage_plan(session, "recompile"), [STAGE_RENDERING_VIDEO])


if __name__ == "__main__":
    unittest.main()
