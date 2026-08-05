import sys
import unittest
from pathlib import Path

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from api.models import Base, Project
from api.services.project_registry import require_project
from api.utils.ids import generate_id


def make_project(project_id: str) -> Project:
    return Project(
        id=project_id,
        mode="full",
        execution_mode="review",
        status="uploaded",
        title="Campus kiểm thử",
        state_revision=1,
        campus_brief="Review khuôn viên và phòng thí nghiệm.",
        style="modern",
        template_id="",
        error=None,
        created_at="2026-01-01T00:00:00+00:00",
        updated_at="2026-01-01T00:00:00+00:00",
    )


class ProjectRegistryTests(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)
        self.db.add(make_project("project-unique"))
        self.db.commit()

    def tearDown(self) -> None:
        self.db.close()
        self.engine.dispose()

    def test_project_is_publicly_addressable_without_an_owner(self) -> None:
        project = require_project(self.db, "project-unique")
        self.assertEqual(project.campus_brief, "Review khuôn viên và phòng thí nghiệm.")

    def test_missing_project_returns_not_found(self) -> None:
        with self.assertRaises(HTTPException) as raised:
            require_project(self.db, "missing")
        self.assertEqual(raised.exception.status_code, 404)

    def test_project_id_is_globally_unique(self) -> None:
        self.db.add(make_project("project-unique"))
        with self.assertRaises(IntegrityError):
            self.db.commit()
        self.db.rollback()

    def test_new_project_ids_use_8_random_characters(self) -> None:
        project_id = generate_id()
        self.assertEqual(len(project_id), 8)
        self.assertTrue(project_id.isalnum())
        self.assertEqual(project_id, project_id.lower())


if __name__ == "__main__":
    unittest.main()
