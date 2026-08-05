import re
from dataclasses import dataclass
from pathlib import Path

@dataclass
class SubtitleEntry:
    index: int
    start_ms: int
    end_ms: int
    text: str

    def to_dict(self) -> dict:
        """Serializes the subtitle entry to a standard dictionary."""
        return {
            "index": self.index,
            "start_ms": self.start_ms,
            "end_ms": self.end_ms,
            "text": self.text
        }

class SubtitleParser:
    """Parses SRT files and aggregates consecutive subtitle segments."""
    
    @staticmethod
    def _timecode_to_ms(timecode: str) -> int:
        """Convert SRT timecode (HH:MM:SS,mmm or HH:MM:SS.mmm) to milliseconds."""
        match = re.match(r"^(\d+):(\d{2}):(\d{2})[,.](\d+)$", timecode.strip())
        if not match:
            raise ValueError(f"Invalid timecode format: {timecode}. Expected HH:MM:SS,mmm")
        h, m, s, ms_str = match.groups()
        # Pad or truncate milliseconds to exactly 3 digits
        ms_str = (ms_str + "000")[:3]
        return int(h) * 3_600_000 + int(m) * 60_000 + int(s) * 1_000 + int(ms_str)

    def parse(self, file_path: str) -> list[SubtitleEntry]:
        """Parse an SRT file and return a list of SubtitleEntry objects."""
        path = Path(file_path)
        if not path.exists():
            raise FileNotFoundError(f"SRT file not found: {file_path}")

        content = path.read_text(encoding="utf-8-sig")
        content = content.replace("\r\n", "\n").replace("\r", "\n")

        entries: list[SubtitleEntry] = []
        
        # Split blocks by blank lines
        blocks = [b.strip() for b in content.split("\n\n") if b.strip()]

        for block in blocks:
            lines = block.splitlines()
            if len(lines) < 3:
                continue

            try:
                index = int(lines[0].strip())
                time_line = lines[1].strip()
                if "-->" not in time_line:
                    continue
                parts = time_line.split("-->")
                if len(parts) != 2:
                    continue
                    
                start_ms = self._timecode_to_ms(parts[0])
                end_ms = self._timecode_to_ms(parts[1])
                text = " ".join(line.strip() for line in lines[2:])
                entries.append(SubtitleEntry(index=index, start_ms=start_ms, end_ms=end_ms, text=text))
            except (ValueError, IndexError):
                continue

        return entries

    def merge_segments(
        self,
        entries: list[SubtitleEntry],
        gap_threshold_ms: int = 800,
        max_duration_ms: int = 5000
    ) -> list[SubtitleEntry]:
        """Merge consecutive subtitle entries close to each other into coherent sentences."""
        if not entries:
            return []

        merged: list[SubtitleEntry] = []
        current = SubtitleEntry(
            index=entries[0].index,
            start_ms=entries[0].start_ms,
            end_ms=entries[0].end_ms,
            text=entries[0].text,
        )

        for entry in entries[1:]:
            gap = entry.start_ms - current.end_ms
            total_duration = entry.end_ms - current.start_ms
            
            if gap <= gap_threshold_ms and total_duration <= max_duration_ms:
                current.end_ms = entry.end_ms
                current.text = current.text + " " + entry.text
            else:
                merged.append(current)
                current = SubtitleEntry(
                    index=entry.index,
                    start_ms=entry.start_ms,
                    end_ms=entry.end_ms,
                    text=entry.text,
                )

        merged.append(current)
        return merged
