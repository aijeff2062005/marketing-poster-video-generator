from typing import Literal

from pydantic import BaseModel, Field

from campaign.schemas.campaign_content import CampaignContentRequest

SocialChannel = Literal["fb", "ig", "tt", "yt", "zalo", "li"]

CHANNEL_CHAR_LIMITS: dict[str, int] = {
    "fb": 63206,
    "ig": 2200,
    "tt": 2200,
    "yt": 5000,
    "li": 3000,
}


class ArticleContentRequest(CampaignContentRequest):
    """Campaign context for multi-channel social articles."""

    channels: list[SocialChannel] = Field(
        default_factory=lambda: ["fb", "zalo"],
        min_length=1,
        max_length=6,
    )


class ArticleChannelVersion(BaseModel):
    channel: SocialChannel
    title: str | None = Field(default=None, max_length=200)
    caption: str = Field(min_length=1, max_length=65000)
    hashtags: list[str] = Field(default_factory=list, max_length=15)
    cta: str | None = Field(default=None, max_length=160)


class ArticleContentResponse(BaseModel):
    versions: list[ArticleChannelVersion] = Field(min_length=1, max_length=6)
    unverified_numbers: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    provider: str
    content_id: str = Field(min_length=36, max_length=36)
