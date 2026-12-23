from pydantic import BaseModel, Field

from campaign.schemas.campaign_content import CampaignContentRequest


class BrochureContentRequest(CampaignContentRequest):
    """Campaign context for the brochure editor."""


class BrochureSection(BaseModel):
    slot: str = Field(max_length=40)
    heading: str = Field(max_length=200)
    body: str = Field(max_length=4000)
    key_points: list[str] = Field(default_factory=list, max_length=5)


class BrochureContentResponse(BaseModel):
    sections: list[BrochureSection] = Field(min_length=1, max_length=8)
    unverified_numbers: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    provider: str
    content_id: str = Field(min_length=36, max_length=36)
