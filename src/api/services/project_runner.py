import logging
from dataclasses import dataclass

from common.logging_utils import log_event
from ..database import db_context
from .project_registry import update_project_state
from ..services.project_execution import ACTIVE_RUN_STATUSES, ACTIVE_STEP_STATUSES, build_stage_plan
from ..utils.common import iso_is_expired, utc_after_seconds_iso, utc_now_iso
from ..utils.ids import generate_id

logger = logging.getLogger("edu_media.project_runner")
DEFAULT_LEASE_SECONDS = 1800


@dataclass
class ProjectRunState:
    id: str
    project_id: str
    action: str
    status: str
    attempt: int


class ProjectRunner:
    def __init__(self, store, event_service=None) -> None:
        self.store = store
        self.event_service = event_service

    async def enqueue(self, project_id: str, action: str = "initial") -> ProjectRunState:
        run = self._create_run(project_id, action)
        if run.status != "completed":
            await self.enqueue_pending_step(run.id)
        return run

    def _create_run(self, project_id: str, action: str) -> ProjectRunState:
        session = self.store.load(project_id)
        active_run = session.get("active_run")
        if isinstance(active_run, dict) and active_run.get("status") in ACTIVE_RUN_STATUSES:
            return self._run_state(active_run, project_id)
        now = utc_now_iso()
        stages = build_stage_plan(session, action)
        run = {
            "run_id": generate_id(12),
            "action": action,
            "status": "completed" if not stages else "queued",
            "attempt": int(session.get("run_attempt", 0) or 0) + 1,
            "lease_owner": None,
            "lease_expires_at": None,
            "started_at": None,
            "finished_at": now if not stages else None,
            "error": None,
            "created_at": now,
            "updated_at": now,
            "stages": [
                {
                    "stage": stage,
                    "step_order": order,
                    "status": "queued",
                    "attempt": 0,
                    "lease_owner": None,
                    "lease_expires_at": None,
                    "started_at": None,
                    "finished_at": None,
                    "error": None,
                    "updated_at": now,
                }
                for order, stage in enumerate(stages, start=1)
            ],
        }
        session["run_attempt"] = run["attempt"]
        self._persist_run(session, run, active=bool(stages))
        return self._run_state(run, project_id)

    def _load_session_by_run_id(self, run_id: str) -> dict:
        return self.store.load_by_run_id(run_id)

    def _persist_run(self, session: dict, run: dict, *, active: bool = True) -> None:
        session["last_run"] = run
        session["active_run"] = run if active else None
        self.store.save(session)

    @staticmethod
    def _find_stage(run: dict, stage: str) -> dict | None:
        return next((row for row in run.get("stages", []) if row.get("stage") == stage), None)

    @staticmethod
    def _run_state(run: dict, project_id: str) -> ProjectRunState:
        return ProjectRunState(
            id=str(run["run_id"]),
            project_id=project_id,
            action=str(run.get("action") or "initial"),
            status=str(run.get("status") or "queued"),
            attempt=int(run.get("attempt") or 1),
        )

    @staticmethod
    def _step_is_owned(step: dict) -> bool:
        return step.get("status") == "running" and not iso_is_expired(step.get("lease_expires_at"))

    def claim_step(self, run_id: str, stage: str, worker_id: str, lease_seconds: int = DEFAULT_LEASE_SECONDS) -> bool:
        session = self._load_session_by_run_id(run_id)
        run = session.get("active_run") or {}
        step = self._find_stage(run, stage)
        if step is None:
            raise ValueError(f"Job step not found: {run_id}/{stage}")
        if step["status"] == "completed" or (step["status"] == "running" and self._step_is_owned(step)):
            return False
        now = utc_now_iso()
        lease_expires_at = utc_after_seconds_iso(lease_seconds)
        run.update(status="running", lease_owner=worker_id, lease_expires_at=lease_expires_at, started_at=run.get("started_at") or now, finished_at=None, error=None, updated_at=now)
        step.update(status="running", attempt=int(step.get("attempt") or 0) + 1, lease_owner=worker_id, lease_expires_at=lease_expires_at, started_at=step.get("started_at") or now, finished_at=None, error=None, updated_at=now)
        self._persist_run(session, run)
        return True

    def renew_step_lease(self, run_id: str, stage: str, worker_id: str, lease_seconds: int = DEFAULT_LEASE_SECONDS) -> bool:
        session = self._load_session_by_run_id(run_id)
        run = session.get("active_run") or {}
        step = self._find_stage(run, stage)
        if step is None or step.get("status") != "running" or step.get("lease_owner") != worker_id:
            return False
        lease_expires_at = utc_after_seconds_iso(lease_seconds)
        now = utc_now_iso()
        run["lease_expires_at"] = lease_expires_at
        run["updated_at"] = now
        step["lease_expires_at"] = lease_expires_at
        step["updated_at"] = now
        self._persist_run(session, run)
        return True

    def finish_step(self, run_id: str, stage: str, *, error: str | None = None, worker_id: str | None = None) -> bool:
        session = self._load_session_by_run_id(run_id)
        run = session.get("active_run") or {}
        step = self._find_stage(run, stage)
        if step is None or (worker_id is not None and step.get("lease_owner") != worker_id):
            return False
        now = utc_now_iso()
        step.update(status="failed" if error else "completed", error=error, finished_at=now, updated_at=now, lease_owner=None, lease_expires_at=None)
        run.update(updated_at=now, lease_owner=None, lease_expires_at=None)
        self._persist_run(session, run)
        return True

    def finish_run(self, run_id: str, status: str, error: str | None = None) -> None:
        session = self._load_session_by_run_id(run_id)
        run = session.get("active_run") or {}
        now = utc_now_iso()
        run.update(status=status, error=error, finished_at=now, updated_at=now, lease_owner=None, lease_expires_at=None)
        self._persist_run(session, run, active=False)
        log_event(logger, logging.INFO, "project_run_finished", run_id=run_id, status=status)

    async def enqueue_pending_step(self, run_id: str) -> None:
        row = self.next_pending_step(run_id)
        if row is None:
            return
        try:
            from jobs.tasks import run_project_step

            await run_project_step.kiq(row["project_id"], run_id, row["stage"])
        except Exception as exc:
            self.fail_run(row["project_id"], run_id, f"Could not enqueue task: {exc}", "Task queue is unavailable.")
            raise

    def fail_run(self, project_id: str, run_id: str, run_error: str, project_error: str) -> None:
        session = self.store.load(project_id)
        run = session.get("active_run")
        if isinstance(run, dict) and run.get("run_id") == run_id:
            now = utc_now_iso()
            run.update(status="failed", error=run_error, finished_at=now, updated_at=now, lease_owner=None, lease_expires_at=None)
            self._persist_run(session, run, active=False)
        with db_context() as db:
            project = update_project_state(db, project_id, status="error", error=project_error, commit=False)
            db.commit()
        if self.event_service is not None and project is not None:
            self.event_service.publish_project(project, kind="project_snapshot")
        log_event(logger, logging.INFO, "project_run_finished", run_id=run_id, status="failed")

    def next_pending_step(self, run_id: str) -> dict | None:
        session = self._load_session_by_run_id(run_id)
        run = session.get("active_run") or {}
        for step in sorted(run.get("stages", []), key=lambda row: row.get("step_order", 0)):
            if step.get("status") not in ACTIVE_STEP_STATUSES:
                continue
            if step.get("status") == "running" and self._step_is_owned(step):
                return None
            return {"project_id": session["session_id"], "stage": str(step["stage"])}
        return None

    async def recover_incomplete_runs(self) -> None:
        self.store.reconcile_runtime_projection()
        run_ids = self.store.active_run_ids()
        for run_id in run_ids:
            pending = self.next_pending_step(run_id)
            if pending is None:
                try:
                    session = self._load_session_by_run_id(run_id)
                except ValueError:
                    continue
                run = session.get("active_run") or {}
                if any(step.get("status") == "running" and self._step_is_owned(step) for step in run.get("stages", [])):
                    continue
                self.finish_run(run_id, "completed")
                continue
            await self.enqueue_pending_step(run_id)
