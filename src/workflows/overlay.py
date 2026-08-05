import asyncio
from pathlib import Path

from overlay_engine.plan.runner import run_agent
from overlay_engine.core.manager import EngineManager


async def run_overlay_generation(
    srt_path: str | Path,
    video_path: str | Path,
    style: str | None = None,
    preferred_template_id: str | None = None,
    campus_context: dict | None = None,
    output_dir: str | Path | None = None,
) -> dict:
    """Generate a composition plan from subtitles and compile overlays into the video."""
    srt_path = Path(srt_path).resolve()
    video_path = Path(video_path).resolve()
    output_dir = Path(output_dir).resolve() if output_dir else srt_path.parent
    output_dir.mkdir(parents=True, exist_ok=True)

    plan_path = output_dir / "composition_plan.json"
    final_video_path = output_dir / "final_video.mp4"

    agent_result = await run_agent(
        str(srt_path),
        str(plan_path),
        style,
        preferred_template_id=preferred_template_id,
        campus_context=campus_context,
    )
    manager = EngineManager()
    manager.compile_from_plan(plan_path, video_path, final_video_path)

    return {
        "plan_path": plan_path,
        "video_path": final_video_path,
        "agent_result": agent_result,
    }


def run_overlay_generation_sync(
    srt_path: str | Path,
    video_path: str | Path,
    style: str | None = None,
    preferred_template_id: str | None = None,
    campus_context: dict | None = None,
    output_dir: str | Path | None = None,
) -> dict:
    return asyncio.run(
        run_overlay_generation(
            srt_path,
            video_path,
            style,
            preferred_template_id,
            campus_context,
            output_dir,
        )
    )
