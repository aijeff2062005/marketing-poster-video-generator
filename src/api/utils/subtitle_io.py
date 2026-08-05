import json
from pathlib import Path

from overlay_engine.utils.srt import SubtitleEntry
from scene_pipeline.models import VideoScriptManifest

from .common import write_json


def read_script_manifest(path: Path) -> VideoScriptManifest:
    with path.open(encoding="utf-8") as handle:
        return VideoScriptManifest.model_validate(json.load(handle))


def write_script_manifest(path: Path, manifest: VideoScriptManifest) -> None:
    write_json(path, manifest.model_dump(mode="json"))


def format_srt_timestamp(ms: int) -> str:
    hours = ms // 3_600_000
    minutes = (ms % 3_600_000) // 60_000
    seconds = (ms % 60_000) // 1_000
    milliseconds = ms % 1_000
    return f"{hours:02d}:{minutes:02d}:{seconds:02d},{milliseconds:03d}"


def write_subtitle_entries(path: Path, entries: list[SubtitleEntry]) -> None:
    lines = []
    for idx, entry in enumerate(entries, start=1):
        lines.append(
            f"{idx}\n{format_srt_timestamp(entry.start_ms)} --> {format_srt_timestamp(entry.end_ms)}\n{entry.text}\n"
        )
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines), encoding="utf-8")
