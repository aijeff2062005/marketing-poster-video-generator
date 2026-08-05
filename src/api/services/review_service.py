import math
from pathlib import Path

from overlay_engine.utils.srt import SubtitleParser

from ..config import WORD_WARNING_RATIO
from .session_store import FileSessionStore
from ..utils.subtitle_io import read_script_manifest


class ReviewService:
    def __init__(self, store: FileSessionStore) -> None:
        self.store = store

    def build_review_payload(self, session: dict) -> dict | None:
        subtitle_path = self.store.artifact_path(session, "subtitle")
        if not subtitle_path:
            return None
        script_manifest_path = self.store.artifact_path(session, "script-manifest")
        units = self.build_manifest_units(read_script_manifest(script_manifest_path)) if script_manifest_path else self.build_srt_units(subtitle_path)
        return {
            "status": session.get("status"),
            "subtitle_segments": [self._with_warning_limit(unit) for unit in units],
            "validation": {
                "max_word_warning_ratio": WORD_WARNING_RATIO,
                "hard_character_limit": True,
                "warning_behavior": "allow_save",
                "blocking_behavior": "block_save_and_continue",
            },
        }

    def build_manifest_units(self, manifest) -> list[dict]:
        from scene_pipeline.speech_metrics import scene_needs_voiceover

        units, cue_id, idx, segments = [], 1, 0, manifest.segments
        while idx < len(segments):
            segment = segments[idx]
            text = segment.voiceover_script.strip()
            span_end_sec = segment.end_time_sec
            next_idx = idx + 1
            while next_idx < len(segments) and not segments[next_idx].voiceover_script.strip():
                span_end_sec = segments[next_idx].end_time_sec
                next_idx += 1
            if text:
                units.append({
                    "id": cue_id,
                    "source_segment_index": idx,
                    "start_ms": int(round(segment.start_time_sec * 1000)),
                    "end_ms": int(round(span_end_sec * 1000)),
                    "text": text,
                    "target_char_count": segment.target_char_count,
                    "estimated_word_count": segment.estimated_word_count,
                    "required": scene_needs_voiceover(idx, len(segments)),
                })
                cue_id += 1
            idx = next_idx
        return units

    def build_srt_units(self, srt_path: Path) -> list[dict]:
        from scene_pipeline.speech_metrics import estimated_words, target_chars

        units = []
        for entry in SubtitleParser().parse(str(srt_path)):
            target_char_count = target_chars(max((entry.end_ms - entry.start_ms) / 1000, 0.1))
            units.append({
                "id": entry.index,
                "start_ms": entry.start_ms,
                "end_ms": entry.end_ms,
                "text": entry.text,
                "target_char_count": target_char_count,
                "estimated_word_count": estimated_words(target_char_count),
                "required": False,
            })
        return units

    def validate_segment(self, *, text: str, target_char_count: int, estimated_word_count: int, required: bool) -> tuple[list[str], list[str], dict]:
        from scene_pipeline.speech_metrics import count_words

        normalized = " ".join(text.split()).strip()
        char_count = len(normalized)
        word_count = count_words(normalized) if normalized else 0
        warning_limit = self.warning_word_limit(estimated_word_count)
        warnings, errors = [], []
        if required and not normalized:
            errors.append("Segment bắt buộc không được để trống.")
        if char_count > target_char_count:
            errors.append(f"Vượt giới hạn ký tự: {char_count}/{target_char_count}.")
        if word_count > warning_limit:
            errors.append(f"Vượt ngưỡng số từ cho phép: {word_count}/{warning_limit}.")
        elif word_count > estimated_word_count:
            warnings.append(f"Vượt nhẹ số từ khuyến nghị: {word_count}/{estimated_word_count}.")
        return warnings, errors, {
            "char_count": char_count,
            "word_count": word_count,
            "target_char_count": target_char_count,
            "estimated_word_count": estimated_word_count,
            "warning_word_count": warning_limit,
        }

    @staticmethod
    def warning_word_limit(max_words: int) -> int:
        return max(max_words, math.ceil(max_words * WORD_WARNING_RATIO))

    def _with_warning_limit(self, unit: dict) -> dict:
        return {**unit, "warning_word_count": self.warning_word_limit(unit["estimated_word_count"])}
