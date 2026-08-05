import json
from overlay_engine.utils.srt import SubtitleParser

class SubtitleAggregator:
    """Formats parsed subtitle data into clean, seconds-based JSON representations optimized for LLM contexts."""

    def __init__(self):
        self.parser = SubtitleParser()

    def get_segments(self, srt_path: str, gap_threshold_ms: int = 1500) -> list[dict]:
        """Parses the SRT file and returns a list of dictionaries with decimal timestamps in seconds."""
        entries = self.parser.parse(srt_path)
        merged = self.parser.merge_segments(entries, gap_threshold_ms=gap_threshold_ms)
        return [
            {
                "index": entry.index,
                "start_ms": entry.start_ms,
                "end_ms": entry.end_ms,
                "start_sec": round(entry.start_ms / 1000.0, 3),
                "end_sec": round(entry.end_ms / 1000.0, 3),
                "text": entry.text
            }
            for entry in merged
        ]

    def get_subtitle_items(self, srt_path: str) -> list[dict]:
        entries = self.parser.parse(srt_path)
        return [
            {
                "id": entry.index,
                "start_ms": entry.start_ms,
                "end_ms": entry.end_ms,
                "start_sec": round(entry.start_ms / 1000.0, 3),
                "end_sec": round(entry.end_ms / 1000.0, 3),
                "text": entry.text,
            }
            for entry in entries
        ]

    def get_utterance_units(
        self,
        srt_path: str,
        gap_threshold_ms: int = 1200,
        max_duration_ms: int = 6500,
        max_chars: int = 170,
    ) -> list[dict]:
        entries = self.parser.parse(srt_path)
        if not entries:
            return []

        units = []
        current = [entries[0]]

        for entry in entries[1:]:
            previous = current[-1]
            text = " ".join(item.text for item in current)
            gap_ms = entry.start_ms - previous.end_ms
            duration_ms = entry.end_ms - current[0].start_ms
            next_chars = len(text) + 1 + len(entry.text)
            sentence_ended = previous.text.rstrip().endswith((".", "?", "!"))

            should_break = (
                sentence_ended
                or gap_ms > gap_threshold_ms
                or duration_ms > max_duration_ms
                or next_chars > max_chars
            )

            if should_break:
                units.append(self._build_unit(len(units) + 1, current))
                current = [entry]
            else:
                current.append(entry)

        units.append(self._build_unit(len(units) + 1, current))
        return units

    def generate_prompt_payload(self, srt_path: str, gap_threshold_ms: int = 1500) -> str:
        """Parses the SRT file and formats the output as a pretty-printed JSON string payload for LLM prompts."""
        segments = self.get_segments(srt_path, gap_threshold_ms=gap_threshold_ms)
        return json.dumps(segments, ensure_ascii=False, indent=2)

    @staticmethod
    def _build_unit(number: int, entries) -> dict:
        start_ms = entries[0].start_ms
        end_ms = entries[-1].end_ms
        return {
            "unit_id": f"u{number}",
            "start_ms": start_ms,
            "end_ms": end_ms,
            "start_sec": round(start_ms / 1000.0, 3),
            "end_sec": round(end_ms / 1000.0, 3),
            "subtitle_ids": [entry.index for entry in entries],
            "text": " ".join(entry.text for entry in entries),
        }
