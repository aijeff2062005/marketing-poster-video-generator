import hashlib
import json
import logging
from pathlib import Path
from fastapi import HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse

from ..config import ALLOWED_SUBTITLE_SUFFIXES, ALLOWED_VIDEO_SUFFIXES, MAX_UPLOAD_BYTES, PUBLIC_STORAGE_NAMESPACE, SRT_UPLOAD_MAX_BYTES
from ..database import db_context
from .project_presenter import public_project_payload, sanitize_plan_payload
from .project_registry import create_project, list_projects, normalize_project_style, project_summary_payload, rename_project, require_project
from .project_service_drafts import resolve_manifest_draft, resolve_srt_draft
from .review_service import ReviewService
from .session_store import FileSessionStore
from .project_execution import build_stage_plan
from .project_runner import ProjectRunner
from ..utils.common import write_json
from ..utils.ids import generate_unique_project_id
from ..utils.project_cursor import decode_project_cursor, encode_project_cursor
from ..utils.uploads import sanitize_upload_filename, save_upload_file
from ..utils.urls import route_url
from common.logging_utils import log_event

logger = logging.getLogger("edu_media.project_service")


class ProjectService:
    def __init__(self, store: FileSessionStore, review_service: ReviewService, runner: ProjectRunner) -> None:
        self.store = store
        self.review_service = review_service
        self.runner = runner

    async def create_upload(self, request: Request, video: UploadFile, srt: UploadFile | None, campus_brief: str, style: str, template_id: str, execution_mode: str) -> dict:
        session_id = generate_unique_project_id()
        session_dir = self.store.create_upload_dir(session_id, PUBLIC_STORAGE_NAMESPACE)
        video_path = session_dir / sanitize_upload_filename(video.filename, "source.mp4", ALLOWED_VIDEO_SUFFIXES)
        srt_path = None
        try:
            video_size = await save_upload_file(video, video_path, max_bytes=MAX_UPLOAD_BYTES)
            srt_size = None
            if srt and srt.filename:
                srt_name = sanitize_upload_filename(srt.filename, "subtitles.srt", ALLOWED_SUBTITLE_SUFFIXES)
                srt_path = session_dir / srt_name
                srt_size = await save_upload_file(srt, srt_path, max_bytes=SRT_UPLOAD_MAX_BYTES)
            normalized_execution_mode = self._normalize_execution_mode(execution_mode)
            normalized_style = normalize_project_style(style)
            with db_context() as db:
                create_project(db, project_id=session_id, mode="overlay" if srt_path else "full", execution_mode=normalized_execution_mode, campus_brief=campus_brief, style=normalized_style, template_id=template_id or "", source_filename=video_path.name)
            session = {
                "session_id": session_id,
                "storage_namespace": PUBLIC_STORAGE_NAMESPACE,
                "artifacts": {},
                "artifact_files": {},
                "files": {"video_name": video_path.name, "video_size_bytes": video_size, "srt_name": srt_path.name if srt_path else None, "srt_size_bytes": srt_size},
            }
            self.store.save(session)
            artifact_updates: dict[str, Path | tuple[Path, str | None]] = {
                "source_video_path": (video_path, video.content_type),
            }
            if srt_path:
                artifact_updates["subtitle_path"] = (srt_path, srt.content_type if srt else "text/plain")
            self.store.update_artifacts(session, stage="upload", **artifact_updates)
            self.store.artifact_storage.cleanup_path(session_dir)
            session = self.store.load(session_id)
            self.store.set_state(session, status="queued")
            run = await self.runner.enqueue(session_id)
            log_event(
                logger,
                logging.INFO,
                "project_uploaded",
                session_id=session_id,
                mode=session["mode"],
                execution_mode=normalized_execution_mode,
                video=video_path.name,
                has_srt=bool(srt_path),
            )
            return {
                "status": "success",
                "session_id": session_id,
                "project_url": route_url(request, "get_project_session", session_id=session_id),
                "stream_url": route_url(request, "project_pipeline_stream", session_id=session_id),
                "mode": "overlay" if srt_path else "full",
                "execution_mode": normalized_execution_mode,
                "run_id": run.id,
            }
        except HTTPException:
            self.store.artifact_storage.cleanup_path(session_dir)
            raise
        except Exception as exc:
            self.store.artifact_storage.cleanup_path(session_dir)
            return JSONResponse(status_code=500, content={"status": "error", "message": f"Failed to save uploaded files: {str(exc)}"})

    def get_project(self, request: Request, session_id: str) -> dict:
        session, project = self._session_and_project(session_id)
        return self._project_payload(request, session, project)

    def list_projects(
        self,
        request: Request,
        *,
        limit: int,
        offset: int,
        cursor: str | None = None,
        status: str | None = None,
        mode: str | None = None,
        execution_mode: str | None = None,
    ) -> dict:
        normalized_execution_mode = self._normalize_execution_mode(execution_mode) if execution_mode else None
        cursor_values = decode_project_cursor(cursor) if cursor else (None, None)
        query_limit = limit + 1
        with db_context() as db:
            projects, total = list_projects(
                db,
                limit=query_limit,
                offset=offset,
                cursor_updated_at=cursor_values[0],
                cursor_id=cursor_values[1],
                status=status,
                mode=mode,
                execution_mode=normalized_execution_mode,
            )

        has_more = len(projects) > limit
        page = projects[:limit]
        next_cursor = (
            encode_project_cursor(page[-1].updated_at, page[-1].id)
            if has_more and page
            else None
        )
        return {
            "items": [project_summary_payload(project) for project in page],
            "next_cursor": next_cursor,
            "total": total,
            "limit": limit,
            "offset": offset,
        }

    def rename_project(
        self,
        session_id: str,
        *,
        title: str,
    ) -> dict:
        with db_context() as db:
            project = rename_project(
                db,
                project_id=session_id,
                title=title,
            )
            return project_summary_payload(project)

    def delete_project(self, session_id: str) -> dict:
        with db_context() as db:
            project = require_project(db, session_id)
            session = self.store.load(session_id)
            db.delete(project)
            db.commit()
        self.store.delete(session_id, session.get("storage_namespace"))
        log_event(logger, logging.INFO, "project_deleted", session_id=session_id)
        return {"status": "success", "session_id": session_id}

    async def save_draft(self, request: Request, session_id: str, payload: dict):
        session, project = self._session_and_project(session_id)
        if session.get("status") not in {"awaiting_review", "error"}:
            raise HTTPException(status_code=409, detail="Project is not waiting for review.")
        if not isinstance(payload, dict):
            raise HTTPException(status_code=400, detail="Draft payload must be a JSON object.")
        expected_state_revision = payload.get("expected_state_revision")
        if expected_state_revision is not None:
            try:
                expected_state_revision = int(expected_state_revision)
            except (TypeError, ValueError) as exc:
                raise HTTPException(status_code=400, detail="'expected_state_revision' must be an integer.") from exc
            if expected_state_revision != project.state_revision:
                raise HTTPException(status_code=409, detail={"code": "state_revision_conflict", "project": self._project_payload(request, session, project)})
        if (segments := payload.get("subtitle_segments")) is not None and not isinstance(segments, list):
            raise HTTPException(status_code=400, detail="'subtitle_segments' must be a list when provided.")
        if (plan_payload := payload.get("plan")) is not None and not isinstance(plan_payload, dict):
            raise HTTPException(status_code=400, detail="'plan' must be a JSON object when provided.")
        subtitle_hash = self._payload_hash(segments) if segments else None
        dirty_subtitle_ids = self._dirty_subtitle_ids(session, segments, subtitle_hash) if segments else []
        plan_payload = sanitize_plan_payload(plan_payload)
        plan_hash = self._payload_hash(plan_payload) if plan_payload is not None else None
        cache = self._draft_cache(session)
        review_dir = self.store.create_review_dir(session_id, session.get("storage_namespace"))
        warnings, errors, validation, artifact_updates = [], [], [], {}
        try:
            if segments and not (
                subtitle_hash
                and subtitle_hash == cache.get("subtitle_hash")
                and self.store.has_artifact(session, "subtitle")
            ):
                draft_result = self._apply_subtitle_changes(session, segments, review_dir)
                warnings, errors, validation = draft_result["warnings"], draft_result["errors"], draft_result["validation"]
                if errors:
                    return JSONResponse(status_code=422, content={"status": "error", "session_id": session_id, "warnings": warnings, "errors": errors, "validation": validation})
                artifact_updates.update(draft_result["artifact_updates"])
            if plan_payload is not None and not (
                plan_hash
                and plan_hash == cache.get("plan_hash")
                and self.store.has_artifact(session, "plan")
            ):
                plan_path = review_dir / "composition_plan_resolved.json"
                write_json(plan_path, plan_payload)
                artifact_updates["plan_path"] = plan_path
            if artifact_updates:
                self.store.update_artifacts(session, stage="review", **artifact_updates)
                session = self.store.load(session_id)
        finally:
            self.store.artifact_storage.cleanup_path(review_dir)
        self._update_draft_cache(
            session,
            subtitle_hash=subtitle_hash if segments and not errors else None,
            plan_hash=plan_hash if plan_payload is not None else None,
        )
        self._set_dirty_subtitle_ids(
            session,
            dirty_subtitle_ids if session.get("mode") == "full" and segments and not errors else [],
        )
        self.store.set_state(session, status="awaiting_review")
        session, project = self._session_and_project(session_id)
        log_event(logger, logging.INFO, "project_draft_saved", session_id=session_id)
        return {"status": "success", "session_id": session_id, "warnings": warnings, "validation": validation, "project": self._project_payload(request, session, project)}

    async def continue_project(self, request: Request, session_id: str) -> dict:
        return await self.create_run(request, session_id, action="continue")

    async def create_run(
        self,
        request: Request,
        session_id: str,
        *,
        action: str = "initial",
    ) -> dict:
        session, project = self._session_and_project(session_id)
        self._validate_run_request(session, action)
        if not build_stage_plan(session, action):
            return {
                "status": "noop",
                "run_id": None,
                "session_id": session_id,
                "project": self._project_payload(request, session, project),
            }
        self.store.set_state(session, status="queued")
        run = await self.runner.enqueue(session_id, action)
        session, project = self._session_and_project(session_id)
        return {
            "status": "accepted",
            "run_id": run.id,
            "session_id": session_id,
            "project": self._project_payload(request, session, project),
        }

    async def recompile(self, request: Request, session_id: str, plan_json: str, subtitle_segments_json: str | None = None):
        session, project = self._session_and_project(session_id)
        try:
            plan_dict = sanitize_plan_payload(json.loads(plan_json))
        except json.JSONDecodeError as exc:
            raise HTTPException(status_code=400, detail="Invalid composition plan JSON.") from exc

        segments = None
        if subtitle_segments_json:
            try:
                segments = json.loads(subtitle_segments_json)
                if not isinstance(segments, list):
                    raise HTTPException(status_code=400, detail="subtitle_segments must be a list.")
            except json.JSONDecodeError as exc:
                raise HTTPException(status_code=400, detail="Invalid subtitle segments JSON.") from exc

        subtitle_hash = self._payload_hash(segments) if segments else None
        dirty_subtitle_ids = self._dirty_subtitle_ids(session, segments, subtitle_hash) if segments else []
        subtitle_changed = bool(dirty_subtitle_ids)
        plan_hash = self._payload_hash(plan_dict)
        plan_changed = plan_hash != session.get("compiled_plan_hash")

        if not subtitle_changed and not plan_changed:
            return {
                "status": "noop",
                "session_id": session_id,
                "run_id": None,
                "plan": plan_dict,
                "project": self._project_payload(request, session, project),
            }

        review_dir = self.store.create_review_dir(session_id, session.get("storage_namespace"))
        artifact_updates = {}
        try:
            if subtitle_changed and segments:
                draft_result = self._apply_subtitle_changes(session, segments, review_dir)
                errors = draft_result.get("errors", [])
                if errors:
                    return JSONResponse(
                        status_code=422,
                        content={
                            "status": "error",
                            "session_id": session_id,
                            "warnings": draft_result.get("warnings", []),
                            "errors": errors,
                            "validation": draft_result.get("validation", []),
                        },
                    )
                artifact_updates.update(draft_result.get("artifact_updates", {}))

            if plan_changed:
                plan_path = review_dir / "composition_plan_edited.json"
                write_json(plan_path, plan_dict)
                artifact_updates["plan_path"] = plan_path

            if artifact_updates:
                self.store.update_artifacts(session, stage="review", **artifact_updates)
                session = self.store.load(session_id)
        finally:
            self.store.artifact_storage.cleanup_path(review_dir)

        if subtitle_changed and segments:
            self._update_draft_cache(
                session,
                subtitle_hash=subtitle_hash,
                plan_hash=plan_hash,
            )
            self._set_dirty_subtitle_ids(
                session,
                dirty_subtitle_ids if session.get("mode") == "full" else [],
            )
        else:
            self._update_draft_cache(session, plan_hash=plan_hash)

        self.store.set_state(session, status="queued")
        run = await self.runner.enqueue(session_id, "recompile")
        session, project = self._session_and_project(session_id)
        log_event(logger, logging.INFO, "project_recompile_queued", session_id=session_id, run_id=run.id)
        return {
            "status": "accepted",
            "session_id": session_id,
            "run_id": run.id,
            "plan": plan_dict,
            "project": self._project_payload(request, session, project),
        }

    def _apply_subtitle_changes(self, session: dict, subtitle_changes: list[dict], output_dir) -> dict:
        updates_by_id = self._subtitle_updates_by_id(subtitle_changes)
        if session.get("mode") == "full":
            return resolve_manifest_draft(self.store, self.review_service, session, updates_by_id, output_dir)
        return resolve_srt_draft(self.store, self.review_service, session, updates_by_id, output_dir)

    def _subtitle_updates_by_id(self, subtitle_changes: list[dict]) -> dict[int, dict]:
        updates = {}
        for item in subtitle_changes:
            if not isinstance(item, dict):
                raise HTTPException(status_code=400, detail="Each subtitle segment update must be an object.")
            try:
                cue_id = int(item.get("id"))
            except (TypeError, ValueError) as exc:
                raise HTTPException(status_code=400, detail="Each subtitle segment update must include a numeric 'id'.") from exc
            text = item.get("text")
            if not isinstance(text, str):
                raise HTTPException(status_code=400, detail=f"Subtitle segment {cue_id} must provide a string 'text'.")
            updates[cue_id] = {"id": cue_id, "text": text}
        return updates

    def _dirty_subtitle_ids(self, session: dict, subtitle_changes: list[dict], subtitle_hash: str | None) -> list[int]:
        current_by_id = self._compiled_subtitle_lookup(session)
        dirty_ids: list[int] = []
        for item in subtitle_changes:
            if not isinstance(item, dict):
                continue
            try:
                cue_id = int(item.get("id"))
            except (TypeError, ValueError):
                continue
            normalized = " ".join(str(item.get("text") or "").split()).strip()
            if normalized != current_by_id.get(cue_id, ""):
                dirty_ids.append(cue_id)
        if (
            session.get("mode") == "full"
            and subtitle_hash
            and subtitle_hash != session.get("audio_render_subtitle_hash")
            and not dirty_ids
        ):
            dirty_ids = [int(item) for item in (session.get("dirty_subtitle_ids") or [])]
        return sorted(set(dirty_ids))

    def _compiled_subtitle_lookup(self, session: dict) -> dict[int, str]:
        compiled = session.get("compiled_subtitle_snapshot")
        if isinstance(compiled, list):
            snapshot = {
                int(item["id"]): " ".join(str(item.get("text") or "").split()).strip()
                for item in compiled
                if isinstance(item, dict) and item.get("id") is not None
            }
            if snapshot:
                return snapshot
        review_payload = self.review_service.build_review_payload(session) or {}
        return {
            int(item["id"]): " ".join(str(item.get("text") or "").split()).strip()
            for item in (review_payload.get("subtitle_segments") or [])
            if isinstance(item, dict) and item.get("id") is not None
        }

    @staticmethod
    def _normalize_execution_mode(execution_mode: str | None) -> str:
        value = (execution_mode or "review").strip().lower()
        if value not in {"review", "auto"}:
            raise HTTPException(status_code=400, detail="execution_mode must be 'review' or 'auto'.")
        return value

    def _validate_run_request(self, session: dict, action: str) -> None:
        if action == "initial":
            if not self.store.has_artifact(session, "source-video"):
                raise HTTPException(status_code=409, detail="Source video artifact is missing.")
            return
        if action == "continue":
            status = session.get("status")
            if status not in {"awaiting_review", "error"}:
                raise HTTPException(status_code=409, detail="Project is not waiting for review.")
            required = ("source-video",) if status == "error" else ("source-video", "subtitle", "plan")
            if not all(self.store.has_artifact(session, artifact) for artifact in required):
                raise HTTPException(status_code=409, detail="Project artifacts are incomplete for this project.")
            return
        raise HTTPException(status_code=400, detail=f"Unsupported run action: {action}")

    @staticmethod
    def _payload_hash(payload: object) -> str:
        serialized = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        return hashlib.sha256(serialized.encode("utf-8")).hexdigest()

    @staticmethod
    def _draft_cache(session: dict) -> dict:
        cache = session.get("draft_cache")
        return cache if isinstance(cache, dict) else {}

    def _update_draft_cache(self, session: dict, **entries: str | None) -> None:
        cache = {**self._draft_cache(session), **{key: value for key, value in entries.items() if value}}
        if cache != session.get("draft_cache"):
            session["draft_cache"] = cache
            self.store.save(session)

    def _set_dirty_subtitle_ids(self, session: dict, dirty_ids: list[int]) -> None:
        next_ids = sorted({int(item) for item in dirty_ids})
        if next_ids:
            session["dirty_subtitle_ids"] = next_ids
        else:
            session.pop("dirty_subtitle_ids", None)
        self.store.save(session)

    def _session_and_project(self, session_id: str):
        with db_context() as db:
            project = require_project(db, session_id)
        return self.store.load(session_id), project

    def _project_payload(self, request: Request, session: dict, project) -> dict:
        return public_project_payload(request, self.store, self.review_service.build_review_payload(session), session, project=project)
