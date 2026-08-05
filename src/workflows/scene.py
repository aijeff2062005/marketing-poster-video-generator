from pathlib import Path

from scene_pipeline.pipeline import run_draft_pipeline, run_pipeline, run_voice_render_pipeline


def run_scene_generation(
    video_path: str | Path,
    metadata: str,
    output_dir: str | Path | None = None,
) -> dict:
    """Generate scene descriptions, voiceover audio, and subtitle file."""
    return run_pipeline(
        video_path=video_path,
        campus_brief=metadata,
        output_dir=output_dir,
    )


def run_scene_draft_generation(
    video_path: str | Path,
    metadata: str,
    output_dir: str | Path | None = None,
) -> dict:
    """Generate a draft script manifest and subtitles without TTS rendering."""
    return run_draft_pipeline(
        video_path=video_path,
        campus_brief=metadata,
        output_dir=output_dir,
    )


def run_scene_voice_render(
    video_path: str | Path,
    script_manifest_path: str | Path,
    output_dir: str | Path | None = None,
    changed_cue_ids: set[int] | None = None,
    existing_chunk_bundle_path: str | Path | None = None,
) -> dict:
    """Render voiceover audio and mux it into the source video from a saved script manifest."""
    return run_voice_render_pipeline(
        video_path=video_path,
        script_manifest_path=script_manifest_path,
        output_dir=output_dir,
        changed_cue_ids=changed_cue_ids,
        existing_chunk_bundle_path=existing_chunk_bundle_path,
    )
