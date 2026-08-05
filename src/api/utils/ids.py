import secrets
import string

from sqlalchemy import select

from ..database import db_context
from ..models import Project

_PROJECT_ID_ALPHABET = string.ascii_lowercase + string.digits
_PROJECT_ID_LENGTH = 8


def generate_id(length: int = _PROJECT_ID_LENGTH) -> str:
    return "".join(secrets.choice(_PROJECT_ID_ALPHABET) for _ in range(length))


def generate_unique_project_id(length: int = _PROJECT_ID_LENGTH, max_attempts: int = 10) -> str:
    for _ in range(max_attempts):
        candidate = generate_id(length)
        with db_context() as db:
            existing = db.scalar(select(Project.id).where(Project.id == candidate))
        if existing is None:
            return candidate
    raise RuntimeError("Could not generate a unique short project id.")
