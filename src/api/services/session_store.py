from pathlib import Path

from fastapi import HTTPException
from sqlalchemy import select

from ..config import SESSION_ID_RE
from ..database import db_context
from ..models import Project, ProjectRuntime
from ..utils.common import utc_now_iso
from .artifact_storage import MinioArtifactStorage, StoredArtifact
from .project_registry import touch_project_state, update_project_state

ARTIFACT_KEYS = {
    "source-video": "source_video_path",
    "subtitle": "subtitle_path",
    "script-manifest": "script_manifest_path",
    "voiceover": "voiceover_path",
    "voice-chunks": "voice_chunks_path",
    "voiceover-video": "voiceover_video_path",
    "final-video": "final_video_path",
    "plan": "plan_path",
}
PROJECT_PROJECTION_FIELDS = {
    "title",
    "mode",
    "execution_mode",
    "status",
    "campus_brief",
    "style",
    "template_id",
    "error",
    "created_at",
    "updated_at",
}


class FileSessionStore:
    def __init__(self, artifact_storage: MinioArtifactStorage, event_service) -> None:
        self.artifact_storage = artifact_storage
        self.event_service = event_service

    def create_stage_dir(self, session_id: str, storage_namespace: str, run_id: str, stage: str) -> Path:
        return self.artifact_storage.stage_dir(storage_namespace, session_id, run_id, stage)

    def create_review_dir(self, session_id: str, storage_namespace: str) -> Path:
        return self.artifact_storage.review_dir(storage_namespace, session_id)

    def validate_id(self, session_id: str) -> str:
        if not SESSION_ID_RE.fullmatch(session_id):
            raise HTTPException(status_code=404, detail="Project session not found.")
        return session_id

    def load(self, session_id: str) -> dict:
        with db_context() as db:
            row = db.get(ProjectRuntime, self.validate_id(session_id))
            project = db.get(Project, session_id)
            if row is None:
                raise HTTPException(status_code=404, detail="Project session not found.")
            session = dict(row.payload or {})
        if session.get("session_id") != session_id:
            raise HTTPException(status_code=500, detail="Project session manifest is inconsistent.")
        if project is not None:
            session = self._merge_project_fields(session, project)
        return session

    def save(self, session: dict) -> None:
        session_id = self.validate_id(session["session_id"])
        now = utc_now_iso()
        document = self._runtime_document(session)
        active_run = document.get("active_run")
        active_run_id = active_run.get("run_id") if isinstance(active_run, dict) else None
        with db_context() as db:
            row = db.get(ProjectRuntime, session_id)
            if row is None:
                row = ProjectRuntime(
                    session_id=session_id,
                    active_run_id=active_run_id,
                    payload=document,
                    created_at=now,
                    updated_at=now,
                )
                db.add(row)
            else:
                row.active_run_id = active_run_id
                row.payload = document
                row.updated_at = now
            db.commit()

    def delete(self, session_id: str, storage_namespace: str | None = None) -> None:
        self.validate_id(session_id)
        with db_context() as db:
            row = db.get(ProjectRuntime, session_id)
            document = dict(row.payload or {}) if row is not None else {}
            if row is not None:
                db.delete(row)
                db.commit()
        namespace = storage_namespace or document.get("storage_namespace")
        if namespace:
            self.artifact_storage.delete_project(namespace, session_id)
        self.event_service.delete_stream(session_id)

    def set_state(self, session: dict, *, status: str | None = None, error: str | None = None) -> None:
        if status is not None:
            session["status"] = status
        if error is not None:
            session["error"] = error
        elif status != "error":
            session.pop("error", None)
        with db_context() as db:
            project = update_project_state(
                db,
                session["session_id"],
                status=status,
                error=error,
                commit=False,
            )
            if project is None:
                raise HTTPException(status_code=404, detail="Project session not found.")
            db.commit()
        self.save(session)
        self.event_service.publish_project(project, kind="project_snapshot")

    def touch_project(self, session: dict, *, kind: str, stage: str | None = None, run_id: str | None = None) -> None:
        with db_context() as db:
            project = touch_project_state(db, session["session_id"], commit=False)
            if project is None:
                return
            db.commit()
        self.save(session)
        self.event_service.publish_project(project, kind=kind, stage=stage, run_id=run_id)

    def artifact_path(self, session: dict, artifact: str, *, target_dir: Path | None = None) -> Path | None:
        artifact_key = self.artifact_key_name(artifact)
        storage_value = (session.get("artifacts") or {}).get(artifact_key)
        if not storage_value:
            return None
        storage_namespace = session.get("storage_namespace")
        session_id = session.get("session_id")
        if not storage_namespace or not session_id:
            raise HTTPException(status_code=500, detail="Project runtime is missing storage metadata.")
        return self.artifact_storage.materialize_file(
            storage_namespace=storage_namespace,
            session_id=session_id,
            artifact=artifact,
            storage_key=storage_value,
            filename=((session.get("artifact_files") or {}).get(artifact_key) or None),
            target_dir=target_dir,
        )

    def has_artifact(self, session: dict, artifact: str) -> bool:
        artifact_key = self.artifact_key_name(artifact)
        storage_value = (session.get("artifacts") or {}).get(artifact_key)
        if not storage_value:
            return False
        storage_namespace = session.get("storage_namespace")
        session_id = session.get("session_id")
        if not storage_namespace or not session_id:
            return False
        return self.artifact_storage.object_exists(storage_value)

    def artifact_storage_key(self, session: dict, artifact: str) -> str | None:
        artifact_key = self.artifact_key_name(artifact)
        return (session.get("artifacts") or {}).get(artifact_key)

    def update_artifacts(
        self,
        session: dict,
        *,
        run_id: str | None = None,
        stage: str | None = None,
        **paths: Path | str | tuple[Path | str, str | None] | None,
    ) -> None:
        artifacts = dict(session.get("artifacts") or {})
        artifact_files = dict(session.get("artifact_files") or {})
        artifact_meta = dict(session.get("artifact_meta") or {})
        storage_namespace = session.get("storage_namespace")
        for key, value in paths.items():
            if value:
                if not storage_namespace:
                    raise HTTPException(status_code=500, detail="Project runtime is missing storage metadata.")
                stored = self.store_artifact_file(
                    session_id=session["session_id"],
                    storage_namespace=storage_namespace,
                    artifact_key=key,
                    value=value,
                    run_id=run_id,
                    stage=stage,
                )
                artifacts[key] = stored.storage_key
                artifact_files[key] = stored.filename
                artifact_meta[key] = {
                    "filename": stored.filename,
                    "content_type": stored.content_type,
                    "size_bytes": stored.size_bytes,
                    "checksum_sha256": stored.checksum_sha256,
                }
        session["artifacts"] = artifacts
        session["artifact_files"] = artifact_files
        session["artifact_meta"] = artifact_meta
        self.save(session)

    def store_artifact_file(
        self,
        *,
        session_id: str,
        storage_namespace: str,
        artifact_key: str,
        value: Path | str | tuple[Path | str, str | None],
        run_id: str | None = None,
        stage: str | None = None,
    ) -> StoredArtifact:
        path_value, content_type = self._normalize_artifact_value(value)
        stored = self.artifact_storage.store_file(
            storage_namespace=storage_namespace,
            session_id=session_id,
            artifact=self._artifact_kind_from_key(artifact_key),
            source_path=path_value,
            content_type=content_type,
            run_id=run_id,
            stage=stage,
        )
        self.artifact_storage.cleanup_path(path_value)
        return stored

    def create_upload_dir(self, session_id: str, storage_namespace: str) -> Path:
        return self.artifact_storage.upload_dir(session_id, storage_namespace)

    def _project_row(self, session_id: str) -> Project | None:
        with db_context() as db:
            return db.get(Project, self.validate_id(session_id))

    def reconcile_runtime_projection(self) -> int:
        return 0

    def load_by_run_id(self, run_id: str) -> dict:
        with db_context() as db:
            session_id = db.scalar(
                select(ProjectRuntime.session_id).where(ProjectRuntime.active_run_id == run_id)
            )
        if session_id is None:
            raise ValueError(f"Project run not found: {run_id}")
        return self.load(session_id)

    def active_run_ids(self) -> list[str]:
        with db_context() as db:
            values = db.scalars(
                select(ProjectRuntime.active_run_id).where(ProjectRuntime.active_run_id.is_not(None))
            ).all()
        return [str(value) for value in values if value]

    @staticmethod
    def _runtime_document(session: dict) -> dict:
        document = dict(session)
        for field in PROJECT_PROJECTION_FIELDS:
            document.pop(field, None)
        return document

    @staticmethod
    def _merge_project_fields(session: dict, project: Project) -> dict:
        merged = dict(session)
        merged.update(
            title=project.title,
            mode=project.mode,
            execution_mode=project.execution_mode,
            status=project.status,
            campus_brief=project.campus_brief,
            style=project.style,
            template_id=project.template_id,
            error=project.error,
            created_at=project.created_at,
            updated_at=project.updated_at,
        )
        return merged

    @staticmethod
    def _artifact_kind_from_key(key: str) -> str:
        mapping = {
            "source_video_path": "source-video",
            "subtitle_path": "subtitle",
            "script_manifest_path": "script-manifest",
            "voiceover_path": "voiceover",
            "voice_chunks_path": "voice-chunks",
            "voiceover_video_path": "voiceover-video",
            "final_video_path": "final-video",
            "plan_path": "plan",
        }
        return mapping[key]

    @staticmethod
    def artifact_key_name(artifact: str) -> str:
        return ARTIFACT_KEYS[artifact]

    @staticmethod
    def _normalize_artifact_value(value: Path | str | tuple[Path | str, str | None]) -> tuple[Path, str | None]:
        if isinstance(value, tuple):
            path_value, content_type = value
            return Path(path_value).resolve(), content_type
        return Path(value).resolve(), None
