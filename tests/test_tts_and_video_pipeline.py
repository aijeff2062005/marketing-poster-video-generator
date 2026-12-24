"""Unit tests for TTS normalizer, runtime cleanup, 16:9/9:16 sizing, and cache keys."""

from __future__ import annotations

import os
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from common.cleanup import cleanup_directory
from scene_pipeline.tts_normalizer import normalize_tts_text
from workflows.prompt_to_video import _scene_cache_path, _tts_cache_path


def test_normalize_tts_dates_and_times():
    assert normalize_tts_text("Ngày 17/01/2027 lúc 8h30") == "Ngày 17 tháng 1 năm 2027 lúc 8 giờ 30"
    assert normalize_tts_text("Hạn nộp 05/06 lúc 09h00") == "Hạn nộp 5 tháng 6 lúc 9 giờ"


def test_normalize_tts_currency_percent_hotline_ratio():
    assert normalize_tts_text("Học phí 28,000,000 đồng/năm") == "Học phí 28 triệu đồng một năm"
    assert normalize_tts_text("Giảm 50% học phí") == "Giảm 50 phần trăm học phí"
    assert normalize_tts_text("Tư vấn 1-1 — gọi 0961 12 10 18") == "Tư vấn một kèm một, gọi 0 9 6 1 1 2 1 0 1 8"


def test_tts_cache_key_changes_with_params():
    k1 = _tts_cache_path("Xin chào", atempo=1.0, pad_dur=0.15)
    k2 = _tts_cache_path("Xin chào", atempo=1.1, pad_dur=0.15)
    k3 = _tts_cache_path("Xin chào bạn", atempo=1.0, pad_dur=0.15)
    assert k1 != k2
    assert k1 != k3


def test_scene_cache_key_distinguishes_aspect_ratio():
    portrait = _scene_cache_path({"kind": "html", "html": "<div/>", "dur": 5.0, "w": 1080, "h": 1920, "fps": 30})
    landscape = _scene_cache_path({"kind": "html", "html": "<div/>", "dur": 5.0, "w": 1920, "h": 1080, "fps": 30})
    preview = _scene_cache_path({"kind": "html", "html": "<div/>", "dur": 5.0, "w": 720, "h": 1280, "fps": 24})
    assert portrait != landscape
    assert portrait != preview


def test_cleanup_directory_ttl_and_lru(tmp_path: Path):
    old_file = tmp_path / "old.wav"
    old_file.write_bytes(b"a" * 1024)
    old_mtime = time.time() - 10 * 3600
    os.utime(old_file, (old_mtime, old_mtime))

    fresh_file = tmp_path / "fresh.wav"
    fresh_file.write_bytes(b"b" * 1024)

    res = cleanup_directory(tmp_path, max_age_hours=2.0, max_total_mb=10.0)
    assert res["removed_ttl"] == 1
    assert not old_file.exists()
    assert fresh_file.exists()
