from fastapi import APIRouter, Depends, HTTPException

from campaign.core.security import require_service_key
from campaign.providers import get_provider
from campaign.providers.llm_gate import ProviderConfigurationError, ProviderResponseError
from campaign.schemas.engagement import (
    CommentReplyRequest,
    CommentReplyResponse,
    SentimentAnalysisRequest,
    SentimentAnalysisResponse,
)
from campaign.services.engagement_ai import EngagementAIService

router = APIRouter()


@router.post(
    "/sentiment/analyze",
    response_model=SentimentAnalysisResponse,
    summary="Analyze sentiment of a lead reply or comment",
    dependencies=[Depends(require_service_key)],
)
async def analyze_sentiment(
    request: SentimentAnalysisRequest,
) -> SentimentAnalysisResponse:
    try:
        service = EngagementAIService(get_provider())
        return await service.analyze_sentiment(request)
    except ProviderConfigurationError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ProviderResponseError as error:
        status_code = 504 if "timed out" in str(error).lower() else 502
        raise HTTPException(status_code=status_code, detail=str(error)) from error


@router.post(
    "/comments/suggest-reply",
    response_model=CommentReplyResponse,
    summary="Suggest a reply to a social comment with lead-intent detection",
    dependencies=[Depends(require_service_key)],
)
async def suggest_comment_reply(
    request: CommentReplyRequest,
) -> CommentReplyResponse:
    try:
        service = EngagementAIService(get_provider())
        return await service.suggest_comment_reply(request)
    except ProviderConfigurationError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ProviderResponseError as error:
        status_code = 504 if "timed out" in str(error).lower() else 502
        raise HTTPException(status_code=status_code, detail=str(error)) from error
