from dataclasses import dataclass


CHARS_PER_SECOND = 15
SPEECH_DURATION_BUFFER = 1.1


@dataclass
class SegmentValidationResult:
    issues: list[str]

    @property
    def needs_rewrite(self) -> bool:
        return bool(self.issues)


def _count_words(text: str) -> int:
    return len(text.split())


def _estimate_seconds(text: str) -> float:
    return len(text) / CHARS_PER_SECOND * SPEECH_DURATION_BUFFER


def _scene_needs_voiceover(index: int, total: int) -> bool:
    return index == 0 or index == total - 1


def _opening_token(text: str) -> str:
    words = text.strip().split()
    if not words:
        return ""
    return words[0].strip('",.!?;:').lower()


def validate_segment(
    *,
    text: str,
    duration_sec: float,
    target_chars: int,
    target_words: int,
    scene_index: int,
    total_scenes: int,
    previous_text: str = "",
    metadata_text: str | None = None,
) -> SegmentValidationResult:
    issues: list[str] = []
    normalized = text.strip()

    if _scene_needs_voiceover(scene_index, total_scenes) and not normalized:
        issues.append("Scene bắt buộc không được để trống.")
        return SegmentValidationResult(issues=issues)

    if not normalized:
        return SegmentValidationResult(issues=issues)

    char_count = len(normalized)
    word_count = _count_words(normalized)
    estimated_seconds = _estimate_seconds(normalized)

    if estimated_seconds > duration_sec:
        issues.append(
            f"Vượt thời lượng scene: {estimated_seconds:.2f}s/{duration_sec:.2f}s."
        )
    if char_count > target_chars:
        issues.append(f"Vượt giới hạn ký tự: {char_count}/{target_chars}.")
    if word_count > target_words:
        issues.append(f"Vượt giới hạn số từ: {word_count}/{target_words}.")

    previous_token = _opening_token(previous_text)
    current_token = _opening_token(normalized)
    if previous_token and current_token and previous_token == current_token:
        issues.append(f"Lặp từ mở đầu với câu trước: '{current_token}'.")

    if metadata_text is not None and not metadata_text.strip():
        banned_keywords = ("học phí", "kiểm định", "đạt chuẩn", "sức chứa", "xếp hạng")
        lowered = normalized.lower()
        for keyword in banned_keywords:
            if keyword in lowered:
                issues.append(
                    f"Nhắc '{keyword}' khi campus brief đang trống; cần nói theo quan sát thay vì khẳng định thông tin cơ sở."
                )
                break

    return SegmentValidationResult(issues=issues)
