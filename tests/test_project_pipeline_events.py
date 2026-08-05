import sys
import unittest
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from api.services.project_execution import (  # noqa: E402
    STAGE_DRAFT_SUBTITLES,
    STAGE_PLANNING_OVERLAY,
    STAGE_RENDERING_AUDIO,
    STAGE_RENDERING_VIDEO,
)
from api.services.project_pipeline_service import ProjectPipelineService  # noqa: E402


class ProjectPipelineEventTests(unittest.TestCase):
    def test_event_type_preserves_artifact_and_terminal_events(self) -> None:
        processing_project = SimpleNamespace(status=STAGE_PLANNING_OVERLAY)
        review_project = SimpleNamespace(status="awaiting_review")
        completed_project = SimpleNamespace(status="completed")
        failed_project = SimpleNamespace(status="error", error="boom")

        self.assertEqual(ProjectPipelineService._public_event_type("project_snapshot", processing_project), "stage_changed")
        self.assertEqual(ProjectPipelineService._public_event_type("artifact_ready", processing_project), "artifact_ready")
        self.assertEqual(ProjectPipelineService._public_event_type("project_snapshot", review_project), "draft_ready")
        self.assertEqual(ProjectPipelineService._public_event_type("artifact_ready", completed_project), "completed")
        self.assertEqual(ProjectPipelineService._public_event_type("project_snapshot", failed_project), "error")

    def test_stage_payload_is_stable_for_frontend_progress(self) -> None:
        self.assertEqual(
            ProjectPipelineService._stage_payload(STAGE_RENDERING_VIDEO),
            {
                "code": STAGE_RENDERING_VIDEO,
                "label": "Đang xuất video",
                "order": 5,
                "total": 6,
            },
        )

    def test_artifact_payload_maps_pipeline_stages_to_public_urls(self) -> None:
        project_payload = {
            "artifacts": {
                "subtitle_url": "/v1/projects/p/files/subtitle",
                "voiceover_video_url": "/v1/projects/p/files/voiceover-video",
                "final_video_url": "/v1/projects/p/files/final-video",
            }
        }

        self.assertEqual(
            ProjectPipelineService._artifact_payload(project_payload, STAGE_DRAFT_SUBTITLES),
            {"kind": "subtitle", "url": "/v1/projects/p/files/subtitle"},
        )
        self.assertEqual(
            ProjectPipelineService._artifact_payload(project_payload, STAGE_RENDERING_AUDIO),
            {"kind": "voiceover-video", "url": "/v1/projects/p/files/voiceover-video"},
        )
        self.assertEqual(
            ProjectPipelineService._artifact_payload(project_payload, STAGE_RENDERING_VIDEO),
            {"kind": "final-video", "url": "/v1/projects/p/files/final-video"},
        )

    def test_plan_artifact_event_has_stable_kind_without_public_file_url(self) -> None:
        self.assertEqual(
            ProjectPipelineService._artifact_payload({"artifacts": {}}, STAGE_PLANNING_OVERLAY),
            {"kind": "plan", "url": None},
        )


if __name__ == "__main__":
    unittest.main()
