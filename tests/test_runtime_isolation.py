import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock
from unittest.mock import patch

from overlay_engine.config import EngineConfig
from overlay_engine.core.manager import EngineManager
from scene_pipeline.pipeline import _analyze_video_to_manifest, _prepare_pipeline_paths


class RuntimeIsolationTests(unittest.TestCase):
    def test_scene_cache_uses_content_and_project_output(self) -> None:
        with tempfile.TemporaryDirectory() as root:
            root_path = Path(root)
            first = root_path / "a" / "video.mp4"
            second = root_path / "b" / "video.mp4"
            first.parent.mkdir()
            second.parent.mkdir()
            first.write_bytes(b"first-video")
            second.write_bytes(b"second-video")

            first_paths = _prepare_pipeline_paths(first, root_path / "output-a")
            second_paths = _prepare_pipeline_paths(second, root_path / "output-b")

            self.assertNotEqual(first_paths["cache_dir"], second_paths["cache_dir"])
            self.assertTrue(first_paths["cache_dir"].is_relative_to(root_path / "output-a"))
            self.assertTrue(second_paths["cache_dir"].is_relative_to(root_path / "output-b"))
            self.assertTrue(first_paths["prompt_debug_path"].is_relative_to(root_path / "output-a"))
            self.assertTrue(second_paths["prompt_debug_path"].is_relative_to(root_path / "output-b"))
            self.assertNotEqual(first_paths["prompt_debug_path"], second_paths["prompt_debug_path"])
            self.assertEqual(first_paths["scenes_cache_path"].name, "scenes.json")
            self.assertEqual(first_paths["script_manifest_path"].name, "script_manifest.json")

    def test_render_cleanup_only_removes_its_own_job_directory(self) -> None:
        with tempfile.TemporaryDirectory() as root:
            root_path = Path(root)

            class Config(EngineConfig):
                TEMP_DIR = root_path / "temp"
                MAX_RENDER_WORKERS = 1

            plan = root_path / "plan.json"
            source = root_path / "source.mp4"
            output = root_path / "output.mp4"
            plan.write_text(
                json.dumps(
                    {
                        "scenes": [
                            {
                                "template_id": "minimalist/two-lines-text",
                                "start_ms": 0,
                                "end_ms": 1000,
                            }
                        ]
                    }
                ),
                encoding="utf-8",
            )
            source.write_bytes(b"video")
            active_job = Config.TEMP_DIR / "jobs" / "render_other"
            active_job.mkdir(parents=True)
            (active_job / "active").write_text("keep", encoding="utf-8")

            manager = EngineManager(Config)
            job_dirs: list[Path] = []

            def render(tasks, _callback):
                job_dirs.append(tasks[0].output_path.parent)
                tasks[0].output_path.write_bytes(b"overlay")
                return [
                    {
                        "order": 1,
                        "file": tasks[0].output_path,
                        "start_ms": 0,
                        "end_ms": 1000,
                        "position": "center",
                        "scale": 1,
                    }
                ]

            manager._render_overlays = render
            manager.compiler = Mock()
            manager.compiler.get_render_profile.return_value = {"fps": 30}
            manager.compiler.compile.side_effect = lambda **kwargs: kwargs["output_video"].write_bytes(b"done")

            manager.compile_from_plan(plan, source, output)

            self.assertTrue(active_job.exists())
            self.assertFalse(job_dirs[0].exists())

    def test_analyze_recreates_cache_parent_before_writing(self) -> None:
        with tempfile.TemporaryDirectory() as root:
            root_path = Path(root)
            video_path = root_path / "video.mp4"
            output_dir = root_path / "out"
            video_path.write_bytes(b"video-bytes")
            paths = _prepare_pipeline_paths(video_path, output_dir)
            cache_dir = paths["cache_dir"]
            if cache_dir.exists():
                import shutil

                shutil.rmtree(cache_dir)

            fake_manifest = Mock()
            fake_manifest.segments = []

            with (
                patch("scene_pipeline.pipeline.SceneProcessor") as processor_cls,
                patch("scene_pipeline.pipeline.VLMDescriber") as describer_cls,
                patch("scene_pipeline.pipeline.ScriptGenerator") as generator_cls,
            ):
                processor_cls.return_value.detect_and_extract.return_value = [
                    (0.0, 1.0, output_dir / "kf05.jpg", output_dir / "kf50.jpg", output_dir / "kf90.jpg")
                ]
                describer_cls.return_value.describe_scene.return_value = "scene"
                generator_cls.return_value.generate_script.return_value = fake_manifest

                _analyze_video_to_manifest(video_path, "meta", output_dir)

            self.assertTrue(paths["scenes_cache_path"].exists())

    def test_failed_render_job_is_kept_and_reused(self) -> None:
        with tempfile.TemporaryDirectory() as root:
            root_path = Path(root)

            class Config(EngineConfig):
                TEMP_DIR = root_path / "temp"
                MAX_RENDER_WORKERS = 1

            plan = root_path / "plan.json"
            source = root_path / "source.mp4"
            output = root_path / "output.mp4"
            plan.write_text(json.dumps({"scenes": [{"template_id": "minimalist/two-lines-text", "start_ms": 0, "end_ms": 1000}]}), encoding="utf-8")
            source.write_bytes(b"video")

            manager = EngineManager(Config)
            manager.compiler = Mock()
            manager.compiler.get_render_profile.return_value = {"fps": 30}
            manager.compiler.compile.side_effect = [RuntimeError("boom"), lambda **kwargs: kwargs["output_video"].write_bytes(b"done")]
            calls = 0

            def render_scene(*args, **kwargs):
                nonlocal calls
                calls += 1
                kwargs["output_path"].write_bytes(b"overlay")
                return kwargs["output_path"]

            manager.renderer.render_scene = render_scene

            with self.assertRaises(RuntimeError):
                manager.compile_from_plan(plan, source, output)
            self.assertEqual(calls, 1)

            manager.compile_from_plan(plan, source, output)
            self.assertEqual(calls, 1)


if __name__ == "__main__":
    unittest.main()
