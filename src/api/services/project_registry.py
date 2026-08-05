import json
import re
from pathlib import Path

from fastapi import HTTPException
from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session

from ..models import Project
from ..utils.common import utc_now_iso

MAX_PROJECT_TITLE_LENGTH = 120
_CONTROL_CHARACTER_RE = re.compile(r"[\x00-\x1f\x7f-\x9f]")


def normalize_project_title(value: str) -> str:
    if not isinstance(value, str):
        raise ValueError("Title must be a string.")
    if _CONTROL_CHARACTER_RE.search(value):
        raise ValueError("Title must not contain control characters.")
    title = " ".join(value.split())
    if not title:
        raise ValueError("Title must not be empty.")
    if len(title) > MAX_PROJECT_TITLE_LENGTH:
        raise ValueError(f"Title must not exceed {MAX_PROJECT_TITLE_LENGTH} characters.")
    return title


def initial_project_title(description: str | None, filename: str | None = None) -> str:
    for candidate in (description, Path(filename).stem if filename else None):
        if candidate:
            normalized = " ".join(candidate.split())[:MAX_PROJECT_TITLE_LENGTH].strip()
            if normalized:
                return normalized
    return "Video campus mới"


def normalize_project_style(style: str | list[str] | None) -> str:
    if isinstance(style, str):
        try:
            style = json.loads(style)
        except json.JSONDecodeError:
            style = [style]
    styles = list(dict.fromkeys(part.strip().lower() for part in (style or []) if isinstance(part, str) and part.strip()))
    return json.dumps(styles, ensure_ascii=False) if len(styles) > 1 else (styles[0] if styles else "modern")


def create_project(db: Session, *, project_id: str, mode: str, execution_mode: str, campus_brief: str, style: str, template_id: str, source_filename: str | None = None) -> Project:
    now = utc_now_iso()
    project = Project(id=project_id, mode=mode, execution_mode=execution_mode, status="uploaded", title=initial_project_title(campus_brief, source_filename), state_revision=1, campus_brief=campus_brief, style=normalize_project_style(style), template_id=template_id, created_at=now, updated_at=now)
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


def list_projects(
    db: Session,
    *,
    limit: int,
    offset: int = 0,
    cursor_updated_at: str | None = None,
    cursor_id: str | None = None,
    status: str | None = None,
    mode: str | None = None,
    execution_mode: str | None = None,
) -> tuple[list[Project], int]:
    query = select(Project)
    count_query = select(func.count()).select_from(Project)
    if status:
        query = query.where(Project.status == status)
        count_query = count_query.where(Project.status == status)
    if mode:
        query = query.where(Project.mode == mode)
        count_query = count_query.where(Project.mode == mode)
    if execution_mode:
        query = query.where(Project.execution_mode == execution_mode)
        count_query = count_query.where(Project.execution_mode == execution_mode)
    if cursor_updated_at is not None and cursor_id is not None:
        query = query.where(or_(Project.updated_at < cursor_updated_at, (Project.updated_at == cursor_updated_at) & (Project.id < cursor_id)))
    items = db.scalars(query.order_by(Project.updated_at.desc(), Project.id.desc()).offset(offset).limit(limit)).all()
    total = int(db.scalar(count_query) or 0)
    return items, total


def rename_project(db: Session, *, project_id: str, title: str) -> Project:
    now = utc_now_iso()
    result = db.execute(update(Project).where(Project.id == project_id).values(title=title, updated_at=now))
    if result.rowcount == 1:
        db.commit()
        return require_project(db, project_id)
    db.rollback()
    raise HTTPException(status_code=404, detail="Project session not found.")


def project_summary_payload(project: Project) -> dict:
    return {
        "id": project.id,
        "session_id": project.id,
        "title": project.title,
        "state_revision": project.state_revision,
        "status": project.status,
        "updated_at": project.updated_at,
    }


def require_project(db: Session, project_id: str) -> Project:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy video review.")
    return project


def update_project_state(db: Session, project_id: str, *, status: str | None = None, error: str | None = None, commit: bool = True) -> Project | None:
    project = db.get(Project, project_id)
    if not project:
        return None
    if status is not None:
        project.status = status
    project.error = error if error is not None else (project.error if status == "error" else None)
    project.updated_at = utc_now_iso()
    project.state_revision += 1
    if commit:
        db.commit()
        db.refresh(project)
    return project


def touch_project_state(db: Session, project_id: str, *, commit: bool = True) -> Project | None:
    project = db.get(Project, project_id)
    if not project:
        return None
    project.updated_at = utc_now_iso()
    project.state_revision += 1
    if commit:
        db.commit()
        db.refresh(project)
    return project
