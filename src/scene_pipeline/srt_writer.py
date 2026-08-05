from pathlib import Path
from typing import Iterable

from scene_pipeline.models import SceneSegmentScript


def format_srt_time(seconds: float) -> str:
    hours = int(seconds // 3600)
    minutes = int((seconds % 3600) // 60)
    secs = int(seconds % 60)
    milliseconds = int((seconds % 1) * 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{milliseconds:03d}"


def iter_spoken_spans(segments: Iterable[SceneSegmentScript]):
    items = list(segments)
    idx = 0
    cue_idx = 1
    while idx < len(items):
        segment = items[idx]
        text = segment.voiceover_script.strip()
        span_end_sec = segment.end_time_sec
        next_idx = idx + 1
        while next_idx < len(items) and not items[next_idx].voiceover_script.strip():
            span_end_sec = items[next_idx].end_time_sec
            next_idx += 1
        yield cue_idx, segment, text, span_end_sec, next_idx
        idx = next_idx
        cue_idx += 1


def write_script_segments_srt(segments: Iterable[SceneSegmentScript], output_path: Path) -> None:
    lines = []
    cue_idx = 1
    for _, segment, text, span_end_sec, _ in iter_spoken_spans(segments):
        if not text:
            continue
        lines.append(
            f"{cue_idx}\n"
            f"{format_srt_time(segment.start_time_sec)} --> {format_srt_time(span_end_sec)}\n"
            f"{text}\n"
        )
        cue_idx += 1
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text("\n".join(lines), encoding="utf-8")
