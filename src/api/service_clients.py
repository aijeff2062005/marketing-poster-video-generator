from functools import lru_cache
from urllib.parse import urlparse

from minio import Minio
from redis import Redis
from sqlalchemy import text

from .config import (
    MINIO_ACCESS_KEY,
    MINIO_BUCKET_NAME,
    MINIO_ENDPOINT,
    MINIO_REGION,
    MINIO_SECRET_KEY,
    REDIS_URL,
)
from .database import engine


def _normalize_minio_endpoint(endpoint: str) -> tuple[str, bool]:
    parsed = urlparse(endpoint if "://" in endpoint else f"http://{endpoint}")
    if not parsed.netloc:
        raise RuntimeError("MINIO_ENDPOINT must be a host, host:port, or full http(s) URL.")
    return parsed.netloc, parsed.scheme == "https"


@lru_cache(maxsize=1)
def get_redis_client() -> Redis:
    return Redis.from_url(REDIS_URL, socket_connect_timeout=5, socket_timeout=5)


@lru_cache(maxsize=1)
def get_minio_client() -> Minio:
    endpoint, secure = _normalize_minio_endpoint(MINIO_ENDPOINT)
    return Minio(
        endpoint,
        access_key=MINIO_ACCESS_KEY,
        secret_key=MINIO_SECRET_KEY,
        region=MINIO_REGION,
        secure=secure,
    )


def check_postgres_health() -> tuple[bool, str]:
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return True, "ok"
    except Exception as exc:
        return False, str(exc)


def check_redis_health() -> tuple[bool, str]:
    try:
        get_redis_client().ping()
        return True, "ok"
    except Exception as exc:
        return False, str(exc)


def check_minio_health() -> tuple[bool, str]:
    try:
        get_minio_client().bucket_exists(MINIO_BUCKET_NAME)
        return True, "ok"
    except Exception as exc:
        return False, str(exc)
