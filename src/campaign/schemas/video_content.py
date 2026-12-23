from typing import Literal

from pydantic import BaseModel, Field

from campaign.schemas.campaign_content import CampaignContentRequest


class VideoContentRequest(CampaignContentRequest):
    """Campaign context for short-form or long-form video script generation."""

    duration_seconds: int = Field(default=30, ge=10, le=180)
    aspect_ratio: Literal["9:16", "16:9", "1:1"] = "9:16"


class VideoScene(BaseModel):
    order: int = Field(ge=1, le=20)
    duration_seconds: int = Field(ge=2, le=60)
    visual: str = Field(max_length=400)
    voiceover: str = Field(max_length=600)
    on_screen_text: str | None = Field(default=None, max_length=160)


class VideoContentResponse(BaseModel):
    title: str = Field(max_length=180)
    hook: str = Field(max_length=260)
    aspect_ratio: Literal["9:16", "16:9", "1:1"] = "9:16"
    total_duration_seconds: int = Field(ge=10, le=180)
    scenes: list[VideoScene] = Field(min_length=1, max_length=20)
    cta: str = Field(max_length=180)
    caption: str = Field(max_length=2200)
    hashtags: list[str] = Field(default_factory=list, max_length=15)
    unverified_numbers: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    provider: str
    content_id: str = Field(min_length=36, max_length=36)
