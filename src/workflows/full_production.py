import asyncio
from pathlib import Path

from workflows.overlay import run_overlay_generation
from workflows.scene import run_scene_draft_generation, run_scene_voice_render


async def run_full_production(
    video_path: str | Path,
    metadata: str,
    style: str | None = None,
    preferred_template_id: str | None = None,
    campus_context: dict | None = None,
    output_dir: str | Path | None = None,
) -> dict:
    """Run draft generation first, then render voiceover, then compile overlays."""
    video_path = Path(video_path).resolve()
    output_dir = Path(output_dir).resolve() if output_dir else video_path.parent / "outputs"
    output_dir.mkdir(parents=True, exist_ok=True)

    draft_result = run_scene_draft_generation(video_path, metadata, output_dir)
    scene_result = run_scene_voice_render(video_path, draft_result["script_manifest_path"], output_dir)
    overlay_result = await run_overlay_generation(
        srt_path=scene_result["subtitle_path"],
        video_path=scene_result["video_path"],
        style=style,
        preferred_template_id=preferred_template_id,
        campus_context=campus_context,
        output_dir=output_dir,
    )

    return {
        "voiceover_path": scene_result["voiceover_path"],
        "subtitle_path": scene_result["subtitle_path"],
        "voiceover_video_path": scene_result["video_path"],
        "script_manifest_path": draft_result["script_manifest_path"],
        "plan_path": overlay_result["plan_path"],
        "video_path": overlay_result["video_path"],
    }


def run_full_production_sync(
    video_path: str | Path,
    metadata: str,
    style: str | None = None,
    preferred_template_id: str | None = None,
    campus_context: dict | None = None,
    output_dir: str | Path | None = None,
) -> dict:
    return asyncio.run(
        run_full_production(
            video_path,
            metadata,
            style,
            preferred_template_id,
            campus_context,
            output_dir,
        )
    )
