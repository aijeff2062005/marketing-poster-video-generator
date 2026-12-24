"""Automatic TTL and LRU disk cleanup for generated videos and render/TTS caches."""

from __future__ import annotations

import logging
import os
import shutil
import time
from pathlib import Path

from common.paths import runtime_dir

logger = logging.getLogger("edu_media.cleanup")


def _dir_size_bytes(path: Path) -> int:
    if path.is_file():
        return path.stat().st_size
    total = 0
    for item in path.rglob("*"):
        if item.is_file():
            try:
                total += item.stat().st_size
            except OSError:
                pass
    return total


def _remove_path(path: Path) -> None:
    try:
        if path.is_dir():
            shutil.rmtree(path, ignore_errors=True)
        elif path.is_file():
            path.unlink(missing_ok=True)
    except OSError:
        pass


def cleanup_directory(
    base_dir: Path,
    *,
    max_age_hours: float,
    max_total_mb: float | None = None,
    exclude_names: set[str] | None = None,
) -> dict[str, int]:
    """Delete entries older than max_age_hours, then evict oldest entries if size exceeds max_total_mb."""
    if not base_dir.is_dir():
        return {"removed_ttl": 0, "removed_lru": 0}

    now = time.time()
    cutoff = now - max(1.0, max_age_hours) * 3600.0
    excluded = exclude_names or set()
    removed_ttl = 0
    removed_lru = 0

    survivors: list[tuple[float, int, Path]] = []
    for entry in base_dir.iterdir():
        if entry.name in excluded:
            continue
        try:
            mtime = entry.stat().st_mtime
        except OSError:
            continue
        if mtime < cutoff:
            _remove_path(entry)
            removed_ttl += 1
        else:
            survivors.append((mtime, _dir_size_bytes(entry), entry))

    if max_total_mb is not None and max_total_mb > 0:
        limit_bytes = int(max_total_mb * 1024 * 1024)
        total_bytes = sum(sz for _, sz, _ in survivors)
        if total_bytes > limit_bytes:
            survivors.sort(key=lambda item: item[0])  # oldest first (LRU)
            for _, sz, entry in survivors:
                if total_bytes <= limit_bytes:
                    break
                _remove_path(entry)
                total_bytes -= sz
                removed_lru += 1

    return {"removed_ttl": removed_ttl, "removed_lru": removed_lru}


def cleanup_runtime_storage(*, active_job_id: str | None = None) -> dict[str, dict[str, int]]:
    """Run TTL + LRU cleanup across runtime/generated and runtime/.cache."""
    gen_ttl = float(os.getenv("RUNTIME_GENERATED_TTL_HOURS") or "72")
    gen_max_mb = float(os.getenv("RUNTIME_GENERATED_MAX_MB") or "4096")
    cache_ttl = float(os.getenv("RUNTIME_CACHE_TTL_HOURS") or "168")
    cache_max_mb = float(os.getenv("RUNTIME_CACHE_MAX_MB") or "2048")

    root = runtime_dir()
    exclude = {active_job_id} if active_job_id else set()
    res = {
        "generated": cleanup_directory(
            root / "generated",
            max_age_hours=gen_ttl,
            max_total_mb=gen_max_mb,
            exclude_names=exclude,
        ),
        "cache_tts": cleanup_directory(
            root / ".cache" / "tts",
            max_age_hours=cache_ttl,
            max_total_mb=cache_max_mb * 0.25,
        ),
        "cache_scenes": cleanup_directory(
            root / ".cache" / "scenes",
            max_age_hours=cache_ttl,
            max_total_mb=cache_max_mb * 0.75,
        ),
    }
    return res
