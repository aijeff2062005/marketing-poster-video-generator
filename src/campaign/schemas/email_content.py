from pydantic import BaseModel, Field

from campaign.schemas.campaign_content import CampaignContentRequest


class EmailContentRequest(CampaignContentRequest):
    """Campaign context selected by the CRM user; do not include recipient lists."""


class EmailContentResponse(BaseModel):
    """Copy fields returned to the CRM's existing email editor."""

    subject_options: list[str] = Field(min_length=2, max_length=2)
    preheader: str
    heading: str
    body: str
    key_points: list[str] = Field(default_factory=list, max_length=10)
    cta_label: str
    closing: str
    unverified_numbers: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    provider: str
    content_id: str = Field(min_length=36, max_length=36)
