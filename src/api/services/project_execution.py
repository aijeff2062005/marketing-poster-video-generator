from __future__ import annotations

STAGE_DIRECTOR_PLANNING = "director_planning"
STAGE_DRAFT_SUBTITLES = "draft_subtitles"
STAGE_PLANNING_OVERLAY = "planning_overlay"
STAGE_RENDERING_AUDIO = "rendering_audio"
STAGE_RENDERING_VIDEO = "rendering_video"

TERMINAL_PROJECT_STATUSES = {"awaiting_review", "completed", "error"}
ACTIVE_RUN_STATUSES = {"queued", "running"}
ACTIVE_STEP_STATUSES = {"queued", "running"}


def build_stage_plan(session: dict, action: str) -> list[str]:
    if action == "recompile":
        stages: list[str] = []
        if _needs_audio_render(session):
            stages.append(STAGE_RENDERING_AUDIO)
        stages.append(STAGE_RENDERING_VIDEO)
        return stages

    stages: list[str] = []
    mode = session.get("mode", "full")
    execution_mode = session.get("execution_mode", "review")

    if mode == "prompt_to_video":
        if not _has_artifact(session, "storyboard_path"):
            stages.append(STAGE_DIRECTOR_PLANNING)
        if action == "initial" and execution_mode == "review":
            return stages
        if not _has_artifact(session, "voiceover_path"):
            stages.append(STAGE_RENDERING_AUDIO)
        stages.append(STAGE_RENDERING_VIDEO)
        return stages

    has_subtitle = _has_artifact(session, "subtitle_path")
    has_plan = _has_artifact(session, "plan_path")
    if mode == "full" and not has_subtitle:
        stages.append(STAGE_DRAFT_SUBTITLES)

    if not has_plan:
        stages.append(STAGE_PLANNING_OVERLAY)

    if action == "initial" and execution_mode == "review":
        return stages

    if _needs_audio_render(session):
        stages.append(STAGE_RENDERING_AUDIO)

    stages.append(STAGE_RENDERING_VIDEO)
    return stages


def status_for_stage(stage: str) -> str:
    if stage in {"awaiting_review", "completed", "error", "composition_plan_ready", "queued"}:
        return stage
    mapping = {
        STAGE_DIRECTOR_PLANNING: STAGE_DIRECTOR_PLANNING,
        STAGE_DRAFT_SUBTITLES: STAGE_DRAFT_SUBTITLES,
        STAGE_PLANNING_OVERLAY: STAGE_PLANNING_OVERLAY,
        STAGE_RENDERING_AUDIO: STAGE_RENDERING_AUDIO,
        STAGE_RENDERING_VIDEO: STAGE_RENDERING_VIDEO,
    }
    return mapping.get(stage, stage)


def _has_artifact(session: dict, key: str) -> bool:
    return bool((session.get("artifacts") or {}).get(key))


def _needs_audio_render(session: dict) -> bool:
    return session.get("mode", "full") == "full" and (
        not _has_artifact(session, "voiceover_video_path") or bool(session.get("dirty_subtitle_ids"))
    )
