from fastapi import APIRouter
from fastapi.responses import JSONResponse

from ..service_clients import (
    check_minio_health,
    check_postgres_health,
    check_redis_health,
)

router = APIRouter(tags=["System"])


@router.get("/v1/info")
async def service_info():
    return {"name": "edu-media-api", "version": "v1", "health_url": "/v1/health"}


@router.get("/v1/health/live")
async def live_check():
    return {"status": "ok"}


@router.get("/v1/health")
async def health_check():
    postgres_ok, _ = check_postgres_health()
    redis_ok, _ = check_redis_health()
    minio_ok, _ = check_minio_health()
    services = {
        "postgres": {"ok": postgres_ok},
        "redis": {"ok": redis_ok},
        "minio": {"ok": minio_ok},
    }
    status = "ok" if all(item["ok"] for item in services.values()) else "degraded"
    payload = {"status": status, "services": services}
    if status == "ok":
        return payload
    return JSONResponse(status_code=503, content=payload)
