from pydantic import BaseModel, Field, field_validator

from campaign.schemas.campaign_content import CampaignContentRequest


class LeafletContentRequest(CampaignContentRequest):
    """Campaign context for the leaflet editor."""

    @field_validator("template_slots")
    @classmethod
    def require_front_and_back_slots(cls, slots: list[str]) -> list[str]:
        if slots and len(slots) != 2:
            raise ValueError("Leaflet template_slots must contain front and back")
        return slots


class LeafletPanel(BaseModel):
    slot: str = Field(max_length=40)
    heading: str = Field(max_length=200)
    body: str = Field(max_length=4000)
    key_points: list[str] = Field(default_factory=list, max_length=5)


class LeafletContentResponse(BaseModel):
    front: LeafletPanel
    back: LeafletPanel
    cta_label: str | None = Field(default=None, max_length=100)
    unverified_numbers: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    provider: str
    content_id: str = Field(min_length=36, max_length=36)
