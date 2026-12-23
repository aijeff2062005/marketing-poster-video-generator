from pydantic import BaseModel, ConfigDict, Field, field_validator


class CampaignContentRequest(BaseModel):
    """Approved campaign context provided by the CRM backend."""

    model_config = ConfigDict(extra="forbid")

    purpose: str = Field(min_length=2, max_length=500, examples=["Open Day"])
    audience: str = Field(
        min_length=2, max_length=500, examples=["Học sinh lớp 12"]
    )
    tone: str = Field(default="Trang trọng", min_length=2, max_length=80)
    industry: str | None = Field(default=None, max_length=500)
    emphasis: str | None = Field(default=None, max_length=1000)
    facts: dict[str, str] = Field(default_factory=dict, max_length=30)
    prohibited_terms: list[str] = Field(default_factory=list, max_length=100)
    template_slots: list[str] = Field(
        default_factory=list,
        max_length=8,
        description="Optional editor field identifiers for brochure or leaflet layouts.",
    )
    language: str = Field(default="vi", pattern="^(vi|en)$")

    @field_validator("facts")
    @classmethod
    def limit_fact_size(cls, facts: dict[str, str]) -> dict[str, str]:
        if any(len(key) > 100 or len(value) > 1000 for key, value in facts.items()):
            raise ValueError("Fact labels must be at most 100 chars and values 1000 chars")
        if sum(len(key) + len(value) for key, value in facts.items()) > 12000:
            raise ValueError("Combined campaign facts must be at most 12000 chars")
        return facts

    @field_validator("prohibited_terms")
    @classmethod
    def limit_prohibited_term_size(cls, terms: list[str]) -> list[str]:
        if any(len(term) > 100 for term in terms):
            raise ValueError("Each prohibited term must be at most 100 chars")
        return terms

    @field_validator("template_slots")
    @classmethod
    def validate_template_slots(cls, slots: list[str]) -> list[str]:
        if any(not slot.strip() or len(slot) > 40 for slot in slots):
            raise ValueError("Template slots must be non-empty and at most 40 chars")
        if len(set(slots)) != len(slots):
            raise ValueError("Template slots must be unique")
        return slots
