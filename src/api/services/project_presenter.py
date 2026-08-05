import copy
import json

from fastapi import Request

from .session_store import FileSessionStore


def sanitize_plan_payload(plan: dict | None) -> dict | None:
    if not isinstance(plan, dict):
        return plan
    normalized = copy.deepcopy(plan)
    scenes = normalized.get("scenes")
    if isinstance(scenes, list):
        for scene in scenes:
            if isinstance(scene, dict):
                scene.pop("status", None)
    return normalized


def session_artifact_url(request: Request, store: FileSessionStore, session: dict, artifact: str) -> str | None:
    if not store.has_artifact(session, artifact):
        return None
    return f"/v1/projects/{session['session_id']}/files/{artifact}"


def public_project_payload(request: Request, store: FileSessionStore, review_payload: dict | None, session: dict, plan: dict | None = None, project=None) -> dict:
    mode = project.mode if project is not None else session.get("mode", "full")
    execution_mode = project.execution_mode if project is not None else session.get("execution_mode", "review")
    campus_brief = project.campus_brief if project is not None else session.get("campus_brief", "")
    style = project.style if project is not None else session.get("style")
    template_id = project.template_id if project is not None else session.get("template_id")
    status = project.status if project is not None else session.get("status", "uploaded")
    error = project.error if project is not None else session.get("error")
    created_at = project.created_at if project is not None else session.get("created_at")
    updated_at = project.updated_at if project is not None else session.get("updated_at")
    payload = {
        "status": status,
        "session_id": session["session_id"],
        "project_id": session["session_id"],
        "mode": mode,
        "execution_mode": execution_mode,
        "campus_brief": campus_brief,
        "style": style,
        "template_id": template_id,
        "error": error,
        "created_at": created_at,
        "updated_at": updated_at,
        "artifacts": {
            "source_video_url": session_artifact_url(request, store, session, "source-video"),
            "subtitle_url": session_artifact_url(request, store, session, "subtitle"),
            "script_manifest_url": session_artifact_url(request, store, session, "script-manifest"),
            "voiceover_url": session_artifact_url(request, store, session, "voiceover"),
            "voiceover_video_url": session_artifact_url(request, store, session, "voiceover-video"),
            "plan_url": session_artifact_url(request, store, session, "plan"),
            "final_video_url": session_artifact_url(request, store, session, "final-video"),
        },
    }
    if project is not None:
        payload.update(
            {
                "title": project.title,
                "state_revision": project.state_revision,
                "status": project.status,
                "error": project.error,
                "created_at": project.created_at,
                "updated_at": project.updated_at,
            }
        )
    if review_payload is not None:
        payload["review"] = review_payload
    if plan is not None:
        payload["plan"] = sanitize_plan_payload(plan)
        return payload
    plan_path = store.artifact_path(session, "plan")
    if plan_path:
        with plan_path.open(encoding="utf-8") as handle:
            payload["plan"] = sanitize_plan_payload(json.load(handle))
    return payload
