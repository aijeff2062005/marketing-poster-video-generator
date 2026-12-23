from __future__ import annotations

import json
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

SRC_DIR = Path(__file__).resolve().parents[1] / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from api.services.project_execution import (
    STAGE_DIRECTOR_PLANNING,
    STAGE_RENDERING_AUDIO,
    STAGE_RENDERING_VIDEO,
    build_stage_plan,
)
from director_engine.agent import DirectorAgent
from director_engine.models import VideoStoryboard
from scene_pipeline.motion_compiler import _zoompan_filter


def test_director_agent_normalizes_alternating_bg_and_image_flag(monkeypatch: pytest.MonkeyPatch) -> None:
    fake_payload = {
        "title": "4 Thứ Cần Kiểm Tra Trước Khi Dùng Kịch Bản AI",
        "theme": "dark-pink",
        "aspect_ratio": "9:16",
        "style_bible": "Clean modern editorial style",
        "scenes": [
            {
                "scene_id": 1,
                "kind": "infographic",
                "bg_variant": "dark",
                "layout_type": "intro-script-card",
                "estimated_sec": 5.0,
                "narration": "Trước khi dùng kịch bản AI hãy tự kiểm tra 4 thứ này.",
                "title": "TRƯỚC KHI DÙNG KỊCH BẢN AI",
                "highlights": ["KỊCH BẢN AI"],
                "data": {"badge": "SCRIPT AI"},
            },
            {
                "scene_id": 2,
                "kind": "image_motion",
                "bg_variant": "dark",
                "layout_type": "image-ken-burns",
                "estimated_sec": 6.0,
                "narration": "Cảnh minh họa phòng học hiện đại.",
                "title": "KHÔNG GIAN HỌC TẬP",
                "highlights": ["HỌC TẬP"],
                "image_prompt": "Modern bright university classroom",
            },
        ],
    }

    fake_response = SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps(fake_payload, ensure_ascii=False)))]
    )
    monkeypatch.setattr("director_engine.agent.litellm.completion", lambda **kwargs: fake_response)

    agent = DirectorAgent(api_base="http://localhost:4000", api_key="test", model_name="test-model")
    storyboard = agent.plan_storyboard("Test prompt", theme="dark-pink", allow_image_scenes=False)

    assert isinstance(storyboard, VideoStoryboard)
    assert len(storyboard.scenes) == 2
    assert storyboard.scenes[0].bg_variant == "dark"
    assert storyboard.scenes[1].bg_variant == "light"
    # When allow_image_scenes=False, image_motion is downgraded to infographic
    assert storyboard.scenes[1].kind == "infographic"
    assert storyboard.scenes[1].image_prompt is None
    assert storyboard.total_duration_sec == 11.0


def test_build_stage_plan_prompt_to_video_review_and_auto() -> None:
    review_session = {"mode": "prompt_to_video", "execution_mode": "review", "artifacts": {}}
    assert build_stage_plan(review_session, "initial") == [STAGE_DIRECTOR_PLANNING]

    review_continue = {
        "mode": "prompt_to_video",
        "execution_mode": "review",
        "artifacts": {"storyboard_path": "storyboard.json"},
    }
    assert build_stage_plan(review_continue, "continue") == [STAGE_RENDERING_AUDIO, STAGE_RENDERING_VIDEO]

    auto_session = {"mode": "prompt_to_video", "execution_mode": "auto", "artifacts": {}}
    assert build_stage_plan(auto_session, "initial") == [
        STAGE_DIRECTOR_PLANNING,
        STAGE_RENDERING_AUDIO,
        STAGE_RENDERING_VIDEO,
    ]


def test_zoompan_filter_variants() -> None:
    for motion in ("zoom_in", "zoom_out", "pan_left", "pan_right"):
        expr = _zoompan_filter(motion, frames=150, width=1080, height=1920, fps=30)
        assert "zoompan=" in expr
        assert "1080x1920" in expr
        assert "fps=30" in expr


def test_motion_infographic_templates_exist_and_valid_json() -> None:
    root = Path(__file__).resolve().parents[1] / "assets" / "overlay_templates" / "compositions" / "motion-infographic"
    expected = (
        "intro-script-card",
        "checklist-card",
        "compare-grid-2x2",
        "vertical-flowchart",
        "branch-diagram",
        "outro-bars",
    )
    for name in expected:
        meta_path = root / name / "template.json"
        html_path = root / name / "template.html"
        assert meta_path.is_file(), f"Missing {meta_path}"
        assert html_path.is_file(), f"Missing {html_path}"
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        assert meta["width"] == 1080
        assert meta["height"] == 1920
        assert meta["hasBackground"] is True


def test_render_from_storyboard_defers_html_until_after_tts_and_falls_back_to_template(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from workflows import prompt_to_video

    storyboard = VideoStoryboard(
        title="Test Video",
        theme="dark-pink",
        creative_mode="dynamic_html",
        scenes=[
            {
                "scene_id": 1,
                "kind": "infographic",
                "bg_variant": "dark",
                "layout_type": "intro-script-card",
                "estimated_sec": 5.0,
                "narration": "Xin chào các bạn.",
                "title": "XIN CHÀO",
                "highlights": ["CHÀO"],
                "data": {"badge": "INTRO"},
            }
        ],
    )

    seen_actual_secs: list[float | None] = []

    class FakeDirector:
        def enrich_storyboard_html(self, sb: VideoStoryboard) -> tuple[VideoStoryboard, float]:
            seen_actual_secs.append(sb.scenes[0].actual_sec)
            updated = sb.scenes[0].model_copy(update={"html_code": "<!DOCTYPE html><html><body>broken</body></html>"})
            return sb.model_copy(update={"scenes": [updated]}), 0.12

    fallback_calls: list[str] = []

    class FakeRenderer:
        def render_html_scene(self, **kwargs):
            raise RuntimeError("Simulated HyperFrames dynamic HTML failure")

        def render_scene(self, template_id: str, output_path: Path, **kwargs):
            fallback_calls.append(template_id)
            output_path.write_bytes(b"fake-mp4")
            return output_path

    def fake_tts(text, out_wav: Path, estimated_sec, work_dir, voice_generator=None) -> float:
        out_wav.write_bytes(b"fake-wav")
        return 7.42

    def fake_subprocess_run(cmd, *args, **kwargs):
        # Handle ffmpeg audio concat
        Path(cmd[-1]).write_bytes(b"fake-full-wav")
        return SimpleNamespace(returncode=0, stdout="", stderr="")

    def fake_stitch(clip_paths, audio_path, output_path: Path, **kwargs):
        output_path.write_bytes(b"fake-final-mp4")
        return output_path

    monkeypatch.setattr(prompt_to_video, "_synthesize_scene_audio", fake_tts)
    monkeypatch.setattr(prompt_to_video.subprocess, "run", fake_subprocess_run)
    monkeypatch.setattr(prompt_to_video, "stitch_scene_clips", fake_stitch)

    result = prompt_to_video.render_from_storyboard(
        storyboard,
        tmp_path,
        director=FakeDirector(),  # type: ignore[arg-type]
        renderer=FakeRenderer(),  # type: ignore[arg-type]
    )

    # Dynamic HTML was generated AFTER TTS so it received exact actual_sec (7.42), not None/estimated_sec
    assert seen_actual_secs == [7.42]
    # Failed dynamic HTML fell back cleanly to static template
    assert fallback_calls == ["motion-infographic/intro-script-card"]
    assert Path(result["video_path"]).exists()
    assert result["timings"]["llm_html_gen_sec"] == 0.12
