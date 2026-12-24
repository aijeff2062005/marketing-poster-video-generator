"""Shared official brand logo helpers (synchronized with campaign static logos)."""

from __future__ import annotations

import base64
from functools import lru_cache
from pathlib import Path

from common.paths import project_path

_LOCAL_STATIC_DIR = Path(__file__).resolve().parents[1] / "campaign" / "static"
BRAND_STATIC_DIR = (
    _LOCAL_STATIC_DIR
    if (_LOCAL_STATIC_DIR / "logos").is_dir()
    else project_path("src", "campaign", "static")
)
BRAND_LOGO_DIR = BRAND_STATIC_DIR / "logos"
BRAND_LOGO_FILES = {
    "blue-horizontal": "logo-blue-horizontal.png",
    "gold-horizontal": "logo-gold-horizontal.png",
    "blue-compact": "logo-blue-compact.png",
    "gold-compact": "logo-gold-compact.png",
}


def brand_logo_path(variant: str = "blue-horizontal") -> Path | None:
    """Return the filesystem path for a brand logo variant, or None if missing."""
    filename = BRAND_LOGO_FILES.get(variant)
    if filename is None:
        return None
    path = BRAND_LOGO_DIR / filename
    return path if path.is_file() else None


@lru_cache(maxsize=8)
def brand_logo_bytes(variant: str = "blue-horizontal") -> bytes | None:
    """Read raw PNG bytes for a brand logo variant."""
    path = brand_logo_path(variant)
    if path is None:
        return None
    return path.read_bytes()


@lru_cache(maxsize=8)
def brand_logo_data_uri(variant: str = "blue-horizontal") -> str:
    """Return a base64 PNG data URI for embedding the official logo in HTML/SVG."""
    raw = brand_logo_bytes(variant)
    if not raw:
        return ""
    encoded = base64.b64encode(raw).decode("ascii")
    return f"data:image/png;base64,{encoded}"
