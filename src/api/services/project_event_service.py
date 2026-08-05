from __future__ import annotations
from dataclasses import dataclass

from ..models import Project
from ..service_clients import get_redis_client
from ..utils.common import utc_now_iso


@dataclass(frozen=True)
class ProjectEvent:
    event_id: str
    kind: str
    project_id: str
    state_revision: int | None
    run_id: str | None
    stage: str | None
    created_at: str | None


class ProjectEventService:
    def __init__(self) -> None:
        self.redis = get_redis_client()
        self.maxlen = 1000

    def publish(
        self,
        *,
        project_id: str,
        kind: str,
        state_revision: int | None = None,
        run_id: str | None = None,
        stage: str | None = None,
    ) -> str:
        fields = {
            "kind": kind,
            "project_id": project_id,
            "state_revision": "" if state_revision is None else str(state_revision),
            "run_id": run_id or "",
            "stage": stage or "",
            "created_at": utc_now_iso(),
        }
        event_id = self.redis.xadd(
            self.stream_key(project_id),
            fields,
            maxlen=self.maxlen,
            approximate=True,
        )
        return event_id.decode("utf-8") if isinstance(event_id, bytes) else str(event_id)

    def publish_project(
        self,
        project: Project,
        *,
        kind: str,
        run_id: str | None = None,
        stage: str | None = None,
    ) -> str:
        return self.publish(
            project_id=project.id,
            kind=kind,
            state_revision=project.state_revision,
            run_id=run_id,
            stage=stage,
        )

    def read_after(self, project_id: str, last_event_id: str, *, count: int = 50) -> list[ProjectEvent]:
        rows = self.redis.xrange(
            self.stream_key(project_id),
            min=f"({last_event_id}" if last_event_id else "-",
            max="+",
            count=count,
        )
        events: list[ProjectEvent] = []
        for event_id, values in rows:
            def decode(value):
                return value.decode("utf-8") if isinstance(value, bytes) else value

            decoded = {decode(key): decode(value) for key, value in values.items()}
            revision_raw = decoded.get("state_revision") or ""
            events.append(
                ProjectEvent(
                    event_id=decode(event_id),
                    kind=str(decoded.get("kind") or "project_snapshot"),
                    project_id=str(decoded.get("project_id") or project_id),
                    state_revision=int(revision_raw) if revision_raw.isdigit() else None,
                    run_id=decoded.get("run_id") or None,
                    stage=decoded.get("stage") or None,
                    created_at=decoded.get("created_at") or None,
                )
            )
        return events

    def delete_stream(self, project_id: str) -> None:
        self.redis.delete(self.stream_key(project_id))

    @staticmethod
    def stream_key(project_id: str) -> str:
        return f"vs:events:{project_id}"
