from pydantic import ValidationError

from campaign.providers.base import ContentProvider
from campaign.providers.llm_gate import ProviderResponseError
from campaign.schemas.engagement import (
    CommentReplyRequest,
    CommentReplyResponse,
    SentimentAnalysisRequest,
    SentimentAnalysisResponse,
)
from campaign.services.content_audit import audit_content_payload
from campaign.services.prompt_loader import load_engagement_prompt


class EngagementAIService:
    def __init__(self, provider: ContentProvider) -> None:
        self.provider = provider

    async def analyze_sentiment(
        self, request: SentimentAnalysisRequest
    ) -> SentimentAnalysisResponse:
        prompt = load_engagement_prompt("sentiment")
        result = await self.provider.generate_json("sentiment", prompt, request)
        result["provider"] = self.provider.name
        try:
            return SentimentAnalysisResponse.model_validate(result)
        except (ValidationError, TypeError, ValueError) as error:
            raise ProviderResponseError(
                "Sentiment analysis response did not match its schema"
            ) from error

    async def suggest_comment_reply(
        self, request: CommentReplyRequest
    ) -> CommentReplyResponse:
        prompt = load_engagement_prompt("comment_reply")
        result = await self.provider.generate_json("comment_reply", prompt, request)
        result["provider"] = self.provider.name
        try:
            validated = CommentReplyResponse.model_validate(result)
        except (ValidationError, TypeError, ValueError) as error:
            raise ProviderResponseError(
                "Comment reply suggestion response did not match its schema"
            ) from error

        matched_terms, unverified_numbers = audit_content_payload(
            {
                "suggested_reply": validated.suggested_reply,
                "alternate_reply": validated.alternate_reply or "",
            },
            request.facts,
            request.prohibited_terms,
        )
        if matched_terms:
            validated.warnings.append(
                "Câu trả lời gợi ý có chứa từ/cụm từ bị cấm: "
                + ", ".join(matched_terms)
                + "."
            )
        validated.unverified_numbers = unverified_numbers
        if unverified_numbers:
            validated.warnings.append(
                "Có số liệu chưa đối chiếu được với facts: "
                + ", ".join(unverified_numbers[:10])
                + "."
            )
        return validated
