CHARS_PER_SECOND = 15
SPEECH_DURATION_BUFFER = 1.1
AVG_VIETNAMESE_CHARS_PER_WORD = 4.5


def estimate_seconds(text: str) -> float:
    return len(text) / CHARS_PER_SECOND * SPEECH_DURATION_BUFFER


def target_chars(duration: float) -> int:
    return max(10, int(duration / SPEECH_DURATION_BUFFER * CHARS_PER_SECOND))


def estimated_words(char_count: int) -> int:
    return max(2, round(char_count / AVG_VIETNAMESE_CHARS_PER_WORD))


def count_words(text: str) -> int:
    return len(text.split())


def scene_needs_voiceover(index: int, total: int) -> bool:
    return index == 0 or index == total - 1
