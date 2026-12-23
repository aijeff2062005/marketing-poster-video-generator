import asyncio
import secrets
from typing import Any
from uuid import uuid4

from pydantic import ValidationError

from campaign.core.config import settings
from campaign.providers.base import ContentProvider
from campaign.providers.llm_gate import ProviderResponseError
from campaign.schemas.design import (
    DesignPalette,
    DesignAgentInput,
    DesignImageQuery,
    DesignGenerationResponse,
    DesignPlan,
    DesignTypography,
    GeneratedImageContext,
    ImageBriefInput,
    ImageBriefPlan,
    ImagePromptSpec,
    SlotDesign,
    VisualReviewResult,
    contrast_ratio,
)
from campaign.services.artifact_store import ArtifactStore
from campaign.services.design_renderer import render_design
from campaign.services.email_renderer import render_email_html
from campaign.services.image_search import (
    DesignImage,
    UnsplashImageSearch,
    analyze_data_uri_image,
)
from campaign.services.prompt_loader import load_design_prompt, load_image_brief_prompt
from campaign.services.style_library import (
    choose_default_style_id,
    get_style_preset,
    list_style_ids,
    load_style_notes,
)
from campaign.services.visual_quality import review_preview


LAYOUTS = ["editorial", "cards", "hero", "split", "timeline"]
COMPONENTS = [
    "brand", "image", "eyebrow", "preheader", "heading", "body",
    "key_points", "cta", "closing",
]
DEFAULT_PALETTE = {
    "primary": "#26364A",
    "secondary": "#58748B",
    "accent": "#C4833D",
    "background": "#F3F4F5",
    "surface": "#FFFFFF",
    "text": "#202A35",
    "muted_text": "#4B5968",
    "on_primary": "#FFFFFF",
    "on_accent": "#202A35",
    "border": "#D6D9DC",
}
SLOTS = {
    "email": ["email_header", "email_body", "key_points", "cta", "closing"],
    "brochure": [
        "back",
        "inside_flap",
        "cover",
        "inside_left",
        "inside_center",
        "inside_right",
    ],
    "leaflet": ["front", "back"],
}


class DesignGenerationService:
    def __init__(self, provider: ContentProvider, store: ArtifactStore) -> None:
        self.provider = provider
        self.store = store

    async def generate(
        self,
        format: str,
        content_id: str,
        design_notes: str | None,
        style_id: str | None = None,
    ) -> DesignGenerationResponse:
        normalized_style_id = (
            style_id.strip().lower()
            if isinstance(style_id, str) and style_id.strip()
            else None
        )
        if normalized_style_id is not None:
            load_style_notes(format, normalized_style_id)

        stored_format, content = await asyncio.to_thread(self.store.get_content, content_id)
        if stored_format != format:
            raise ValueError(
                f"Content ID belongs to {stored_format}; requested design format is {format}"
            )

        required_slots = SLOTS[format]
        if format == "brochure":
            brochure_slot_aliases = {
                "back_flap": "inside_flap",
                "flap": "inside_flap",
                "front_flap": "inside_flap",
                "inner_flap": "inside_flap",
                "front_cover": "cover",
                "back_cover": "back",
            }
            raw_sections = content.get("sections", [])
            raw_slot_set = {
                str(section.get("slot") or "").strip().lower()
                for section in raw_sections
                if isinstance(section, dict)
            }
            normalized_sections = []
            for section in raw_sections:
                if not isinstance(section, dict):
                    normalized_sections.append(section)
                    continue
                raw_slot = str(section.get("slot") or "").strip().lower()
                alias_target = brochure_slot_aliases.get(raw_slot)
                if alias_target and alias_target not in raw_slot_set:
                    normalized_sections.append({**section, "slot": alias_target})
                    raw_slot_set.add(alias_target)
                else:
                    normalized_sections.append(
                        {**section, "slot": raw_slot} if raw_slot else section
                    )
            content = {**content, "sections": normalized_sections}
            stored_slots = [
                section.get("slot")
                for section in normalized_sections
                if isinstance(section, dict)
            ]
            if len(stored_slots) != len(required_slots) or set(stored_slots) != set(
                required_slots
            ):
                raise ValueError(
                    "Brochure design preview requires the standard six tri-fold slots"
                )
        review_feedback: list[str] = []
        image_cache: dict[tuple[str, str, str, str], DesignImage | None] = {}
        recent_plans: list[dict[str, Any]] = []
        list_recent = getattr(self.store, "list_recent_designs", None)
        if callable(list_recent):
            recent_plans = await asyncio.to_thread(list_recent, content_id, format, 5)
        if format == "email" and not recent_plans:
            list_recent_by_format = getattr(
                self.store, "list_recent_designs_by_format", None
            )
            if callable(list_recent_by_format):
                recent_plans = await asyncio.to_thread(
                    list_recent_by_format, format, 5
                )
        previous_designs, previous_image_prompts, excluded_image_urls = (
            self._summarize_recent_designs(recent_plans)
        )
        initial_seed = secrets.token_hex(6)
        if format == "email":
            brief = ImageBriefPlan(
                style_direction="Clean HTML-only email with GDU brand logo",
                preferred_background_mode="vector_style",
                image_prompts=[],
            )
            prefetched_images: dict[str, DesignImage] = {}
            image_contexts: list[GeneratedImageContext] = []
        else:
            brief = await self._plan_image_brief(
                format,
                content,
                required_slots,
                design_notes,
                style_id=normalized_style_id,
                variation_seed=initial_seed,
                previous_image_prompts=previous_image_prompts,
            )
            prefetched_images, image_contexts = await self._fetch_brief_images(
                brief,
                excluded_urls=excluded_image_urls,
            )
        slot_image_cache: dict[str, DesignImage] = dict(prefetched_images)
        final_plan: DesignPlan | None = None
        final_html = ""
        final_images: dict[str, DesignImage] = {}
        for attempt in range(1, settings.design_review_attempts + 1):
            attempt_seed = initial_seed if attempt == 1 else secrets.token_hex(6)
            agent_input = DesignAgentInput(
                format=format,
                content=content,
                available_layouts=LAYOUTS,
                available_components=COMPONENTS,
                required_slots=required_slots,
                design_notes=design_notes,
                style_id=normalized_style_id,
                variation_seed=attempt_seed,
                review_feedback=review_feedback,
                art_direction_brief=brief.style_direction,
                preferred_background_mode=brief.preferred_background_mode,
                generated_images=image_contexts,
                previous_designs=previous_designs,
            )
            result = await self.provider.generate_json(
                f"{format}-design",
                load_design_prompt(format, style_id=normalized_style_id),
                agent_input,
            )
            recent_style_ids = {
                str(d["style_id"]).strip().lower()
                for d in previous_designs
                if isinstance(d, dict) and d.get("style_id")
            }
            result, used_fallbacks = self._normalize_plan(
                result,
                required_slots,
                format,
                content,
                requested_style_id=normalized_style_id,
                design_notes=design_notes,
                variation_seed=agent_input.variation_seed,
                recent_style_ids=recent_style_ids,
            )
            try:
                plan = DesignPlan.model_validate(result)
            except (ValidationError, TypeError, ValueError) as error:
                field_errors = []
                if isinstance(error, ValidationError):
                    field_errors = [
                        f"{'.'.join(str(part) for part in item['loc']) or 'plan'}: "
                        f"{item.get('msg', item['type'])[:180]}"
                        for item in error.errors(include_url=False, include_input=False)
                    ]
                detail = "; ".join(field_errors) or "invalid JSON fields"
                if attempt < settings.design_review_attempts:
                    review_feedback = [
                        "The previous design plan failed schema validation. "
                        "Keep the six-digit palette tokens but change any unsafe text/background combinations. "
                        + detail
                    ]
                    continue
                raise ProviderResponseError(
                    f"Generated design plan did not match its response schema ({detail})"
                ) from error
            if plan.slot_order != required_slots:
                raise ProviderResponseError(
                    "Generated design plan changed the required physical slot order"
                )
            if [section.slot for section in plan.slot_designs] != required_slots:
                raise ProviderResponseError(
                    "Generated design plan must describe each slot in physical order"
                )
            if used_fallbacks:
                plan.warnings.append(
                    "Một số trường thiết kế thiếu hoặc không hợp lệ đã được thay bằng lựa chọn an toàn."
                )

            if format == "email":
                images = {}
            else:
                images = await self._search_images(
                    plan,
                    format,
                    cache=image_cache,
                    slot_cache=slot_image_cache,
                    excluded_urls=excluded_image_urls,
                )
                if len(images) < len(plan.image_queries):
                    plan.warnings.append(
                        "Một số truy vấn ảnh không có ảnh phù hợp; các vùng đó dùng minh họa đồ họa trừu tượng."
                    )
                    plan.design_summary = (
                        plan.design_summary[:360].rstrip()
                        + " Một số vùng dùng minh họa hình học do chưa có ảnh stock đủ liên quan."
                    )

            design_id = str(uuid4())
            preview_token = secrets.token_urlsafe(24)
            if format == "email":
                html, email_warnings = render_email_html(
                    content,
                    plan,
                    images,
                    style_id=normalized_style_id or plan.style_id,
                )
                plan.warnings.extend(email_warnings)
            else:
                html = render_design(
                    format,
                    content,
                    plan,
                    image=images,
                    design_id=design_id,
                    preview_token=preview_token,
                    style_id=normalized_style_id or plan.style_id,
                )
            final_plan, final_html, final_images = plan, html, images
            try:
                review = await review_preview(
                    self.provider,
                    format=format,
                    content=content,
                    design_summary=plan.design_summary,
                    design_notes=design_notes,
                    attempt=attempt,
                    html=html,
                )
            except Exception as error:
                plan.warnings.append(
                    "Không hoàn tất được kiểm tra trực quan tự động; cần xem preview trước khi dùng."
                )
                break
            if review.passed:
                break
            review_feedback = (review.recommendations or review.issues)[:8]
            if attempt == settings.design_review_attempts:
                plan.warnings.append(
                    "Kiểm tra trực quan chưa đạt hoàn toàn "
                    f"({review.score}/10): "
                    + "; ".join(review.issues[:3])
                )

        if final_plan is None:
            raise ProviderResponseError("Design generation produced no valid plan")
        plan = final_plan
        html = final_html
        images = final_images
        contains_ai_media = any(img.is_ai_generated for img in images.values())
        plan_to_save = plan.model_dump()
        if format != "email":
            used_image_history = self._build_used_image_history(images, brief, plan)
            if used_image_history:
                plan_to_save["used_image_history"] = used_image_history
        preview_token = await asyncio.to_thread(
            self.store.save_design,
            design_id=design_id,
            content_id=content_id,
            format=format,
            plan=plan_to_save,
            html=html,
            provider=self.provider.name,
            preview_token=preview_token,
        )
        return DesignGenerationResponse(
            design_id=design_id,
            content_id=content_id,
            format=format,
            layout_variant=plan.layout_variant,
            theme_variant=plan.theme_variant,
            visual_motif=plan.visual_motif,
            design_summary=plan.design_summary,
            preview_url=(
                f"/v1/designs/{design_id}/preview?token={preview_token}"
            ),
            style_id=normalized_style_id or plan.style_id,
            contains_ai_media=contains_ai_media,
            warnings=plan.warnings,
            provider=self.provider.name,
        )

    @staticmethod
    def _fallback_image_query(
        content: dict[str, object], format: str, slot: str
    ) -> str:
        slot_content: dict[str, object] = {}
        sections = content.get("sections")
        if isinstance(sections, list):
            slot_content = next(
                (
                    item for item in sections
                    if isinstance(item, dict) and item.get("slot") == slot
                ),
                {},
            )
        elif isinstance(content.get(slot), dict):
            slot_content = content[slot]  # type: ignore[assignment]
        elif format == "email":
            slot_content = content
        heading = str(slot_content.get("heading") or "")
        body = str(slot_content.get("body") or "")
        industry = str(content.get("industry") or "")
        purpose = str(content.get("purpose") or content.get("campaign_name") or "")
        specific_terms = " ".join((industry, purpose, heading, body[:100])).split()
        specific = " ".join(dict.fromkeys(specific_terms))
        return (specific or "education students learning")[:120]

    @staticmethod
    def _normalize_plan(
        result: dict[str, object],
        required_slots: list[str],
        format: str,
        content: dict[str, object],
        *,
        requested_style_id: str | None = None,
        design_notes: str | None = None,
        variation_seed: str = "",
        recent_style_ids: set[str] | None = None,
    ) -> tuple[dict[str, object], bool]:
        """Normalize missing design choices without overriding valid agent plans."""
        normalized = dict(result)
        used_fallbacks = False

        available_styles = set(list_style_ids(format))
        excluded = {s.strip().lower() for s in (recent_style_ids or set()) if s}
        if requested_style_id is not None:
            normalized["style_id"] = requested_style_id
        else:
            raw_style = normalized.get("style_id")
            candidate_style = (
                raw_style.strip().lower()
                if isinstance(raw_style, str) and raw_style.strip()
                else None
            )
            has_unused_styles = bool(available_styles - excluded)
            if (
                candidate_style in available_styles
                and (not has_unused_styles or candidate_style not in excluded)
            ):
                normalized["style_id"] = candidate_style
            else:
                normalized["style_id"] = choose_default_style_id(
                    format,
                    content,
                    design_notes=design_notes,
                    variation_seed=variation_seed,
                    excluded_styles=excluded if has_unused_styles else None,
                )

        style_preset = get_style_preset(
            format,
            str(normalized["style_id"]) if normalized.get("style_id") else None,
        ) or {}

        if normalized.get("layout_variant") not in LAYOUTS:
            preset_layout = style_preset.get("layout_variant")
            normalized["layout_variant"] = (
                preset_layout if preset_layout in LAYOUTS else "editorial"
            )
            used_fallbacks = True
        if format == "brochure" and normalized.get("spread_style") not in {
            "auto",
            "organic_wave",
            "diagonal_ribbon",
            "horizontal_band",
            "playful_circle",
            "tech_grid",
            "editorial_clean",
        }:
            preset_spread = style_preset.get("spread_style")
            if preset_spread:
                normalized["spread_style"] = preset_spread
        if normalized.get("visual_motif") not in {
            "campus", "learning", "technology", "community", "geometric"
        }:
            normalized["visual_motif"] = "learning"
            used_fallbacks = True
        summary = normalized.get("design_summary")
        if not isinstance(summary, str) or not 8 <= len(summary) <= 500:
            normalized["design_summary"] = "Bố cục giáo dục rõ ràng, dễ đọc và nhất quán theo chiến dịch."
            used_fallbacks = True
        theme_label = normalized.get("theme_variant")
        if not isinstance(theme_label, str) or not 2 <= len(theme_label) <= 80:
            normalized["theme_variant"] = "campaign palette"
            used_fallbacks = True

        try:
            palette = DesignPalette.model_validate(normalized.get("palette"))
        except (ValidationError, TypeError, ValueError):
            # Preserve every valid hex token the AI chose instead of wiping the whole palette.
            raw_palette = normalized.get("palette")
            raw_tokens = raw_palette.get("tokens") if isinstance(raw_palette, dict) else None
            merged_tokens = dict(DEFAULT_PALETTE)
            if isinstance(raw_tokens, dict):
                for key, val in raw_tokens.items():
                    if (
                        isinstance(key, str)
                        and isinstance(val, str)
                        and len(val.strip()) == 7
                        and val.strip().startswith("#")
                    ):
                        try:
                            int(val.strip()[1:], 16)
                            merged_tokens[key] = val.strip().upper()
                        except ValueError:
                            pass
            try:
                palette = DesignPalette(tokens=merged_tokens)
            except (ValidationError, TypeError, ValueError):
                palette = DesignPalette(tokens=DEFAULT_PALETTE)
            used_fallbacks = True
        palette, palette_adjusted = DesignGenerationService._ensure_palette_contrast(palette)
        used_fallbacks = used_fallbacks or palette_adjusted
        normalized["palette"] = palette.model_dump()
        if "theme_variant" not in normalized:
            normalized["theme_variant"] = "campaign palette"

        for field, default in (
            ("typography", DesignTypography().model_dump()),
            ("spacing", "balanced"),
            ("shape_language", style_preset.get("shape_language", "soft")),
            ("decorative_language", style_preset.get("decorative_language", "none")),
            ("art_direction", ""),
        ):
            try:
                if field == "typography":
                    normalized[field] = DesignTypography.model_validate(
                        normalized.get(field, default)
                    ).model_dump()
                elif field == "spacing" and normalized.get(field) not in {
                    "compact", "balanced", "generous"
                }:
                    normalized[field] = default
                    used_fallbacks = True
                elif field == "shape_language" and normalized.get(field) not in {
                    "angular", "soft", "organic", "editorial", "minimal"
                }:
                    normalized[field] = default
                    used_fallbacks = True
                elif field == "decorative_language" and normalized.get(field) not in {
                    "none", "geometric", "organic", "linework", "editorial"
                }:
                    normalized[field] = default
                    used_fallbacks = True
                elif field == "art_direction":
                    value = normalized.get(field, default)
                    normalized[field] = value[:240] if isinstance(value, str) else default
                    used_fallbacks = used_fallbacks or not isinstance(value, str)
            except (ValidationError, TypeError, ValueError):
                normalized[field] = default
                used_fallbacks = True

        if not isinstance(normalized.get("slot_order"), list):
            normalized["slot_order"] = required_slots
            used_fallbacks = True
        elif normalized["slot_order"] != required_slots:
            normalized["slot_order"] = required_slots
            used_fallbacks = True

        if not isinstance(normalized.get("warnings"), list):
            normalized["warnings"] = []
            used_fallbacks = True
        else:
            raw_warnings = normalized["warnings"]
            clean_warnings = [str(item)[:300] for item in raw_warnings[:10] if str(item).strip()]
            if clean_warnings != raw_warnings:
                used_fallbacks = True
            normalized["warnings"] = clean_warnings

        raw_image_queries = normalized.get("image_queries")
        valid_image_queries: list[dict[str, object]] = []
        seen_image_slots: set[str] = set()
        if isinstance(raw_image_queries, list):
            for candidate in raw_image_queries[:4]:
                try:
                    parsed_query = DesignImageQuery.model_validate(candidate)
                except (ValidationError, TypeError, ValueError):
                    used_fallbacks = True
                    continue
                concise_query = " ".join(parsed_query.query.split()[:8])
                parsed_query = parsed_query.model_copy(update={"query": concise_query})
                if parsed_query.slot not in required_slots or parsed_query.slot in seen_image_slots:
                    used_fallbacks = True
                    continue
                valid_image_queries.append(parsed_query.model_dump())
                seen_image_slots.add(parsed_query.slot)
        if format == "email":
            valid_image_queries = []
        elif not valid_image_queries:
            requested_query = normalized.get("image_query")
            if not isinstance(requested_query, str) or len(requested_query.strip()) < 3:
                requested_query = DesignGenerationService._fallback_image_query(
                    content, format, "cover" if format == "brochure" else "front" if format == "leaflet" else "email_header"
                )
            candidate_designs = normalized.get("slot_designs")
            if not isinstance(candidate_designs, list):
                candidate_designs = []
            target_slot = next(
                (
                    item.get("slot")
                    for item in candidate_designs
                    if isinstance(item, dict)
                    and item.get("slot") in required_slots
                    and item.get("image_placement", "none") != "none"
                ),
                "cover" if format == "brochure" else "front" if format == "leaflet" else "email_header",
            )
            if target_slot not in required_slots:
                target_slot = required_slots[0]
            valid_image_queries = [
                {
                    "slot": target_slot,
                    "query": requested_query,
                }
            ]
            used_fallbacks = True
        normalized["image_queries"] = valid_image_queries
        requested_image_slots = {item["slot"] for item in valid_image_queries}

        raw_designs = normalized.get("slot_designs")
        if not isinstance(raw_designs, list):
            raw_designs = []
        by_slot = {
            item.get("slot"): item
            for item in raw_designs
            if isinstance(item, dict) and isinstance(item.get("slot"), str)
        }
        fallback_blocks = [
            "brand", "image", "eyebrow", "preheader", "heading", "body",
            "key_points", "cta", "closing",
        ]
        slot_designs = []
        for slot in required_slots:
            candidate = by_slot.get(slot)
            is_lead_slot = slot in {"cover", "front", "email_header"}
            defaults = SlotDesign(
                slot=slot,
                composition="hero" if is_lead_slot else "editorial",
                block_order=(
                    fallback_blocks
                    if is_lead_slot
                    else ["eyebrow", "heading", "body", "key_points", "closing"]
                ),
                density="balanced",
                image_placement=(
                    style_preset.get("image_placement", "none")
                    if is_lead_slot and slot in requested_image_slots
                    else "none"
                ),
                emphasis="primary" if is_lead_slot else "supporting",
                background_style=style_preset.get("background_style", "solid"),
                image_shape=style_preset.get("image_shape", "soft"),
                information_style=(
                    style_preset.get("information_style", "plain")
                    if not is_lead_slot
                    else "plain"
                ),
            ).model_dump()
            clean_candidate = {**defaults, **candidate} if isinstance(candidate, dict) else defaults
            try:
                parsed = SlotDesign.model_validate(clean_candidate)
            except (ValidationError, TypeError, ValueError):
                # Keep every valid decision and repair only individual invalid fields.
                parsed_data = dict(defaults)
                if isinstance(candidate, dict):
                    for field_name, field_value in candidate.items():
                        if field_name == "slot":
                            continue
                        try:
                            parsed_data[field_name] = SlotDesign.model_validate(
                                {**defaults, field_name: field_value}
                            ).model_dump()[field_name]
                        except (ValidationError, TypeError, ValueError):
                            used_fallbacks = True
                parsed_data["slot"] = slot
                parsed = SlotDesign.model_validate(parsed_data)
                used_fallbacks = True
            if slot in requested_image_slots and parsed.image_placement == "none":
                parsed = parsed.model_copy(update={"image_placement": "top"})
                used_fallbacks = True
            background_token = parsed.background_token
            text_token = parsed.text_token
            accent_token = parsed.accent_token
            if background_token not in palette.tokens:
                background_token = "surface"
                used_fallbacks = True
            if accent_token not in palette.tokens:
                accent_token = "accent"
                used_fallbacks = True
            if (
                text_token not in palette.tokens
                or contrast_ratio(
                    palette.tokens[background_token],
                    palette.tokens.get(text_token, palette.tokens["text"]),
                ) < 4.5
            ):
                readable_tokens = [
                    name
                    for name, color in palette.tokens.items()
                    if contrast_ratio(palette.tokens[background_token], color) >= 4.5
                ]
                text_token = next(
                    (name for name in ("text", "on_primary", "on_accent") if name in readable_tokens),
                    readable_tokens[0] if readable_tokens else "text",
                )
                if not readable_tokens:
                    background_token = "surface"
                    text_token = "text"
                used_fallbacks = True
            parsed = parsed.model_copy(
                update={
                    "background_token": background_token,
                    "text_token": text_token,
                    "accent_token": accent_token,
                }
            )
            slot_designs.append(parsed.model_dump())
        normalized["slot_designs"] = slot_designs
        if format == "email":
            normalized["image_queries"] = []
            return normalized, used_fallbacks
        # A planned image placement must have its own query. Derive a narrow query
        # from that slot's approved copy when the planner omitted one.
        query_by_slot = {item["slot"]: item for item in valid_image_queries}
        for slot_design in slot_designs:
            slot_name = str(slot_design["slot"])
            if (
                slot_design["image_placement"] != "none"
                and slot_name not in query_by_slot
                and len(valid_image_queries) < 4
            ):
                query_by_slot[slot_name] = {
                    "slot": slot_name,
                    "query": DesignGenerationService._fallback_image_query(
                        content, format, slot_name
                    ),
                    "orientation": "portrait" if slot_design["image_ratio"] in {"portrait", "tall"} else "landscape",
                    "aspect_ratio": slot_design["image_ratio"] if slot_design["image_ratio"] != "auto" else "landscape",
                }
                used_fallbacks = True
        normalized["image_queries"] = list(query_by_slot.values())[:4]
        return normalized, used_fallbacks

    @staticmethod
    def _ensure_palette_contrast(
        palette: DesignPalette,
    ) -> tuple[DesignPalette, bool]:
        tokens = dict(palette.tokens)
        original_tokens = dict(palette.tokens)
        adjusted = False

        def choose_foreground(backgrounds: list[str], preferred: str) -> str:
            candidates = [preferred, "text", "on_primary", "on_accent"]
            candidates.extend(name for name in tokens if name not in candidates)
            for name in candidates:
                if name in tokens and all(
                    contrast_ratio(tokens[name], tokens[background]) >= 4.5
                    for background in backgrounds
                ):
                    return name
            black, white = "#161616", "#FFFFFF"
            chosen = max(
                (black, white),
                key=lambda color: min(
                    contrast_ratio(color, tokens[background]) for background in backgrounds
                ),
            )
            tokens[preferred] = chosen
            return preferred

        best_text = max(
            ("#161616", "#FFFFFF"),
            key=lambda color: min(
                contrast_ratio(color, tokens[background])
                for background in ("background", "surface")
            ),
        )
        if min(
            contrast_ratio(best_text, tokens[background])
            for background in ("background", "surface")
        ) < 4.5:
            tokens["surface"] = tokens["background"]
            adjusted = True
        text_token = choose_foreground(["background", "surface"], "text")
        muted_token = choose_foreground(["background"], "muted_text")
        if text_token != "text":
            tokens["text"] = tokens[text_token]
            adjusted = True
        if muted_token != "muted_text":
            tokens["muted_text"] = tokens[muted_token]
            adjusted = True
        for foreground, background in (("on_primary", "primary"), ("on_accent", "accent")):
            safe_foreground = choose_foreground([background], foreground)
            if safe_foreground != foreground:
                tokens[foreground] = tokens[safe_foreground]
                adjusted = True
        return DesignPalette(tokens=tokens), adjusted or tokens != original_tokens

    @staticmethod
    def _summarize_recent_designs(
        recent_plans: list[dict[str, Any]],
    ) -> tuple[list[dict[str, Any]], list[str], set[str]]:
        """Extract compact previous design summaries, image prompts, and excluded URLs."""
        previous_designs: list[dict[str, Any]] = []
        previous_prompts: list[str] = []
        seen_prompts: set[str] = set()
        excluded_urls: set[str] = set()

        for saved_plan in recent_plans[:5]:
            palette_tokens = (
                saved_plan.get("palette", {}).get("tokens", {})
                if isinstance(saved_plan.get("palette"), dict)
                else {}
            )
            slot_compositions = {
                str(slot.get("slot")): str(slot.get("composition"))
                for slot in saved_plan.get("slot_designs", [])
                if isinstance(slot, dict) and slot.get("slot") and slot.get("composition")
            }
            previous_designs.append(
                {
                    "style_id": saved_plan.get("style_id"),
                    "layout_variant": saved_plan.get("layout_variant"),
                    "theme_variant": saved_plan.get("theme_variant"),
                    "primary_color": palette_tokens.get("primary") if isinstance(palette_tokens, dict) else None,
                    "slot_compositions": slot_compositions,
                }
            )

            history = saved_plan.get("used_image_history")
            if isinstance(history, list):
                for entry in history:
                    if not isinstance(entry, dict):
                        continue
                    prompt_val = str(entry.get("prompt") or "").strip()
                    if prompt_val and prompt_val not in seen_prompts and len(previous_prompts) < 6:
                        seen_prompts.add(prompt_val)
                        previous_prompts.append(prompt_val[:200])
                    photo_url = str(entry.get("photo_url") or "").strip()
                    if photo_url and photo_url != "#" and not photo_url.startswith("data:"):
                        excluded_urls.add(photo_url)

            queries = saved_plan.get("image_queries")
            if isinstance(queries, list):
                for q in queries:
                    if not isinstance(q, dict):
                        continue
                    q_text = str(q.get("query") or "").strip()
                    if q_text and q_text not in seen_prompts and len(previous_prompts) < 6:
                        seen_prompts.add(q_text)
                        previous_prompts.append(q_text[:200])

        return previous_designs, previous_prompts, excluded_urls

    @staticmethod
    def _build_used_image_history(
        images: dict[str, DesignImage],
        brief: ImageBriefPlan,
        plan: DesignPlan,
    ) -> list[dict[str, str]]:
        """Build lightweight history entries without storing base64 image blobs."""
        brief_prompt_by_slot = {spec.slot: spec.prompt for spec in brief.image_prompts}
        query_by_slot = {item.slot: item.query for item in plan.image_queries}
        history: list[dict[str, str]] = []
        for slot, img in images.items():
            prompt_text = brief_prompt_by_slot.get(slot) or query_by_slot.get(slot) or ""
            photo_url = img.photo_url if img.photo_url and img.photo_url != "#" else ""
            if not photo_url and img.url and not img.url.startswith("data:"):
                photo_url = img.url
            history.append(
                {
                    "slot": slot,
                    "prompt": prompt_text[:200],
                    "photo_url": photo_url,
                }
            )
        return history

    async def _plan_image_brief(
        self,
        format: str,
        content: dict[str, object],
        required_slots: list[str],
        design_notes: str | None,
        style_id: str | None = None,
        variation_seed: str = "",
        previous_image_prompts: list[str] | None = None,
    ) -> ImageBriefPlan:
        """Stage 1: derive style direction and per-slot image prompts before layout."""
        fallback_slots = required_slots[: (2 if format == "leaflet" else min(3, len(required_slots)))]
        notes = (design_notes or "").strip()
        style_fallback = (
            f"University editorial photography reflecting: {notes}"
            if notes
            else "Warm, bright, modern university editorial photography for prospective students."
        )[:400]
        prefers_bg = any(
            kw in notes.lower()
            for kw in ("background", "nền ảnh", "ảnh nền", "full-bleed", "scenic")
        )
        fallback_prompts = [
            ImagePromptSpec(
                slot=slot,
                prompt=(
                    f"Editorial photography for a university campaign: "
                    f"{self._fallback_image_query(content, format, slot)}. "
                    f"Style mood: {style_fallback}. "
                    "Natural lighting, authentic atmosphere, sharp focus, zero text, zero watermark, no logos."
                )[:500],
                search_query=self._fallback_image_query(content, format, slot),
                orientation="portrait" if format == "leaflet" else "landscape",
                aspect_ratio="portrait" if format == "leaflet" else "landscape",
                intended_role=(
                    "background"
                    if prefers_bg and index == 0
                    else ("feature" if index == 0 else "supporting")
                ),
            )
            for index, slot in enumerate(fallback_slots)
        ]
        fallback_plan = ImageBriefPlan(
            style_direction=style_fallback,
            preferred_background_mode="photo_background" if prefers_bg else "vector_style",
            image_prompts=fallback_prompts,
        )
        try:
            brief_input = ImageBriefInput(
                format=format,  # type: ignore[arg-type]
                content=content,
                required_slots=required_slots,
                design_notes=design_notes,
                style_id=style_id,
                variation_seed=variation_seed,
                previous_image_prompts=(previous_image_prompts or [])[:6],
            )
            raw = await self.provider.generate_json(
                f"{format}-image-brief", load_image_brief_prompt(), brief_input
            )
            parsed = ImageBriefPlan.model_validate(raw)
        except Exception:
            return fallback_plan

        seen: set[str] = set()
        valid_prompts: list[ImagePromptSpec] = []
        allowed = set(required_slots)
        for spec in parsed.image_prompts:
            if spec.slot in allowed and spec.slot not in seen:
                seen.add(spec.slot)
                valid_prompts.append(spec)
        if not valid_prompts:
            return fallback_plan
        return ImageBriefPlan(
            style_direction=parsed.style_direction,
            preferred_background_mode=parsed.preferred_background_mode,
            image_prompts=valid_prompts,
        )

    async def _fetch_brief_images(
        self,
        brief: ImageBriefPlan,
        *,
        excluded_urls: set[str] | None = None,
    ) -> tuple[dict[str, DesignImage], list[GeneratedImageContext]]:
        """Stage 2: generate/fetch images in parallel and inspect dominant colors & brightness."""
        if not brief.image_prompts:
            return {}, []
        search = UnsplashImageSearch()
        results = await asyncio.gather(
            *(
                search.search(
                    spec.search_query,
                    orientation=spec.orientation,
                    aspect_ratio=spec.aspect_ratio,
                    generation_prompt=spec.prompt,
                    excluded_urls=excluded_urls,
                )
                for spec in brief.image_prompts
            ),
            return_exceptions=True,
        )
        images: dict[str, DesignImage] = {}
        contexts: list[GeneratedImageContext] = []
        for spec, result in zip(brief.image_prompts, results):
            if result is None or isinstance(result, BaseException):
                continue
            images[spec.slot] = result
            dominant_colors, brightness = analyze_data_uri_image(result.url)
            contexts.append(
                GeneratedImageContext(
                    slot=spec.slot,
                    prompt_used=spec.prompt,
                    is_ai_generated=result.is_ai_generated,
                    width=result.width,
                    height=result.height,
                    intended_role=spec.intended_role,
                    dominant_colors=dominant_colors,
                    brightness=brightness,
                )
            )
        return images, contexts

    async def _search_images(
        self,
        plan: DesignPlan,
        format: str,
        *,
        cache: dict[tuple[str, str, str, str], DesignImage | None] | None = None,
        slot_cache: dict[str, DesignImage] | None = None,
        excluded_urls: set[str] | None = None,
    ) -> dict[str, DesignImage]:
        query_specs = plan.image_queries
        if not query_specs:
            return dict(slot_cache) if slot_cache else {}
        search = UnsplashImageSearch()
        key_for = lambda item: (
            item.slot,
            item.query.strip().lower(),
            item.orientation,
            item.aspect_ratio,
        )
        to_fetch = [
            item
            for item in query_specs
            if (slot_cache is None or item.slot not in slot_cache)
            and (cache is None or key_for(item) not in cache)
        ]
        if to_fetch:
            results = await asyncio.gather(
                *(
                    search.search(
                        item.query,
                        orientation=item.orientation,
                        aspect_ratio=item.aspect_ratio,
                        excluded_urls=excluded_urls,
                    )
                    for item in to_fetch
                ),
                return_exceptions=True,
            )
            if cache is not None:
                for item, result in zip(to_fetch, results):
                    resolved_item = None if isinstance(result, BaseException) else result
                    cache[key_for(item)] = resolved_item
                    if slot_cache is not None and resolved_item is not None:
                        slot_cache[item.slot] = resolved_item
            else:
                resolved_direct = {
                    item.slot: result
                    for item, result in zip(to_fetch, results)
                    if result is not None and not isinstance(result, BaseException)
                }
                if slot_cache:
                    return {**slot_cache, **resolved_direct}
                return resolved_direct
        resolved: dict[str, DesignImage] = dict(slot_cache) if slot_cache else {}
        for item in query_specs:
            if item.slot in resolved:
                continue
            cached = cache.get(key_for(item)) if cache is not None else None
            if cached is not None:
                resolved[item.slot] = cached
                if slot_cache is not None:
                    slot_cache[item.slot] = cached
        return resolved
