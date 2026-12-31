import asyncio

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from fastapi.responses import HTMLResponse

from campaign.core.config import settings
from campaign.core.http_client import get_http_client
from campaign.core.security import require_service_key
from campaign.providers import get_provider
from campaign.providers.llm_gate import ProviderConfigurationError, ProviderResponseError
from campaign.schemas.design import DesignGenerationRequest, DesignGenerationResponse
from campaign.services.artifact_store import ArtifactNotFoundError, ArtifactStore
from campaign.services.design_generation import DesignGenerationService

router = APIRouter()
store = ArtifactStore()


async def _generate_design(
    format: str, request: DesignGenerationRequest
) -> DesignGenerationResponse:
    try:
        service = DesignGenerationService(get_provider(), store)
        return await service.generate(
            format,
            request.content_id,
            request.design_notes,
            style_id=request.style_id,
        )
    except ArtifactNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except ProviderConfigurationError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ProviderResponseError as error:
        status_code = 504 if "timed out" in str(error).lower() else 502
        raise HTTPException(status_code=status_code, detail=str(error)) from error


@router.post(
    "/email-design/generate",
    response_model=DesignGenerationResponse,
    summary="Generate an education email design from saved content",
    dependencies=[Depends(require_service_key)],
)
async def generate_email_design(
    request: DesignGenerationRequest,
) -> DesignGenerationResponse:
    return await _generate_design("email", request)


@router.post(
    "/brochure-design/generate",
    response_model=DesignGenerationResponse,
    summary="Generate a tri-fold brochure design from saved content",
    dependencies=[Depends(require_service_key)],
)
async def generate_brochure_design(
    request: DesignGenerationRequest,
) -> DesignGenerationResponse:
    return await _generate_design("brochure", request)


@router.post(
    "/leaflet-design/generate",
    response_model=DesignGenerationResponse,
    summary="Generate an A5 two-sided leaflet design from saved content",
    dependencies=[Depends(require_service_key)],
)
async def generate_leaflet_design(
    request: DesignGenerationRequest,
) -> DesignGenerationResponse:
    return await _generate_design("leaflet", request)


@router.get(
    "/designs/{design_id}/preview",
    response_class=HTMLResponse,
    responses={200: {"content": {"text/html": {}}}},
    summary="Render a saved design preview in the browser",
)
async def preview_design(
    design_id: str,
    token: str = Query(min_length=20, max_length=100),
    thumb: bool = Query(default=False),
    embed: bool = Query(default=False),
) -> HTMLResponse:
    try:
        design = await asyncio.to_thread(store.get_design, design_id, token)
    except ArtifactNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    html = design["html"]
    if thumb:
        extra_css = (
            "<style>"
            ".preview-toolbar{display:none!important;}"
            ".preview-shell{padding:0!important;}"
            "body{overflow:hidden!important;background:#fff!important;}"
            "</style>"
        )
    elif embed:
        extra_css = "<style>.preview-toolbar{display:none!important;}</style>"
    else:
        extra_css = "<style>.preview-toolbar .hint{display:none!important;}</style>"
    if "</head>" in html and extra_css not in html:
        html = html.replace("</head>", f"{extra_css}</head>", 1)
    return HTMLResponse(
        content=html,
        headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"},
    )


@router.get(
    "/designs/{design_id}/html",
    response_class=HTMLResponse,
    responses={200: {"content": {"text/html": {}}}},
    summary="Fetch raw saved HTML for CRM integration or email gateway delivery",
    dependencies=[Depends(require_service_key)],
)
async def download_design_html(design_id: str) -> HTMLResponse:
    try:
        design = await asyncio.to_thread(store.get_design_for_pdf, design_id)
    except ArtifactNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    html = design["html"]
    hide_hint_css = "<style>.preview-toolbar .hint{display:none!important;}</style>"
    if "</head>" in html and hide_hint_css not in html:
        html = html.replace("</head>", f"{hide_hint_css}</head>", 1)
    return HTMLResponse(
        content=html,
        headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"},
    )


@router.get(
    "/designs/{design_id}/pdf",
    response_class=Response,
    responses={200: {"content": {"application/pdf": {}}}},
    summary="Render a saved brochure or leaflet design as PDF",
    dependencies=[Depends(require_service_key)],
)
async def download_design_pdf(design_id: str) -> Response:
    try:
        design = await asyncio.to_thread(store.get_design_for_pdf, design_id)
    except ArtifactNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    if design["format"] not in {"brochure", "leaflet"}:
        raise HTTPException(
            status_code=422,
            detail="PDF export is currently available for brochure and leaflet designs",
        )
    try:
        client = get_http_client()
        response = await client.post(
            f"{settings.gotenberg_base_url}/forms/chromium/convert/html",
            files={
                "files": (
                    "index.html",
                    design["html"].encode("utf-8"),
                    "text/html",
                )
            },
            data={
                "printBackground": "true",
                "preferCssPageSize": "true",
                "waitDelay": "1s",
                "emulatedMediaType": "print",
            },
            timeout=60,
        )
        response.raise_for_status()
    except httpx.TimeoutException as error:
        raise HTTPException(status_code=504, detail="PDF renderer timed out") from error
    except httpx.HTTPStatusError as error:
        raise HTTPException(
            status_code=502, detail="PDF renderer rejected the design"
        ) from error
    except httpx.RequestError as error:
        raise HTTPException(
            status_code=503,
            detail="Could not reach PDF renderer; check Gotenberg configuration",
        ) from error
    filename = f"gdu-{design['format']}-{design_id[:8]}.pdf"
    return Response(
        content=response.content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
