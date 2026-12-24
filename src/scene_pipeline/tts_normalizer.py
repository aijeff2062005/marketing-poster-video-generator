"""General-purpose Vietnamese TTS text normalization.

Converts display-oriented formats (dates, times, ratios, dashes) into natural spoken
Vietnamese before sending text to TTS, without altering on-screen display text.
"""

from __future__ import annotations

import re


def normalize_tts_text(text: str) -> str:
    """Normalize dates, times, ratios, and punctuation for natural Vietnamese TTS."""
    out = (text or "").strip()
    if not out:
        return out

    # dd/mm/yyyy or dd-mm-yyyy -> "{d} tháng {m} năm {yyyy}"
    out = re.sub(
        r"\b(0?[1-9]|[12]\d|3[01])[/\-](0?[1-9]|1[0-2])[/\-](20\d{2}|19\d{2})\b",
        lambda m: f"{int(m.group(1))} tháng {int(m.group(2))} năm {m.group(3)}",
        out,
    )

    # dd/mm -> "{d} tháng {m}" (avoiding URLs)
    out = re.sub(
        r"(?<!/)\b(0?[1-9]|[12]\d|3[01])/(0?[1-9]|1[0-2])\b(?!/)",
        lambda m: f"{int(m.group(1))} tháng {int(m.group(2))}",
        out,
    )

    # 8h30 or 08h00 -> "8 giờ 30" / "8 giờ"
    out = re.sub(
        r"\b([01]?\d|2[0-3])h([0-5]\d)?\b",
        lambda m: (
            f"{int(m.group(1))} giờ"
            if not m.group(2) or m.group(2) == "00"
            else f"{int(m.group(1))} giờ {int(m.group(2))}"
        ),
        out,
    )

    # 1-1 or 1:1 -> "một kèm một"
    out = re.sub(r"\b1[\-:]1\b", "một kèm một", out)

    # em-dash / en-dash -> natural comma pause
    out = re.sub(r"\s*[—–]\s*", ", ", out)

    return out
