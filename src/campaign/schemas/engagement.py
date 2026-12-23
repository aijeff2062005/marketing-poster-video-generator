from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ContentAuditRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: str = Field(min_length=1, max_length=30000)
    facts: dict[str, str] = Field(default_factory=dict, max_length=50)
    prohibited_terms: list[str] = Field(default_factory=list, max_length=100)


class ContentAuditResponse(BaseModel):
    passed: bool
    matched_prohibited_terms: list[str] = Field(default_factory=list)
    unverified_numbers: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)


class SentimentAnalysisRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: str = Field(min_length=1, max_length=2000)
    language: str = Field(default="vi", pattern="^(vi|en)$")


class SentimentAnalysisResponse(BaseModel):
    sentiment: Literal["pos", "neu", "neg"]
    confidence: float = Field(ge=0.0, le=1.0)
    keywords: list[str] = Field(default_factory=list, max_length=10)
    explanation: str = Field(max_length=300)
    provider: str


class CommentReplyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    channel: Literal["fb", "ig", "tt", "yt", "zalo", "li"] = "fb"
    post_context: str = Field(min_length=2, max_length=2000)
    comment_text: str = Field(min_length=1, max_length=1000)
    tone: str = Field(default="Thân thiện, chuyên nghiệp", min_length=2, max_length=80)
    facts: dict[str, str] = Field(default_factory=dict, max_length=30)
    prohibited_terms: list[str] = Field(default_factory=list, max_length=100)
    language: str = Field(default="vi", pattern="^(vi|en)$")


class CommentReplyResponse(BaseModel):
    suggested_reply: str = Field(max_length=1500)
    alternate_reply: str | None = Field(default=None, max_length=1500)
    intent: Literal["inquiry", "registration", "complaint", "compliment", "other"] = "inquiry"
    should_create_lead: bool = False
    unverified_numbers: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    provider: str
