from pathlib import Path

from fastapi import HTTPException
from overlay_engine.utils.srt import SubtitleParser
from scene_pipeline.srt_writer import write_script_segments_srt

from .review_service import ReviewService
from .session_store import FileSessionStore
from ..utils.subtitle_io import read_script_manifest, write_script_manifest, write_subtitle_entries


def resolve_manifest_draft(store: FileSessionStore, review: ReviewService, session: dict, updates_by_id: dict[int, dict], output_dir: Path) -> dict:
    script_manifest_path = store.artifact_path(session, "script-manifest")
    if not script_manifest_path:
        raise HTTPException(status_code=409, detail="Script manifest is not available for this project.")
    manifest = read_script_manifest(script_manifest_path)
    subtitle_units = review.build_manifest_units(manifest)
    _ensure_known_ids(updates_by_id, {unit["id"] for unit in subtitle_units})
    warnings, errors, validation = [], [], []
    for unit in subtitle_units:
        update = updates_by_id.get(unit["id"])
        if not update:
            continue
        normalized = " ".join(update["text"].split()).strip()
        item = _validation_item(review, unit["id"], normalized, unit["target_char_count"], unit["estimated_word_count"], unit["required"])
        validation.append(item)
        if item["warnings"]:
            warnings.append(item)
        if item["errors"]:
            errors.append(item)
            continue
        manifest.segments[unit["source_segment_index"]].voiceover_script = normalized
    artifact_updates = {}
    if not errors:
        manifest_path = output_dir / "script_manifest_resolved.json"
        subtitle_path = output_dir / "subtitles_resolved.srt"
        write_script_manifest(manifest_path, manifest)
        write_script_segments_srt(manifest.segments, subtitle_path)
        artifact_updates = {"script_manifest_path": manifest_path, "subtitle_path": subtitle_path}
    return {"warnings": warnings, "errors": errors, "validation": validation, "artifact_updates": artifact_updates}


def resolve_srt_draft(store: FileSessionStore, review: ReviewService, session: dict, updates_by_id: dict[int, dict], output_dir: Path) -> dict:
    subtitle_path = store.artifact_path(session, "subtitle")
    if not subtitle_path:
        raise HTTPException(status_code=409, detail="Subtitle artifact is not available for this project.")
    entries = SubtitleParser().parse(str(subtitle_path))
    units = {item["id"]: item for item in review.build_srt_units(subtitle_path)}
    _ensure_known_ids(updates_by_id, set(units.keys()))
    warnings, errors, validation = [], [], []
    for entry in entries:
        update, unit = updates_by_id.get(entry.index), units.get(entry.index)
        if not update or not unit:
            continue
        normalized = " ".join(update["text"].split()).strip()
        item = _validation_item(review, entry.index, normalized, unit["target_char_count"], unit["estimated_word_count"], False)
        validation.append(item)
        if item["warnings"]:
            warnings.append(item)
        if item["errors"]:
            errors.append(item)
            continue
        entry.text = normalized
    artifact_updates = {}
    if not errors:
        resolved_subtitle_path = output_dir / "subtitles_resolved.srt"
        write_subtitle_entries(resolved_subtitle_path, entries)
        artifact_updates = {"subtitle_path": resolved_subtitle_path}
    return {"warnings": warnings, "errors": errors, "validation": validation, "artifact_updates": artifact_updates}


def _ensure_known_ids(updates_by_id: dict[int, dict], known_ids: set[int]) -> None:
    unknown_ids = sorted(set(updates_by_id.keys()) - known_ids)
    if unknown_ids:
        raise HTTPException(status_code=400, detail=f"Unknown subtitle segment ids: {unknown_ids}.")


def _validation_item(review: ReviewService, cue_id: int, text: str, target_char_count: int, estimated_word_count: int, required: bool) -> dict:
    warnings, errors, stats = review.validate_segment(
        text=text,
        target_char_count=target_char_count,
        estimated_word_count=estimated_word_count,
        required=required,
    )
    return {"id": cue_id, "warnings": warnings, "errors": errors, "stats": stats}
