import asyncio
import hashlib
import json
import logging
import re
from collections.abc import AsyncIterator
from pathlib import Path

from fastapi import HTTPException, Request

from common.logging_utils import log_event
from ..database import db_context
from ..models import Project
from ..utils.sse import json_sse
from .project_presenter import public_project_payload
from .project_execution import (
    STAGE_DRAFT_SUBTITLES,
    STAGE_PLANNING_OVERLAY,
    STAGE_RENDERING_AUDIO,
    STAGE_RENDERING_VIDEO,
    TERMINAL_PROJECT_STATUSES,
    status_for_stage,
)
from .project_registry import require_project
from .review_service import ReviewService
from .session_store import FileSessionStore

logger = logging.getLogger("edu_media.project_pipeline")

PROJECT_SNAPSHOT_EVENT = "project_snapshot"
REDIS_STREAM_ID_RE = re.compile(r"^\d+-\d+$")

STAGE_LABELS = {
    "uploaded": "Đã tải video lên",
    "queued": "Đang chờ xử lý",
    STAGE_DRAFT_SUBTITLES: "Đang tạo phụ đề nháp",
    STAGE_PLANNING_OVERLAY: "Đang lập kế hoạch overlay",
    "composition_plan_ready": "Kế hoạch dựng video đã sẵn sàng",
    "awaiting_review": "Đang chờ duyệt bản nháp",
    STAGE_RENDERING_AUDIO: "Đang dựng giọng đọc",
    STAGE_RENDERING_VIDEO: "Đang xuất video",
    "completed": "Video đã hoàn tất",
    "error": "Có lỗi khi xử lý video",
}

STAGE_ORDER = {
    "uploaded": 0,
    "queued": 0,
    STAGE_DRAFT_SUBTITLES: 1,
    STAGE_PLANNING_OVERLAY: 2,
    "composition_plan_ready": 3,
    "awaiting_review": 3,
    STAGE_RENDERING_AUDIO: 4,
    STAGE_RENDERING_VIDEO: 5,
    "completed": 6,
    "error": 6,
}

ARTIFACT_BY_STAGE = {
    STAGE_DRAFT_SUBTITLES: ("subtitle", "subtitle_url"),
    STAGE_PLANNING_OVERLAY: ("plan", None),
    "composition_plan_ready": ("plan", None),
    "awaiting_review": ("plan", None),
    STAGE_RENDERING_AUDIO: ("voiceover-video", "voiceover_video_url"),
    STAGE_RENDERING_VIDEO: ("final-video", "final_video_url"),
    "completed": ("final-video", "final_video_url"),
}


class ProjectPipelineService:
    def __init__(self, store: FileSessionStore, review_service: ReviewService, event_service) -> None:
        self.store = store
        self.review_service = review_service
        self.event_service = event_service

    async def run_stage(self, project_id: str, run_id: str, stage: str) -> None:
        from overlay_engine.plan.runner import run_agent
        from workflows.scene import run_scene_draft_generation, run_scene_voice_render

        session = self.store.load(project_id)
        output_dir = self.store.create_stage_dir(project_id, session["storage_namespace"], run_id, stage)
        try:
            inputs_dir = output_dir / "inputs"
            source = self._require_artifact(session, "source-video", target_dir=inputs_dir)
            run = self._require_run(session, run_id)
            if stage == STAGE_DRAFT_SUBTITLES:
                if self.store.has_artifact(session, "subtitle") and self.store.has_artifact(session, "script-manifest"):
                    return
                self._set_status(session, stage)
                result = await asyncio.to_thread(
                    run_scene_draft_generation,
                    source,
                    session.get("campus_brief") or "",
                    output_dir,
                )
                self.store.update_artifacts(
                    session,
                    run_id=run_id,
                    stage=stage,
                    subtitle_path=result["subtitle_path"],
                    script_manifest_path=result["script_manifest_path"],
                )
                session = self.store.load(project_id)
                self.store.touch_project(session, kind="artifact_ready", stage=stage, run_id=run_id)
                return

            if stage == STAGE_PLANNING_OVERLAY:
                if self.store.has_artifact(session, "plan"):
                    self._set_status(session, "composition_plan_ready")
                    if run.action == "initial" and session.get("execution_mode", "review") == "review":
                        self._set_status(session, "awaiting_review")
                    return
                subtitle = self._require_artifact(session, "subtitle", target_dir=inputs_dir)
                self._set_status(session, stage)
                plan_path = output_dir / "composition_plan.json"
                await run_agent(
                    str(subtitle),
                    str(plan_path),
                    session.get("style") or "modern",
                    preferred_template_id=session.get("template_id") or None,
                )
                self.store.update_artifacts(session, run_id=run_id, stage=stage, plan_path=plan_path)
                session = self.store.load(project_id)
                self.store.touch_project(session, kind="artifact_ready", stage=stage, run_id=run_id)
                self._set_status(session, "composition_plan_ready")
                if run.action == "initial" and session.get("execution_mode", "review") == "review":
                    self._set_status(session, "awaiting_review")
                return

            if stage == STAGE_RENDERING_AUDIO:
                dirty_cue_ids = {int(item) for item in (session.get("dirty_subtitle_ids") or [])}
                if self.store.has_artifact(session, "voiceover-video") and not dirty_cue_ids:
                    return
                manifest = self.store.artifact_path(session, "script-manifest", target_dir=inputs_dir)
                if not manifest:
                    raise RuntimeError("Script manifest is not available.")
                existing_chunk_bundle = (
                    self.store.artifact_path(session, "voice-chunks", target_dir=inputs_dir)
                    if dirty_cue_ids and self.store.has_artifact(session, "voice-chunks")
                    else None
                )
                self._set_status(session, stage)
                voice = await asyncio.to_thread(
                    run_scene_voice_render,
                    source,
                    manifest,
                    output_dir,
                    dirty_cue_ids if existing_chunk_bundle else None,
                    existing_chunk_bundle,
                )
                self.store.update_artifacts(
                    session,
                    run_id=run_id,
                    stage=stage,
                    voiceover_path=voice["voiceover_path"],
                    voice_chunks_path=voice["voice_chunks_path"],
                    subtitle_path=voice["subtitle_path"],
                    voiceover_video_path=voice["video_path"],
                )
                session = self.store.load(project_id)
                session["audio_render_subtitle_hash"] = self._subtitle_hash(session)
                if dirty_cue_ids:
                    session.pop("dirty_subtitle_ids", None)
                self.store.save(session)
                self.store.touch_project(session, kind="artifact_ready", stage=stage, run_id=run_id)
                return

            if stage == STAGE_RENDERING_VIDEO:
                plan = self._require_artifact(session, "plan", target_dir=inputs_dir)
                compile_source = self.store.artifact_path(session, "voiceover-video", target_dir=inputs_dir) or source
                output_name = "final_video_edited.mp4" if run.action == "recompile" else "final_video.mp4"
                await self._compile(session, run_id, plan, compile_source, output_dir / output_name)
                return

            raise RuntimeError(f"Unsupported stage: {stage}")
        except Exception as exc:
            session = self.store.load(project_id)
            self._set_status(session, "error", str(exc))
            log_event(logger, logging.ERROR, "project_pipeline_failed", project_id=project_id, error=exc)
            raise
        finally:
            session = self.store.load(project_id)
            if session.get("status") == "completed":
                self.store.artifact_storage.clear_tmp_project(session["storage_namespace"], project_id)
            else:
                self.store.artifact_storage.cleanup_path(output_dir)

    async def stream(
        self,
        request: Request,
        project_id: str,
    ) -> AsyncIterator[str]:
        with db_context() as db:
            require_project(db, project_id)

        async def events() -> AsyncIterator[str]:
            last_event_id = (
                request.headers.get("last-event-id", "").strip()
                or request.query_params.get("last_event_id", "").strip()
            )
            if last_event_id and not REDIS_STREAM_ID_RE.fullmatch(last_event_id):
                last_event_id = ""
            heartbeat = 0
            yield self._snapshot_sse(request, project_id)
            with db_context() as db:
                project = require_project(db, project_id)
                if project.status in TERMINAL_PROJECT_STATUSES:
                    return
            while not await request.is_disconnected():
                events = await asyncio.to_thread(
                    self.event_service.read_after,
                    project_id,
                    last_event_id,
                )
                if events:
                    for event in events:
                        last_event_id = event.event_id
                        yield self._snapshot_sse(
                            request,
                            project_id,
                            event_id=event.event_id,
                            event_kind=event.kind,
                            run_id=event.run_id,
                            stage=event.stage,
                        )
                    with db_context() as db:
                        project = require_project(db, project_id)
                    if project.status in TERMINAL_PROJECT_STATUSES:
                        return
                await asyncio.sleep(1)
                heartbeat += 1
                if heartbeat >= 15:
                    heartbeat = 0
                    yield ": heartbeat\n\n"

        return events()

    async def _compile(self, session: dict, run_id: str, plan: Path, source: Path, output: Path) -> None:
        from overlay_engine.core.manager import EngineManager

        self._set_status(session, STAGE_RENDERING_VIDEO)
        await asyncio.to_thread(EngineManager().compile_from_plan, plan, source, output)
        self.store.update_artifacts(
            session,
            run_id=run_id,
            stage=STAGE_RENDERING_VIDEO,
            final_video_path=output,
        )
        session = self.store.load(session["session_id"])
        session["compiled_plan_hash"] = self._plan_hash(plan)
        session["compiled_subtitle_snapshot"] = self._subtitle_snapshot(session)
        self._set_status(session, "completed")

    def _set_status(self, session: dict, status: str, error: str | None = None) -> None:
        self.store.set_state(session, status=status_for_stage(status), error=error)

    def _require_artifact(self, session: dict, artifact: str, *, target_dir: Path | None = None) -> Path:
        path = self.store.artifact_path(session, artifact, target_dir=target_dir)
        if path is None:
            raise HTTPException(status_code=409, detail=f"Missing artifact: {artifact}")
        return path

    @staticmethod
    def _require_run(session: dict, run_id: str):
        for key in ("active_run", "last_run"):
            run = session.get(key)
            if isinstance(run, dict) and run.get("run_id") == run_id:
                return type("RunState", (), {"id": run_id, "action": run.get("action", "initial")})()
        raise HTTPException(status_code=404, detail="Project run not found.")

    def _subtitle_hash(self, session: dict) -> str | None:
        review_payload = self.review_service.build_review_payload(session) or {}
        segments = review_payload.get("subtitle_segments")
        if not isinstance(segments, list):
            return None
        serialized = json.dumps(
            [{"id": item.get("id"), "text": item.get("text")} for item in segments if isinstance(item, dict)],
            ensure_ascii=False,
            sort_keys=True,
            separators=(",", ":"),
        )
        return hashlib.sha256(serialized.encode("utf-8")).hexdigest()

    @staticmethod
    def _plan_hash(plan: Path) -> str:
        with plan.open(encoding="utf-8") as handle:
            payload = json.load(handle)
        serialized = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        return hashlib.sha256(serialized.encode("utf-8")).hexdigest()

    def _subtitle_snapshot(self, session: dict) -> list[dict]:
        review_payload = self.review_service.build_review_payload(session) or {}
        segments = review_payload.get("subtitle_segments")
        if not isinstance(segments, list):
            return []
        return [
            {"id": int(item["id"]), "text": str(item.get("text") or "")}
            for item in segments
            if isinstance(item, dict) and item.get("id") is not None
        ]

    def _snapshot_sse(
        self,
        request: Request,
        project_id: str,
        *,
        event_id: str | None = None,
        event_kind: str = PROJECT_SNAPSHOT_EVENT,
        run_id: str | None = None,
        stage: str | None = None,
    ) -> str:
        session = self.store.load(project_id)
        with db_context() as db:
            project = db.get(Project, project_id)
            if project is None:
                raise HTTPException(status_code=404, detail="Project session not found.")
        payload = public_project_payload(
            request,
            self.store,
            self.review_service.build_review_payload(session),
            session,
            project=project,
        )
        is_initial_snapshot = event_id is None and event_kind == PROJECT_SNAPSHOT_EVENT
        event_type = PROJECT_SNAPSHOT_EVENT if is_initial_snapshot else self._public_event_type(event_kind, project)
        stage_code = stage or project.status or payload.get("status")
        message = {
            "type": event_type,
            "event_kind": event_kind,
            "project_id": project_id,
            "state_revision": project.state_revision,
            "run_id": run_id,
            "stage_code": stage_code,
            "stage": self._stage_payload(stage_code),
            "project": payload,
        }
        if event_type == "artifact_ready":
            message["artifact"] = self._artifact_payload(payload, stage_code)
        elif event_type == "completed":
            message["artifact"] = self._artifact_payload(payload, "completed")
        elif event_type == "error":
            message["error"] = {"message": project.error or "Project processing failed."}
        return json_sse(message, event_id=event_id)

    @staticmethod
    def _public_event_type(event_kind: str, project: Project) -> str:
        if project.status == "error":
            return "error"
        if project.status == "completed":
            return "completed"
        if project.status == "awaiting_review":
            return "draft_ready"
        if event_kind == "artifact_ready":
            return "artifact_ready"
        return "stage_changed"

    @staticmethod
    def _stage_payload(stage_code: str | None) -> dict[str, int | str] | None:
        if not stage_code:
            return None
        return {
            "code": stage_code,
            "label": STAGE_LABELS.get(stage_code, stage_code.replace("_", " ")),
            "order": STAGE_ORDER.get(stage_code, 0),
            "total": STAGE_ORDER["completed"],
        }

    @staticmethod
    def _artifact_payload(project_payload: dict, stage_code: str | None) -> dict[str, str | None] | None:
        artifact = ARTIFACT_BY_STAGE.get(stage_code or "")
        if artifact is None:
            return None
        kind, url_field = artifact
        artifact_payload = {"kind": kind, "url": None}
        if url_field:
            artifacts = project_payload.get("artifacts") or {}
            if isinstance(artifacts, dict):
                artifact_payload["url"] = artifacts.get(url_field)
        return artifact_payload
