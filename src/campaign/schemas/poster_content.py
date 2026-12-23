from typing import Literal

from pydantic import BaseModel, Field

from campaign.schemas.campaign_content import CampaignContentRequest


class PosterContentRequest(CampaignContentRequest):
    """Campaign context for social or print poster copy."""

    size: Literal["1080x1080", "1080x1350", "1080x1920", "1200x628"] = "1080x1080"


class PosterContentResponse(BaseModel):
    headline: str = Field(max_length=160)
    subheadline: str = Field(max_length=240)
    bullet_points: list[str] = Field(default_factory=list, max_length=6)
    cta_label: str = Field(max_length=80)
    footer_note: str | None = Field(default=None, max_length=240)
    visual_direction: str = Field(max_length=400)
    size: Literal["1080x1080", "1080x1350", "1080x1920", "1200x628"] = "1080x1080"
    unverified_numbers: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    provider: str
    content_id: str = Field(min_length=36, max_length=36)
