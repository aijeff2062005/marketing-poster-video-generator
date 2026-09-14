from pathlib import Path
import re

from common.env import get_env, get_env_optional, get_env_path
from common.paths import project_path
from common.paths import runtime_dir
from dotenv import load_dotenv

load_dotenv(project_path(".env"))


def _env_path_or(name: str, fallback: str) -> Path:
    value = get_env_optional(name)
    return get_env_path(name) if value else get_env_path(fallback)


TEMP_DIR = runtime_dir() / "temp_overlays"
API_RUNTIME_DIR = runtime_dir() / "api"
LOCAL_WORKSPACE_ROOT = _env_path_or("LOCAL_WORKSPACE_ROOT", "ARTIFACT_STORAGE_ROOT")
ARTIFACT_STORAGE_ROOT = LOCAL_WORKSPACE_ROOT
LOCAL_SCRATCH_ROOT = get_env_path("LOCAL_SCRATCH_ROOT") if get_env_optional("LOCAL_SCRATCH_ROOT") else LOCAL_WORKSPACE_ROOT / "scratch"

for directory in (API_RUNTIME_DIR, ARTIFACT_STORAGE_ROOT, LOCAL_SCRATCH_ROOT):
    directory.mkdir(parents=True, exist_ok=True)

DATABASE_URL = get_env("DATABASE_URL")
REDIS_URL = get_env("REDIS_URL")
MINIO_ENDPOINT = get_env("MINIO_ENDPOINT")
MINIO_BUCKET_NAME = get_env("MINIO_BUCKET_NAME")
MINIO_ACCESS_KEY = get_env("MINIO_ACCESS_KEY")
MINIO_SECRET_KEY = get_env("MINIO_SECRET_KEY")
MINIO_REGION = get_env("MINIO_REGION")
CURSOR_SIGNING_SECRET = get_env("CURSOR_SIGNING_SECRET")
PUBLIC_STORAGE_NAMESPACE = "public"
PUBLIC_APP_URL = (get_env_optional("PUBLIC_APP_URL") or "").rstrip("/")

MAX_UPLOAD_BYTES = 1_024 * 1_024 * 1_024
SRT_UPLOAD_MAX_BYTES = 20 * 1_024 * 1_024
UPLOAD_CHUNK_SIZE = 1024 * 1024
ALLOWED_VIDEO_SUFFIXES = {".mp4", ".mov", ".m4v", ".webm"}
ALLOWED_SUBTITLE_SUFFIXES = {".srt"}
SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._-]+")
SESSION_ID_RE = re.compile(r"^[A-Za-z0-9_-]{6,64}$")
WORD_WARNING_RATIO = 1.2
CORS_ORIGINS = [
    origin.strip()
    for origin in (get_env_optional("CORS_ORIGINS") or "").split(",")
    if origin.strip()
]
_raw_root_path = get_env_optional("ROOT_PATH")
ROOT_PATH = _raw_root_path.rstrip("/") if _raw_root_path is not None else "/mkt-media-generator"

