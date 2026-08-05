import asyncio
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from overlay_engine.plan import runner as overlay_runner
from scene_pipeline.script_generator import ScriptGenerator
from scene_pipeline.vlm_describer import VLMDescriber


class LlmConfigurationTests(unittest.TestCase):
    def test_video_scene_components_use_video_llm_namespace(self) -> None:
        required = {
            "VIDEO_LLM_BASE_URL": "http://video-litellm.test/v1",
            "VIDEO_VLM_MODEL_NAME": "video-vlm-model",
            "VIDEO_SCRIPT_LLM_MODEL_NAME": "video-script-model",
        }
        optional = {"VIDEO_LLM_API_KEY": "video-test-key"}

        with (
            patch(
                "scene_pipeline.vlm_describer.get_env",
                side_effect=lambda name: required[name],
            ),
            patch(
                "scene_pipeline.vlm_describer.get_env_optional",
                side_effect=lambda name: optional.get(name),
            ),
        ):
            describer = VLMDescriber()

        with (
            patch(
                "scene_pipeline.script_generator.get_env",
                side_effect=lambda name: required[name],
            ),
            patch(
                "scene_pipeline.script_generator.get_env_optional",
                side_effect=lambda name: optional.get(name),
            ),
        ):
            generator = ScriptGenerator()

        self.assertEqual(describer.api_base, "http://video-litellm.test/v1")
        self.assertEqual(describer.api_key, "video-test-key")
        self.assertEqual(describer.model_name, "video-vlm-model")
        self.assertEqual(generator.api_base, "http://video-litellm.test/v1")
        self.assertEqual(generator.api_key, "video-test-key")
        self.assertEqual(generator.model_name, "video-script-model")

    def test_overlay_planner_uses_video_llm_namespace(self) -> None:
        required = {
            "VIDEO_LLM_BASE_URL": "http://video-litellm.test/v1",
            "VIDEO_OVERLAY_LLM_MODEL_NAME": "video-overlay-model",
        }
        completion = AsyncMock(
            return_value=SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content="[]"))]
            )
        )

        with (
            patch.object(overlay_runner.litellm, "acompletion", completion),
            patch.object(
                overlay_runner,
                "get_env",
                side_effect=lambda name: required[name],
            ),
            patch.object(
                overlay_runner,
                "get_env_optional",
                side_effect=lambda name: (
                    "video-test-key" if name == "VIDEO_LLM_API_KEY" else None
                ),
            ),
            patch.object(overlay_runner, "get_env_int", return_value=180),
        ):
            result = asyncio.run(overlay_runner._chat_once("prompt"))

        self.assertEqual(result, "[]")
        kwargs = completion.await_args.kwargs
        self.assertEqual(kwargs["api_base"], "http://video-litellm.test/v1")
        self.assertEqual(kwargs["api_key"], "video-test-key")
        self.assertEqual(kwargs["model"], "openai/video-overlay-model")


if __name__ == "__main__":
    unittest.main()
