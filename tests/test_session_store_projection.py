import sys
import tempfile
import unittest
from contextlib import contextmanager
from pathlib import Path
from unittest.mock import patch

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from api.models import Base, Project, ProjectRuntime
from api.services.session_store import FileSessionStore


def make_project(project_id: str) -> Project:
    return Project(
        id=project_id,
        mode="full",
        execution_mode="review",
        status="queued",
        title="Campus A",
        state_revision=1,
        campus_brief="Review lớp học, phòng lab và ký túc xá.",
        style="modern",
        template_id="tpl-1",
        error=None,
        created_at="2026-01-01T00:00:00+00:00",
        updated_at="2026-01-02T00:00:00+00:00",
    )


class SessionStoreProjectionTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tempdir = tempfile.TemporaryDirectory()
        self.engine = create_engine(f"sqlite:///{Path(self.tempdir.name) / 'store.sqlite'}", future=True)
        Base.metadata.create_all(self.engine)
        self.SessionLocal = sessionmaker(bind=self.engine, expire_on_commit=False, class_=Session)
        with self.SessionLocal() as db:
            db.add(make_project("project-1"))
            db.commit()

        @contextmanager
        def _db_context_override():
            with self.SessionLocal() as session:
                yield session

        self.db_context_patcher = patch("api.services.session_store.db_context", _db_context_override)
        self.db_context_patcher.start()

    def tearDown(self) -> None:
        self.db_context_patcher.stop()
        self.engine.dispose()
        self.tempdir.cleanup()

    def _make_store(self) -> FileSessionStore:
        return FileSessionStore(artifact_storage=object(), event_service=object())

    def test_save_keeps_runtime_fields_only_in_postgres_runtime(self) -> None:
        store = self._make_store()
        store.save(
            {
                "session_id": "project-1",
                "storage_namespace": "public",
                "status": "queued",
                "mode": "full",
                "execution_mode": "review",
                "campus_brief": "Review lớp học, phòng lab và ký túc xá.",
                "style": "modern",
                "template_id": "tpl-1",
                "title": "Campus A",
                "artifacts": {"source_video_path": "private/key"},
            }
        )

        with self.SessionLocal() as db:
            stored = db.get(ProjectRuntime, "project-1").payload
        self.assertEqual(stored["storage_namespace"], "public")
        self.assertIn("artifacts", stored)
        self.assertNotIn("status", stored)
        self.assertNotIn("campus_brief", stored)
        self.assertNotIn("title", stored)

    def test_load_hydrates_project_fields_from_postgres(self) -> None:
        store = self._make_store()
        store.save({"session_id": "project-1", "storage_namespace": "public", "artifacts": {}})

        session = store.load("project-1")

        self.assertEqual(session["status"], "queued")
        self.assertEqual(session["mode"], "full")
        self.assertEqual(session["execution_mode"], "review")
        self.assertEqual(session["campus_brief"], "Review lớp học, phòng lab và ký túc xá.")
        self.assertEqual(session["template_id"], "tpl-1")

    def test_active_run_id_is_queryable_without_mongo(self) -> None:
        store = self._make_store()
        store.save(
            {
                "session_id": "project-1",
                "storage_namespace": "public",
                "active_run": {"run_id": "run-1", "status": "queued"},
            }
        )
        self.assertEqual(store.load_by_run_id("run-1")["session_id"], "project-1")
        self.assertEqual(store.active_run_ids(), ["run-1"])


if __name__ == "__main__":
    unittest.main()
