import re
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from api.services.artifact_storage import MinioArtifactStorage
from api.routers.projects import _parse_range_header


class ArtifactStorageTests(unittest.TestCase):
    def test_object_key_uses_project_stage_artifact_layout(self) -> None:
        key = MinioArtifactStorage._object_key("public", "project-1", "final-video", "final.mp4")
        self.assertRegex(
            key,
            re.compile(r"^public/namespaces/public/projects/project-1/artifacts/final-video\.mp4$"),
        )

    def test_object_key_routes_intermediate_artifacts_to_tmp(self) -> None:
        key = MinioArtifactStorage._object_key("public", "project-1", "plan", "plan.json")
        self.assertRegex(
            key,
            re.compile(r"^private/namespaces/public/projects/project-1/artifacts/plan\.json$"),
        )

    def test_cleanup_path_removes_only_scratch_content(self) -> None:
        with tempfile.TemporaryDirectory() as scratch_root, tempfile.TemporaryDirectory() as outside_root:
            storage = object.__new__(MinioArtifactStorage)
            storage.scratch_root = Path(scratch_root)

            scratch_file = Path(scratch_root) / "namespaces" / "u" / "projects" / "p" / "review" / "file.txt"
            scratch_file.parent.mkdir(parents=True)
            scratch_file.write_text("x", encoding="utf-8")
            outside_file = Path(outside_root) / "keep.txt"
            outside_file.write_text("y", encoding="utf-8")

            storage.cleanup_path(scratch_file)
            storage.cleanup_path(outside_file)

            self.assertFalse(scratch_file.exists())
            self.assertTrue(outside_file.exists())

    def test_parse_range_header_supports_prefix_and_suffix_ranges(self) -> None:
        self.assertEqual(_parse_range_header("bytes=10-19", 100), (10, 19))
        self.assertEqual(_parse_range_header("bytes=90-", 100), (90, 99))
        self.assertEqual(_parse_range_header("bytes=-10", 100), (90, 99))
        self.assertIsNone(_parse_range_header("bytes=120-140", 100))

    def test_materialized_name_uses_artifact_kind_and_extension(self) -> None:
        name = MinioArtifactStorage._materialized_name(
            "source-video",
            "C_N_H_3_PH_NG_NG_95M2_FULL_N_I_TH_T_P_KH_I_CH.mp4",
        )
        self.assertEqual(name, "source-video.mp4")

    def test_materialize_file_streams_object_into_target_dir(self) -> None:
        with tempfile.TemporaryDirectory() as scratch_root:
            storage = object.__new__(MinioArtifactStorage)
            storage.bucket_name = "edu-media"
            storage.scratch_root = Path(scratch_root)
            storage._materialize_lock = __import__("threading").Lock()
            response = Mock()
            response.stream.return_value = [b"hello", b"-world"]
            storage.client = Mock()
            storage.client.get_object.return_value = response
            storage.client.stat_object.return_value = Mock(
                size=11,
                last_modified=None,
            )

            target = storage.materialize_file(
                storage_namespace="u1",
                session_id="p1",
                artifact="source-video",
                storage_key="private/namespaces/u1/projects/p1/upload/source-video.mp4",
                filename="source.mp4",
                target_dir=Path(scratch_root) / "inputs",
            )

            self.assertIsNotNone(target)
            self.assertTrue(Path(target).exists())
            self.assertEqual(Path(target).read_bytes(), b"hello-world")
            response.close.assert_called_once()
            response.release_conn.assert_called_once()

    def test_stage_dir_isolated_by_run_id(self) -> None:
        with tempfile.TemporaryDirectory() as scratch_root:
            storage = object.__new__(MinioArtifactStorage)
            storage.bucket_name = "edu-media"
            storage.scratch_root = Path(scratch_root)
            storage.client = Mock()
            first = storage.stage_dir("u1", "p1", "run-a", "rendering_video")
            second = storage.stage_dir("u1", "p1", "run-b", "rendering_video")
            self.assertNotEqual(first, second)

    def test_clear_tmp_project_removes_local_tmp_and_minio_prefix(self) -> None:
        with tempfile.TemporaryDirectory() as scratch_root:
            storage = object.__new__(MinioArtifactStorage)
            storage.bucket_name = "makeup-video"
            storage.scratch_root = Path(scratch_root)
            storage.client = Mock()
            storage.client.list_objects.return_value = []
            root = storage.project_root("u1", "p1")
            for name in ("runtime", "outputs"):
                path = root / name
                path.mkdir(parents=True, exist_ok=True)
                (path / "x.txt").write_text("1", encoding="utf-8")

            storage.clear_tmp_project("u1", "p1")

            self.assertFalse((root / "runtime").exists())
            self.assertFalse((root / "outputs").exists())


if __name__ == "__main__":
    unittest.main()
