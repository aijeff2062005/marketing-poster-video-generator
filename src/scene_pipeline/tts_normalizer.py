"""General-purpose Vietnamese TTS text normalization.

Converts display-oriented formats (dates, times, currency, percentages, hotlines,
ratios, dashes) into natural spoken Vietnamese before sending text to TTS, without
altering on-screen display text.
"""

from __future__ import annotations

import re


def _format_vnd_amount(raw_num: str) -> str:
    digits = re.sub(r"[.,\s]", "", raw_num)
    if not digits.isdigit():
        return raw_num
    val = int(digits)
    if val >= 1_000_000_000 and val % 1_000_000_000 == 0:
        return f"{val // 1_000_000_000} tỷ"
    if val >= 1_000_000:
        millions = val // 1_000_000
        rem_thousands = (val % 1_000_000) // 1_000
        if rem_thousands == 0:
            return f"{millions} triệu"
        if rem_thousands % 100 == 0:
            return f"{millions} phẩy {rem_thousands // 100} triệu"
        return f"{millions} triệu {rem_thousands} nghìn"
    if val >= 1_000 and val % 1_000 == 0:
        return f"{val // 1_000} nghìn"
    return raw_num


def normalize_tts_text(text: str) -> str:
    """Normalize dates, times, currency, percentages, hotlines, ratios, and punctuation for Vietnamese TTS."""
    out = (text or "").strip()
    if not out:
        return out

    # Currency: e.g. "28,000,000 đồng/năm" -> "28 triệu đồng một năm", "15.500.000đ" -> "15 phẩy 5 triệu đồng"
    out = re.sub(
        r"\b(\d{1,3}(?:[.,]\d{3})+)\s*(đồng|VNĐ|VND|đ)(?:\s*/\s*(năm|tháng|học kỳ|kỳ|tín chỉ))?\b",
        lambda m: (
            f"{_format_vnd_amount(m.group(1))} đồng"
            + (f" một {m.group(3)}" if m.group(3) else "")
        ),
        out,
        flags=re.IGNORECASE,
    )

    # Percentages: "50%" -> "50 phần trăm"
    out = re.sub(r"\b(\d+(?:[.,]\d+)?)\s*%", lambda m: f"{m.group(1).replace('.', ' phẩy ')} phần trăm", out)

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

    # Vietnamese hotline / phone numbers (e.g. 0961 12 10 18 or 1900 1234) -> spaced digits for clear reading
    out = re.sub(
        r"\b(0\d{2,3}[\s.\-]?\d{2,3}[\s.\-]?\d{2,3}[\s.\-]?\d{2,3}|1[89]00[\s.\-]?\d{4})\b",
        lambda m: " ".join(re.sub(r"[\s.\-]", "", m.group(1))),
        out,
    )

    # Common Vietnamese academic abbreviations (display text stays abbreviated)
    for abbr, spoken in (
        ("CNTT", "Công nghệ thông tin"),
        ("QTKD", "Quản trị kinh doanh"),
        ("THPT", "Trung học phổ thông"),
    ):
        out = re.sub(rf"\b{abbr}\b", spoken, out, flags=re.IGNORECASE)
    out = re.sub(r"\bĐH(?=\s+[A-ZÀ-Ỹ])", "Đại học", out)

    # 1-1 or 1:1 -> "một kèm một"
    out = re.sub(r"\b1[\-:]1\b", "một kèm một", out)

    # em-dash / en-dash -> natural comma pause
    out = re.sub(r"\s*[—–]\s*", ", ", out)

    return out
