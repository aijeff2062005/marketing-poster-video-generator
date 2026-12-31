import asyncio
import re
from typing import TypeVar
from uuid import uuid4

from pydantic import BaseModel, ValidationError

from campaign.providers.base import ContentProvider
from campaign.providers.llm_gate import ProviderResponseError
from campaign.schemas.article_content import CHANNEL_CHAR_LIMITS
from campaign.services.artifact_store import ArtifactStore
from campaign.services.content_audit import audit_content_payload
from campaign.services.prompt_loader import (
    infer_topic_type,
    load_article_prompt,
    load_content_prompt,
)

TOPIC_REQUIRED_FACT_HINTS: dict[str, tuple[tuple[str, tuple[str, ...]], ...]] = {
    "open_day": (
        ("ngày/thời gian", ("ngày", "date", "thời gian", "lịch")),
        ("giờ", ("giờ", "time", "khung giờ", "mở cửa")),
        ("địa điểm", ("địa điểm", "cơ sở", "location", "nơi", "phòng", "sân trường")),
    ),
    "event": (
        ("thời gian", ("ngày", "giờ", "time", "date", "thời gian")),
        ("địa điểm/hình thức", ("địa điểm", "cơ sở", "location", "online", "zoom", "phòng", "hội trường")),
    ),
    "scholarship": (
        ("mức học bổng/số suất", ("mức", "suất", "%", "triệu", "học bổng", "giá trị")),
        ("hạn nộp hồ sơ", ("hạn", "deadline", "đến ngày", "thời hạn", "nộp")),
    ),
}


_DOMAIN_RE = re.compile(
    r"(?:https?://)?(?:www\.)?((?:[a-z0-9-]+\.)+(?:edu\.vn|vn|com|org|net|io|ai))\b",
    re.IGNORECASE,
)


def _extract_domains(text: str) -> set[str]:
    return {m.group(1).lower() for m in _DOMAIN_RE.finditer(text or "")}


def _detect_url_conflicts(request: BaseModel) -> list[str]:
    brief_text = " ".join(
        str(getattr(request, attr, "") or "") for attr in ("purpose", "emphasis")
    )
    facts = getattr(request, "facts", {}) or {}
    facts_text = " ".join(
        f"{k} {v}"
        for k, v in facts.items()
        if "nội dung trọng tâm" not in str(k).lower()
    )
    brief_domains = _extract_domains(brief_text)
    fact_domains = _extract_domains(facts_text)
    if brief_domains and fact_domains and brief_domains != fact_domains:
        return [
            f"Phát hiện website/URL mâu thuẫn giữa yêu cầu ({', '.join(sorted(brief_domains))}) "
            f"và bảng số liệu ({', '.join(sorted(fact_domains))}); "
            "vui lòng xác nhận trang đăng ký chính thức trước khi đăng."
        ]
    return []


def _missing_topic_facts(topic_type: str, facts: dict) -> list[str]:
    checks = TOPIC_REQUIRED_FACT_HINTS.get(topic_type)
    if not checks:
        return []
    combined = " ".join(f"{k} {v}" for k, v in (facts or {}).items()).lower()
    missing: list[str] = []
    for label, keywords in checks:
        if not any(kw in combined for kw in keywords):
            missing.append(label)
    return missing

ResponseModel = TypeVar("ResponseModel", bound=BaseModel)


class ContentGenerationService:
    def __init__(self, provider: ContentProvider, store: ArtifactStore | None = None) -> None:
        self.provider = provider
        self.store = store or ArtifactStore()

    async def generate(
        self,
        content_type: str,
        request: BaseModel,
        response_model: type[ResponseModel],
    ) -> ResponseModel:
        resolved_topic: str | None = None
        if content_type == "article":
            resolved_topic = getattr(request, "topic_type", None) or infer_topic_type(
                getattr(request, "purpose", ""),
                getattr(request, "audience", ""),
            )
            prompt = load_article_prompt(resolved_topic)
        else:
            prompt = load_content_prompt(content_type)
        result = await self.provider.generate_json(content_type, prompt, request)
        result["provider"] = self.provider.name
        content_id = str(uuid4())
        result["content_id"] = content_id
        if content_type == "article" and resolved_topic:
            result["topic_type"] = resolved_topic
        try:
            validated = response_model.model_validate(result)
        except (ValidationError, TypeError, ValueError) as error:
            raise ProviderResponseError(
                f"Generated {content_type} content did not match its response schema"
            ) from error

        expected_slots = getattr(request, "template_slots", [])
        if expected_slots and content_type == "brochure":
            returned_slots = [section.slot for section in validated.sections]
            if returned_slots != expected_slots:
                raise ProviderResponseError(
                    "Generated brochure sections did not match requested template slots"
                )
        if expected_slots and content_type == "leaflet":
            returned_slots = [validated.front.slot, validated.back.slot]
            if returned_slots != expected_slots:
                raise ProviderResponseError(
                    "Generated leaflet panels did not match requested template slots"
                )

        if content_type == "article":
            for version in validated.versions:
                limit = CHANNEL_CHAR_LIMITS.get(version.channel)
                if limit and len(version.caption) > limit:
                    validated.warnings.append(
                        f"Nội dung kênh {version.channel.upper()} dài {len(version.caption)} ký tự, "
                        f"vượt giới hạn {limit} ký tự."
                    )
            if resolved_topic:
                missing_facts = _missing_topic_facts(resolved_topic, getattr(request, "facts", {}) or {})
                if missing_facts:
                    validated.warnings.append(
                        f"Chủ đề '{resolved_topic}' nên bổ sung thêm thông tin trong facts: "
                        + ", ".join(missing_facts)
                        + "."
                    )
            for conflict_warning in _detect_url_conflicts(request):
                if conflict_warning not in validated.warnings:
                    validated.warnings.append(conflict_warning)

        facts = getattr(request, "facts", {}) or {}
        prohibited_terms = getattr(request, "prohibited_terms", []) or []
        content_values = validated.model_dump(
            exclude={"warnings", "provider", "content_id", "unverified_numbers"}
        )
        matched_terms, unverified_numbers = audit_content_payload(
            content_values,
            facts,
            prohibited_terms,
        )
        if matched_terms:
            validated.warnings.append(
                "Bản nháp có chứa từ/cụm từ bị cấm: "
                + ", ".join(matched_terms)
                + "; cần kiểm tra trước khi dùng."
            )
        if hasattr(validated, "unverified_numbers"):
            validated.unverified_numbers = unverified_numbers
        if unverified_numbers:
            validated.warnings.append(
                "Có số liệu chưa đối chiếu được với facts: "
                + ", ".join(unverified_numbers[:10])
                + "."
            )

        await asyncio.to_thread(
            self.store.save_content, content_id, content_type, validated.model_dump()
        )
        return validated
