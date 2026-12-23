from typing import TypeVar

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from campaign.core.security import require_service_key
from campaign.providers import get_provider
from campaign.providers.llm_gate import ProviderConfigurationError, ProviderResponseError
from campaign.schemas import (
    ArticleContentRequest,
    ArticleContentResponse,
    BrochureContentRequest,
    BrochureContentResponse,
    ContentAuditRequest,
    ContentAuditResponse,
    EmailContentRequest,
    EmailContentResponse,
    LeafletContentRequest,
    LeafletContentResponse,
    PosterContentRequest,
    PosterContentResponse,
    VideoContentRequest,
    VideoContentResponse,
)
from campaign.services.content_audit import audit_content_payload
from campaign.services.content_generation import ContentGenerationService

router = APIRouter()
ResponseModel = TypeVar("ResponseModel", bound=BaseModel)


async def _generate(
    content_type: str,
    request: BaseModel,
    response_model: type[ResponseModel],
) -> ResponseModel:
    try:
        service = ContentGenerationService(get_provider())
        return await service.generate(content_type, request, response_model)
    except ProviderConfigurationError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ProviderResponseError as error:
        status_code = 504 if "timed out" in str(error).lower() else 502
        raise HTTPException(status_code=status_code, detail=str(error)) from error


@router.post(
    "/email-content/generate",
    response_model=EmailContentResponse,
    summary="Generate an email content draft",
    tags=["Design Content & Templates"],
    dependencies=[Depends(require_service_key)],
)
async def generate_email_content(
    request: EmailContentRequest,
) -> EmailContentResponse:
    return await _generate("email", request, EmailContentResponse)


@router.post(
    "/brochure-content/generate",
    response_model=BrochureContentResponse,
    summary="Generate copy for brochure panels",
    tags=["Design Content & Templates"],
    dependencies=[Depends(require_service_key)],
)
async def generate_brochure_content(
    request: BrochureContentRequest,
) -> BrochureContentResponse:
    return await _generate("brochure", request, BrochureContentResponse)


@router.post(
    "/leaflet-content/generate",
    response_model=LeafletContentResponse,
    summary="Generate copy for leaflet front and back",
    tags=["Design Content & Templates"],
    dependencies=[Depends(require_service_key)],
)
async def generate_leaflet_content(
    request: LeafletContentRequest,
) -> LeafletContentResponse:
    return await _generate("leaflet", request, LeafletContentResponse)


@router.post(
    "/article-content/generate",
    response_model=ArticleContentResponse,
    summary="Generate multi-channel social article drafts",
    tags=["Social Content"],
    dependencies=[Depends(require_service_key)],
)
async def generate_article_content(
    request: ArticleContentRequest,
) -> ArticleContentResponse:
    return await _generate("article", request, ArticleContentResponse)


@router.post(
    "/poster-content/generate",
    response_model=PosterContentResponse,
    summary="Generate poster copy and visual direction",
    tags=["Poster"],
    dependencies=[Depends(require_service_key)],
)
async def generate_poster_content(
    request: PosterContentRequest,
) -> PosterContentResponse:
    return await _generate("poster", request, PosterContentResponse)


@router.post(
    "/video-content/generate",
    response_model=VideoContentResponse,
    summary="Generate a short-form or long-form video script",
    tags=["Video"],
    dependencies=[Depends(require_service_key)],
)
async def generate_video_content(
    request: VideoContentRequest,
) -> VideoContentResponse:
    return await _generate("video", request, VideoContentResponse)


@router.post(
    "/content/audit",
    response_model=ContentAuditResponse,
    summary="Audit campaign copy against prohibited terms and verified facts",
    tags=["Social Content"],
    dependencies=[Depends(require_service_key)],
)
async def audit_content(request: ContentAuditRequest) -> ContentAuditResponse:
    matched_terms, unverified_numbers = audit_content_payload(
        {"text": request.text},
        request.facts,
        request.prohibited_terms,
    )
    warnings: list[str] = []
    if matched_terms:
        warnings.append(
            "Nội dung có chứa từ/cụm từ bị cấm: " + ", ".join(matched_terms) + "."
        )
    if unverified_numbers:
        warnings.append(
            "Có số liệu chưa đối chiếu được với facts: "
            + ", ".join(unverified_numbers[:10])
            + "."
        )
    return ContentAuditResponse(
        passed=not matched_terms and not unverified_numbers,
        matched_prohibited_terms=matched_terms,
        unverified_numbers=unverified_numbers,
        warnings=warnings,
    )
