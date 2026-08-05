import os
from pathlib import Path

from common.env import get_env_bool, get_env_int, get_env_optional
from common.paths import overlay_assets_dir, runtime_dir


def _default_render_workers() -> int:
    return max(1, min(4, (os.cpu_count() or 2) // 2 or 1))


def _env_int_or(name: str, default: int) -> int:
    return get_env_int(name) if get_env_optional(name) else default

class EngineConfig:
    """Manages system paths and defaults for rendering and compilation."""
    
    BASE_DIR = Path(__file__).resolve().parent
    ASSETS_REPO = overlay_assets_dir()
    TEMP_DIR = runtime_dir() / "temp_overlays"
    
    # Render settings
    DEFAULT_FORMAT = "webm"
    NO_BROWSER_GPU = True
    MAX_RENDER_WORKERS = max(1, _env_int_or("MAX_RENDER_WORKERS", _default_render_workers()))
    MAX_RENDER_SIZE = max(240, _env_int_or("MAX_RENDER_SIZE", 720))
    MAX_RENDER_FPS = max(1, _env_int_or("MAX_RENDER_FPS", 30))
    RENDER_TIMEOUT_SEC = _env_int_or("RENDER_TIMEOUT_SEC", 300)
    KEEP_FAILED_RENDER_WORKSPACE = get_env_bool("KEEP_FAILED_RENDER_WORKSPACE") if get_env_optional("KEEP_FAILED_RENDER_WORKSPACE") is not None else False
    LOW_MEMORY_MODE = get_env_bool("PRODUCER_LOW_MEMORY_MODE") if get_env_optional("PRODUCER_LOW_MEMORY_MODE") is not None else False
    
    # Decoder settings
    OVERLAY_DECODER = "libvpx-vp9"
    VIDEO_ENCODER = "libx264"
    AUDIO_ENCODER = "aac"
    MIX_OVERLAY_AUDIO = True
    OVERLAY_AUDIO_VOLUME = 0.35
    
    @classmethod
    def get_assets_path(cls, relative_path: str) -> Path:
        """Resolves a path relative to the assets repository."""
        return cls.ASSETS_REPO / relative_path
