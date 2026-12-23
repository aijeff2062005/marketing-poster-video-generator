"""FastAPI backend for video production workflows."""

import asyncio
import contextlib
import logging
import secrets
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.utils import get_openapi
from fastapi.responses import FileResponse

from common.logging_utils import configure_logging, log_event
from common.paths import project_path
from .config import CORS_ORIGINS, ROOT_PATH
from .database import check_database, init_database
from .routers import course_thumbnails, health, overlays, posters, projects, templates, uploads

LOG_PATH = configure_logging()
logger = logging.getLogger("edu_media.api")
RECOVERY_INTERVAL_SECONDS = 300


def _request_duration_ms(started_at: float) -> float:
    return round((time.perf_counter() - started_at) * 1000, 1)


async def _recover_runs_forever() -> None:
    from .dependencies import get_project_runner

    while True:
        await asyncio.sleep(RECOVERY_INTERVAL_SECONDS)
        try:
            await get_project_runner().recover_incomplete_runs()
        except Exception as exc:
            log_event(logger, logging.WARNING, "api_recover_runs_failed", error=exc)


def create_app() -> FastAPI:
    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        from jobs.broker import broker

        check_database()
        init_database()
        await broker.startup()
        recovery_task = asyncio.create_task(_recover_runs_forever())
        try:
            yield
        finally:
            recovery_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await recovery_task
            await broker.shutdown()

    app = FastAPI(
        title="Edu Media API Gateway",
        description=(
            "Public gateway for educational-facility video production and poster generation. "
            "No authentication is required."
        ),
        version="1.0.0",
        root_path=ROOT_PATH,
        servers=[{"url": ROOT_PATH}] if ROOT_PATH else None,
        lifespan=lifespan,
        openapi_tags=[
            {
                "name": "Video",
                "description": "Campus review video uploads, projects, overlays and artifacts.",
            },
            {
                "name": "Poster",
                "description": "Gemini AI generation and deterministic poster templates.",
            },
            {
                "name": "Course Thumbnail",
                "description": "Asynchronous generation of course thumbnail images.",
            },
            {
                "name": "System",
                "description": "Gateway information, liveness and dependency health.",
            },
        ],
    )

    def openapi_schema():
        if app.openapi_schema is not None:
            return app.openapi_schema
        schema = get_openapi(
            title=app.title,
            version=app.version,
            description=app.description,
            routes=app.routes,
            tags=app.openapi_tags,
            servers=app.servers,
        )

        def normalize_binary_fields(value):
            if isinstance(value, dict):
                if value.get("contentMediaType") == "application/octet-stream":
                    value.pop("contentMediaType", None)
                    value["format"] = "binary"
                for child in value.values():
                    normalize_binary_fields(child)
            elif isinstance(value, list):
                for child in value:
                    normalize_binary_fields(child)

        normalize_binary_fields(schema)
        app.openapi_schema = schema
        return schema

    app.openapi = openapi_schema
    if CORS_ORIGINS:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=CORS_ORIGINS,
            allow_credentials=False,
            allow_methods=["*"],
            allow_headers=["*"],
        )

    @app.middleware("http")
    async def request_logging_middleware(request, call_next):
        request_id = secrets.token_hex(4)
        request.state.request_id = request_id
        started_at = time.perf_counter()
        try:
            response = await call_next(request)
        except Exception:
            log_event(
                logger,
                logging.ERROR,
                "http_request_failed",
                request_id=request_id,
                method=request.method,
                path=request.url.path,
                duration_ms=_request_duration_ms(started_at),
            )
            raise
        duration_ms = _request_duration_ms(started_at)
        response.headers["X-Request-ID"] = request_id
        log_event(
            logger,
            logging.INFO,
            "http_request",
            request_id=request_id,
            method=request.method,
            path=request.url.path,
            status_code=response.status_code,
            duration_ms=duration_ms,
        )
        return response

    # Artifact endpoints are public because this gateway intentionally has no
    # identity or authentication layer.
    app.include_router(health.router)
    for router in (
        templates.router,
        uploads.router,
        projects.router,
        overlays.router,
        posters.router,
        course_thumbnails.router,
    ):
        app.include_router(router, prefix="/v1")

    @app.get("/ui", include_in_schema=False)
    @app.get("/ui/", include_in_schema=False)
    def serve_frontend_ui():
        ui_path = project_path("frontend", "index.html")
        return FileResponse(path=str(ui_path), media_type="text/html; charset=utf-8")

    log_event(logger, logging.INFO, "api_started", log_path=LOG_PATH)
    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("api.app:app", host="localhost", port=8111, reload=True)
