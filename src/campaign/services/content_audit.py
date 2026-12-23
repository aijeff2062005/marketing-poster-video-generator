import re
import unicodedata
from typing import Any

NUMBER_TOKEN_RE = re.compile(r"(?<![\w])\d+(?:[.,/:]\d+)*\s?%?", re.UNICODE)
DEFAULT_EXCLUDED_KEYS = {"warnings", "provider", "content_id", "design_id", "unverified_numbers"}


def _norm_text(value: str) -> str:
    return unicodedata.normalize("NFC", value).casefold()


def _norm_num(value: str) -> str:
    return re.sub(r"\s+", "", value)


def extract_text_values(
    data: Any,
    *,
    exclude_keys: set[str] | None = None,
) -> list[str]:
    """Recursively collect string values only (never dict keys)."""
    excluded = DEFAULT_EXCLUDED_KEYS if exclude_keys is None else exclude_keys
    texts: list[str] = []

    def _walk(node: Any) -> None:
        if isinstance(node, str):
            if node.strip():
                texts.append(node)
        elif isinstance(node, dict):
            for key, value in node.items():
                if key in excluded:
                    continue
                _walk(value)
        elif isinstance(node, (list, tuple, set)):
            for item in node:
                _walk(item)

    _walk(data)
    return texts


def find_prohibited_terms(texts: list[str], prohibited_terms: list[str]) -> list[str]:
    """Return prohibited terms matched with Unicode word boundaries."""
    cleaned_terms = []
    seen_terms: set[str] = set()
    for raw_term in prohibited_terms:
        term = raw_term.strip()
        norm = _norm_text(term)
        if not term or norm in seen_terms:
            continue
        seen_terms.add(norm)
        cleaned_terms.append((term, norm))

    if not cleaned_terms or not texts:
        return []

    combined = "\n".join(_norm_text(text) for text in texts)
    matched: list[str] = []
    for display_term, norm_term in cleaned_terms:
        pattern = re.compile(rf"(?<!\w){re.escape(norm_term)}(?!\w)", re.UNICODE)
        if pattern.search(combined):
            matched.append(display_term)
    return matched


def find_unverified_numbers(texts: list[str], facts: dict[str, str]) -> list[str]:
    """Extract numeric tokens (len >= 2) not grounded in provided fact values."""
    if not texts:
        return []

    fact_numbers: set[str] = set()
    for value in facts.values():
        for match in NUMBER_TOKEN_RE.findall(str(value)):
            normalized = _norm_num(match)
            if len(normalized) >= 2:
                fact_numbers.add(normalized)

    unverified: list[str] = []
    seen: set[str] = set()
    for text in texts:
        for match in NUMBER_TOKEN_RE.findall(text):
            normalized = _norm_num(match)
            if len(normalized) < 2 or normalized in seen:
                continue
            if normalized not in fact_numbers:
                seen.add(normalized)
                unverified.append(normalized)
    return unverified


def audit_content_payload(
    payload: dict[str, Any],
    facts: dict[str, str],
    prohibited_terms: list[str],
    *,
    exclude_keys: set[str] | None = None,
) -> tuple[list[str], list[str]]:
    """Return (matched_prohibited_terms, unverified_numbers)."""
    texts = extract_text_values(payload, exclude_keys=exclude_keys)
    matched = find_prohibited_terms(texts, prohibited_terms)
    unverified = find_unverified_numbers(texts, facts)
    return matched, unverified
