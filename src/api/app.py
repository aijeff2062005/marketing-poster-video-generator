"""FastAPI backend for video production workflows."""

import asyncio
import contextlib
import logging
import secrets
import time
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.openapi.utils import get_openapi
from fastapi.responses import FileResponse, HTMLResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from campaign.core.http_client import close_http_client
from campaign.routers import (
    content as campaign_content,
    design as campaign_design,
    engagement as campaign_engagement,
)
from campaign.services.artifact_store import ArtifactStore
from common.brand_logos import BRAND_STATIC_DIR
from common.logging_utils import configure_logging, log_event
from common.paths import project_path
from .config import CORS_ORIGINS, ROOT_PATH
from .database import check_database, init_database
from .routers import (
    audiences,
    campaigns,
    content_pool,
    course_thumbnails,
    health,
    leads,
    lectures,
    master_plans,
    overlays,
    posters,
    projects,
    social,
    templates,
    uploads,
)

CAMPAIGN_STATIC_DIR = BRAND_STATIC_DIR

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
        ArtifactStore()
        await broker.startup()
        recovery_task = asyncio.create_task(_recover_runs_forever())
        try:
            yield
        finally:
            recovery_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await recovery_task
            await broker.shutdown()
            await close_http_client()

    app = FastAPI(
        title="Edu Media API Gateway",
        description=(
            "Unified gateway for educational-facility video production, poster generation, "
            "and campaign content/design (article, email, brochure, leaflet, audit, engagement)."
        ),
        version="1.0.0",
        root_path=ROOT_PATH,
        servers=[{"url": ROOT_PATH}] if ROOT_PATH else None,
        docs_url=None,
        lifespan=lifespan,
        openapi_tags=[
            {
                "name": "Social Content",
                "description": "Multi-channel social media article copywriting (Facebook, Instagram, TikTok, YouTube, Zalo, LinkedIn) and content audit.",
            },
            {
                "name": "Content Pool",
                "description": "Master Data Content Pool persisted in PostgreSQL for campaign scheduling reuse.",
            },
            {
                "name": "Master Plans",
                "description": "Top-level Master Plans with live computed aggregates (campaigns, leads, spend, allocated budget).",
            },
            {
                "name": "Campaigns",
                "description": "Campaigns (Organic Social, Paid Media, Direct Marketing, Web & Event) and nested ads, casts, and lead points.",
            },
            {
                "name": "Audiences",
                "description": "Dynamic Smart CRM audience rules and static external imported lists with reach preview.",
            },
            {
                "name": "Leads",
                "description": "Lead capture, CSV import, phone deduplication, merge, Smart CRM sync, and sentiment feedback.",
            },
            {
                "name": "Poster",
                "description": "Poster copywriting, Gemini AI generation and deterministic poster templates.",
            },
            {
                "name": "Design Content & Templates",
                "description": "Copywriting and visual HTML/PDF template generation for Email, Brochure and Leaflet.",
            },
            {
                "name": "Video",
                "description": "Video scriptwriting plus campus review video uploads, projects, overlays and artifacts.",
            },
            {
                "name": "Campaign Engagement",
                "description": "Lead sentiment analysis and comment reply suggestions.",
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
        lectures.router,
        overlays.router,
        posters.router,
        course_thumbnails.router,
    ):
        app.include_router(router, prefix="/v1")
    frontend_dist_dir = project_path("frontend-react", "dist").resolve()

    @app.get("/", include_in_schema=False)
    async def redirect_root_to_ui():
        return RedirectResponse(url="ui/", status_code=307)

    @app.get("/ui", include_in_schema=False)
    async def redirect_ui_slash():
        return RedirectResponse(url="ui/", status_code=307)

    @app.get("/ui/", include_in_schema=False)
    def serve_frontend_ui():
        dist_index = frontend_dist_dir / "index.html"
        if dist_index.is_file():
            return FileResponse(path=str(dist_index), media_type="text/html; charset=utf-8")
        raise HTTPException(status_code=404, detail="Frontend build not found")

    @app.get("/ui/{file_path:path}", include_in_schema=False)
    def serve_frontend_ui_asset(file_path: str):
        dist_index = frontend_dist_dir / "index.html"
        if not dist_index.is_file():
            raise HTTPException(status_code=404, detail="Not Found")

        target = (frontend_dist_dir / file_path).resolve()
        if not target.is_relative_to(frontend_dist_dir):
            raise HTTPException(status_code=404, detail="Not Found")
        if target.is_file():
            return FileResponse(path=str(target))
        if file_path.startswith("assets/") or Path(file_path).suffix:
            raise HTTPException(status_code=404, detail="Not Found")
        return FileResponse(path=str(dist_index), media_type="text/html; charset=utf-8")

    app.include_router(campaign_content.router, prefix="/v1")
    app.include_router(content_pool.router)
    app.include_router(master_plans.router)
    app.include_router(campaigns.router)
    app.include_router(audiences.router)
    app.include_router(leads.router)
    app.include_router(social.router)
    app.include_router(
        campaign_design.router, prefix="/v1", tags=["Design Content & Templates"]
    )
    app.include_router(
        campaign_engagement.router, prefix="/v1", tags=["Campaign Engagement"]
    )
    static_root = CAMPAIGN_STATIC_DIR.resolve()

    @app.get("/static/{file_path:path}", include_in_schema=False)
    async def serve_campaign_static(file_path: str):
        target = (static_root / file_path).resolve()
        if not target.is_relative_to(static_root) or not target.is_file():
            raise HTTPException(status_code=404, detail="Not Found")
        return FileResponse(target)

    @app.get("/docs", include_in_schema=False)
    async def swagger_docs() -> HTMLResponse:
        docs = get_swagger_ui_html(
            openapi_url=app.openapi_url,
            title=f"{app.title} - Swagger UI",
        )
        page = docs.body.decode("utf-8").replace(
            "</body>", '<script src="/static/swagger-preview.js"></script></body>'
        )
        return HTMLResponse(page)

    log_event(logger, logging.INFO, "api_started", log_path=LOG_PATH)
    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("api.app:app", host="localhost", port=8111, reload=True)
