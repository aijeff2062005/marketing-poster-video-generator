import re
import unicodedata
from typing import Any

from pydantic import BaseModel

from campaign.providers.base import ContentProvider

_NEG_RE = re.compile(
    r"(?<!\w)(?:thất vọng|không ai (?:trả lời|gọi|liên hệ)|chưa ai (?:trả lời|gọi|liên hệ)|"
    r"chưa thấy (?:trả lời|phản hồi|gọi lại)|không hài lòng|không quan tâm|không thích|"
    r"khó hiểu|khó chịu|bực mình|tệ|làm phiền|phiền quá|spam|đừng (?:gọi|gửi|nhắn)|"
    r"(?:cao|đắt|mắc|lâu|chậm) quá|quá (?:cao|đắt|lâu|chậm|tệ)|hủy đăng ký|lừa đảo|kém)(?!\w)",
    re.IGNORECASE | re.UNICODE,
)
_POS_RE = re.compile(
    r"(?<!\w)(?:cảm ơn|cám ơn|hài lòng|nhiệt tình|hữu ích|rõ ràng|tuyệt vời|tuyệt|"
    r"rất hay|hay quá|hay lắm|đẹp|thích|dễ hiểu|yên tâm|háo hức|muốn (?:đăng ký|tham gia|học)|"
    r"sẽ (?:đăng ký|tham gia|nộp hồ sơ))(?!\w)",
    re.IGNORECASE | re.UNICODE,
)
_NEGATION_RE = re.compile(r"(?:không|chưa|chẳng|đừng)\s+(?:\w+\s+)?$", re.IGNORECASE | re.UNICODE)


def _mock_sentiment(text: str) -> dict[str, Any]:
    normalized = unicodedata.normalize("NFC", text)
    lower = normalized.lower()
    cut = lower.find("nhưng")
    score = 0
    neg_words: list[str] = []
    pos_words: list[str] = []
    scrubbed = normalized

    def _weight(index: int) -> int:
        return 2 if cut >= 0 and index > cut else 1

    for match in _NEG_RE.finditer(normalized):
        if _NEGATION_RE.search(normalized[: match.start()]):
            continue
        neg_words.append(match.group(0).lower())
        score -= _weight(match.start())
        scrubbed = scrubbed[: match.start()] + (" " * (match.end() - match.start())) + scrubbed[match.end() :]

    for match in _POS_RE.finditer(scrubbed):
        if _NEGATION_RE.search(scrubbed[: match.start()]):
            neg_words.append(f"không {match.group(0).lower()}")
            score -= _weight(match.start())
        else:
            pos_words.append(match.group(0).lower())
            score += _weight(match.start())

    if score > 0:
        return {
            "sentiment": "pos",
            "confidence": min(0.95, 0.72 + 0.08 * score),
            "keywords": list(dict.fromkeys(pos_words))[:5],
            "explanation": "Mock analysis: phát hiện từ khóa tích cực trong phản hồi.",
        }
    if score < 0:
        return {
            "sentiment": "neg",
            "confidence": min(0.95, 0.72 + 0.08 * abs(score)),
            "keywords": list(dict.fromkeys(neg_words))[:5],
            "explanation": "Mock analysis: phát hiện từ khóa tiêu cực hoặc phủ định.",
        }
    return {
        "sentiment": "neu",
        "confidence": 0.65,
        "keywords": [],
        "explanation": "Mock analysis: không có từ khóa cảm xúc rõ ràng.",
    }


class MockProvider(ContentProvider):
    """Deterministic responses for Swagger contract checks; this is not an AI."""

    name = "mock"

    async def generate_json(
        self,
        content_type: str,
        prompt: str,
        request: BaseModel,
    ) -> dict[str, Any]:
        data = request.model_dump()
        def _is_dense_leaflet_back(content_obj: Any) -> bool:
            if not isinstance(content_obj, dict):
                return False
            back_slot = content_obj.get("back")
            if not isinstance(back_slot, dict):
                return False
            body = str(back_slot.get("body") or "")
            key_points = back_slot.get("key_points") if isinstance(back_slot.get("key_points"), list) else []
            kp_text = "\n".join(str(item) for item in key_points if item is not None)
            combined = f"{body}\n{kp_text}".strip()
            lines = [line for line in combined.splitlines() if line.strip()]
            return len(combined) > 400 or len(lines) >= 6

        if content_type.endswith("-image-brief"):
            notes = str(data.get("design_notes") or "").strip()
            dense_back = content_type == "leaflet-image-brief" and _is_dense_leaflet_back(
                data.get("content")
            )
            if dense_back:
                target_slots = [s for s in data["required_slots"] if s == "front"] or data["required_slots"][:1]
            else:
                target_slots = data["required_slots"][: min(3, len(data["required_slots"]))]
            style_direction = (
                f"University editorial photography reflecting: {notes}"
                if notes
                else "Warm, bright, modern university editorial photography for prospective students."
            )[:400]
            prefers_bg = any(
                kw in notes.lower()
                for kw in ("background", "nền ảnh", "ảnh nền", "full-bleed", "scenic")
            )
            return {
                "style_direction": style_direction,
                "preferred_background_mode": "photo_background" if prefers_bg else "vector_style",
                "image_prompts": [
                    {
                        "slot": slot,
                        "prompt": (
                            (
                                f"Hero editorial photograph of smiling young Vietnamese university students welcoming freshmen "
                                f"on a sunlit modern campus. Style mood: {style_direction}. Natural lighting, authentic atmosphere, "
                                "sharp focus, zero text, zero watermark, no logos."
                                if index == 0
                                else f"Supporting editorial photograph of university students collaborating with laptops in a bright modern lab. "
                                f"Style mood: {style_direction}. Natural lighting, authentic atmosphere, sharp focus, "
                                "zero text, zero watermark, no logos."
                            )
                        )[:500],
                        "search_query": (
                            "smiling university students sunlit modern campus"
                            if index == 0
                            else "university students collaborating in a bright modern classroom"
                        ),
                        "orientation": "landscape",
                        "aspect_ratio": "landscape",
                        "intended_role": (
                            "background"
                            if prefers_bg and index == 0
                            else ("feature" if index == 0 else "supporting")
                        ),
                    }
                    for index, slot in enumerate(target_slots)
                ],
            }

        if content_type.endswith("-design"):
            notes = str(data.get("design_notes") or "").lower()
            is_warm_academic = any(
                kw in notes for kw in ("ấm áp", "warm", "trang trọng", "tân sinh viên")
            )
            dense_back = content_type == "leaflet-design" and _is_dense_leaflet_back(
                data.get("content")
            )
            prefers_bg = data.get("preferred_background_mode") == "photo_background"
            if is_warm_academic:
                palette_tokens = {
                    "primary": "#1E3A5F",
                    "secondary": "#2B6CB0",
                    "accent": "#D97706",
                    "background": "#FAF7F2",
                    "surface": "#FFFFFF",
                    "text": "#1F2937",
                    "muted_text": "#4B5563",
                    "on_primary": "#FFFFFF",
                    "on_accent": "#1F2937",
                    "border": "#E5DDD0",
                    "sunlight": "#F59E0B",
                }
                typography = {
                    "heading_family": "editorial",
                    "body_family": "humanist",
                    "scale": "standard",
                    "heading_weight": "bold",
                    "letter_style": "normal",
                }
                theme_variant = "warm academic navy and amber"
            else:
                palette_tokens = {
                    "primary": "#49318D",
                    "secondary": "#16A89A",
                    "accent": "#F27868",
                    "background": "#F6F2FB",
                    "surface": "#FFFFFF",
                    "text": "#241A3A",
                    "muted_text": "#514668",
                    "on_primary": "#FFFFFF",
                    "on_accent": "#241A3A",
                    "border": "#D9D1E8",
                    "sunlight": "#F8C84A",
                }
                typography = {
                    "heading_family": "neutral",
                    "body_family": "neutral",
                    "scale": "standard",
                    "heading_weight": "bold",
                    "letter_style": "normal",
                }
                theme_variant = "violet, teal and coral"

            image_slots = (
                [s for s in data["required_slots"] if s == "front"] or data["required_slots"][:1]
                if dense_back
                else data["required_slots"][: min(3, len(data["required_slots"]))]
            )
            slot_designs = []
            for slot in data["required_slots"]:
                is_hero = slot in {"cover", "front", "email_header"}
                is_leaflet_back = content_type == "leaflet-design" and slot == "back"
                if is_leaflet_back:
                    slot_designs.append(
                        {
                            "slot": slot,
                            "composition": "editorial",
                            "block_order": ["brand", "eyebrow", "preheader", "heading", "body", "key_points", "cta", "closing"]
                            if dense_back
                            else ["brand", "image", "eyebrow", "preheader", "heading", "body", "key_points", "cta", "closing"],
                            "density": "compact" if dense_back else "balanced",
                            "image_placement": "none" if dense_back else "top",
                            "emphasis": "supporting",
                            "background_style": "editorial_gradient",
                            "background_token": "background",
                            "text_token": "text",
                            "accent_token": "accent",
                        }
                    )
                else:
                    is_leaflet_front = content_type == "leaflet-design" and slot == "front"
                    slot_designs.append(
                        {
                            "slot": slot,
                            "composition": "hero" if is_hero else "cards",
                            "block_order": ["brand", "image", "eyebrow", "preheader", "heading", "body", "key_points", "cta", "closing"],
                            "density": "balanced",
                            "alignment": "center" if is_leaflet_front else "left",
                            "image_placement": (
                                "background"
                                if is_hero and prefers_bg
                                else ("top" if slot in image_slots else "none")
                            ),
                            "emphasis": "primary" if is_hero else "supporting",
                            "background_style": "editorial_gradient" if is_hero else "solid",
                            "background_token": (
                                "background"
                                if is_leaflet_front
                                else ("primary" if is_hero else "surface")
                            ),
                            "text_token": (
                                "text"
                                if is_leaflet_front
                                else ("on_primary" if is_hero else "text")
                            ),
                            "accent_token": (
                                "accent"
                                if is_leaflet_front
                                else ("sunlight" if is_hero else "accent")
                            ),
                        }
                    )
            return {
                "layout_variant": "hero",
                "theme_variant": theme_variant,
                "visual_motif": "campus" if is_warm_academic else "learning",
                "design_summary": (
                    "Bố cục giáo dục có tiêu đề nổi bật, bảng màu nhất quán và nhiều vùng ảnh."
                ),
                "slot_order": data["required_slots"],
                "palette": {"tokens": palette_tokens},
                "typography": typography,
                "image_queries": [
                    {
                        "slot": slot,
                        "query": (
                            "smiling university students sunlit modern campus"
                            if index == 0
                            else "university students collaborating in a bright modern classroom"
                        ),
                    }
                    for index, slot in enumerate(image_slots)
                ],
                "slot_designs": slot_designs,
                "warnings": ["Mock response: layout plan này chưa được AI tạo."],
            }

        if content_type == "sentiment":
            return _mock_sentiment(data["text"])

        if content_type == "comment_reply":
            comment = data["comment_text"].lower()
            facts_text = " ".join(f"{k}: {v}" for k, v in data.get("facts", {}).items())
            is_complaint = any(w in comment for w in ("chưa ai", "lâu quá", "thất vọng", "phiền", "tệ"))
            is_lead = any(
                w in comment
                for w in ("học phí", "học bổng", "đăng ký", "xét tuyển", "ngành", "tư vấn", "open day", "giấy tờ")
            )
            intent = (
                "complaint"
                if is_complaint
                else "registration"
                if "đăng ký" in comment
                else "inquiry"
                if is_lead or "?" in comment
                else "compliment"
                if any(w in comment for w in ("đẹp", "hay", "cảm ơn", "tuyệt"))
                else "other"
            )
            reply = (
                "Cảm ơn bạn đã quan tâm đến Đại học Gia Định! "
                + (f"Thông tin hiện có: {facts_text}. " if facts_text else "")
                + "Bạn nhắn tin cho trường để tư vấn viên hỗ trợ chi tiết nhé."
            )
            if is_complaint:
                reply = (
                    "Nhà trường rất xin lỗi vì để bạn chờ lâu. "
                    "Bạn vui lòng nhắn tin để bộ phận Tuyển sinh liên hệ hỗ trợ bạn ngay nhé."
                )
            return {
                "suggested_reply": reply.strip(),
                "alternate_reply": "Bạn inbox cho Đại học Gia Định để được tư vấn nhanh nhé!",
                "intent": intent,
                "should_create_lead": is_lead,
                "warnings": ["Mock response: gợi ý trả lời này chưa được AI tạo."],
            }

        facts = [f"{label}: {value}" for label, value in data["facts"].items()]
        emphasis = data.get("emphasis") or data["purpose"]
        purpose = data["purpose"]
        audience = data["audience"]

        if content_type == "email":
            return {
                "subject_options": [
                    f"{audience} ơi, cùng khám phá {purpose}",
                    f"{purpose}: {emphasis}",
                ],
                "preheader": f"Thông tin dành cho {audience}",
                "heading": purpose,
                "body": (
                    f"Nhà trường trân trọng mời {audience} tham gia "
                    f"{purpose}. {emphasis}. {' '.join(facts)}"
                ).strip(),
                "key_points": facts,
                "cta_label": "Tìm hiểu thêm",
                "closing": "Nhà trường trân trọng kính mời.",
                "warnings": ["Mock response: nội dung này chưa được AI tạo."],
            }

        if content_type == "brochure":
            details = "\n".join(facts) or "Thông tin sự kiện sẽ được cập nhật."
            slots = data.get("template_slots") or [
                "cover",
                "inside_flap",
                "inside_left",
                "inside_center",
                "inside_right",
                "back",
            ]
            section_content = {
                "cover": (purpose, emphasis),
                "inside_flap": (
                    "Trải nghiệm tại sự kiện",
                    f"{audience} có thể {emphasis.lower()}.",
                ),
                "inside_left": ("Thông tin chính", details),
                "inside_center": ("Ngành học", data.get("industry") or purpose),
                "inside_right": ("Đăng ký tham gia", "Tìm hiểu thêm với Đại học Gia Định."),
                "back": ("Đại học Gia Định", details),
            }
            return {
                "sections": [
                    {
                        "slot": slot,
                        "heading": section_content.get(
                            slot, ("Thông tin Open Day", details)
                        )[0],
                        "body": section_content.get(
                            slot, ("Thông tin Open Day", details)
                        )[1],
                    }
                    for slot in slots
                ],
                "warnings": ["Mock response: nội dung này chưa được AI tạo."],
            }

        if content_type == "leaflet":
            details = "\n".join(facts) or "Thông tin sự kiện sẽ được cập nhật."
            slots = data.get("template_slots") or ["front", "back"]
            return {
                "front": {
                    "slot": slots[0] if len(slots) > 0 else "front",
                    "heading": purpose,
                    "body": emphasis,
                },
                "back": {
                    "slot": slots[1] if len(slots) > 1 else "back",
                    "heading": "Thông tin sự kiện",
                    "body": f"{details}\nNội dung: {emphasis}",
                },
                "warnings": ["Mock response: nội dung này chưa được AI tạo."],
            }

        if content_type == "article":
            details = "\n".join(f"• {item}" for item in facts)
            channels = data.get("channels") or ["fb", "zalo"]
            hashtags = ["#GDU", "#DaiHocGiaDinh", "#TuyenSinh"]
            return {
                "versions": [
                    {
                        "channel": channel,
                        "title": f"{purpose} dành cho {audience}",
                        "caption": (
                            f"{purpose}: {emphasis}\n"
                            + (f"{details}\n" if details else "")
                            + f"Dành cho {audience}."
                        ).strip(),
                        "hashtags": hashtags if channel != "zalo" else [],
                        "cta": "Đăng ký tham gia ngay",
                    }
                    for channel in channels
                ],
                "warnings": ["Mock response: nội dung này chưa được AI tạo."],
            }

        if content_type == "poster":
            return {
                "headline": purpose,
                "subheadline": f"{emphasis} — Dành cho {audience}",
                "bullet_points": facts[:5] or [f"Đối tượng: {audience}"],
                "cta_label": "Đăng ký ngay",
                "footer_note": "Trường Đại học Gia Định",
                "visual_direction": (
                    f"Bố cục poster hiện đại kích thước {data.get('size', '1080x1080')}, "
                    "tiêu đề nổi bật ở phần trên và cụm thông tin ngắn gọn ở giữa."
                ),
                "size": data.get("size", "1080x1080"),
                "warnings": ["Mock response: nội dung này chưa được AI tạo."],
            }

        if content_type == "video":
            total = int(data.get("duration_seconds", 30))
            d1 = max(2, min(6, total // 5))
            d3 = max(2, min(6, total // 5))
            d2 = max(2, total - d1 - d3)
            facts_line = ". ".join(facts) if facts else emphasis
            return {
                "title": f"{purpose} — {audience}",
                "hook": f"{audience} ơi, đừng bỏ lỡ {purpose}!",
                "aspect_ratio": data.get("aspect_ratio", "9:16"),
                "total_duration_seconds": total,
                "scenes": [
                    {
                        "order": 1,
                        "duration_seconds": d1,
                        "visual": "Cảnh mở đầu năng động tại khuôn viên Đại học Gia Định.",
                        "voiceover": f"{audience} ơi, cùng khám phá {purpose} ngay hôm nay!",
                        "on_screen_text": purpose,
                    },
                    {
                        "order": 2,
                        "duration_seconds": d2,
                        "visual": "Cắt nhanh các hoạt động trải nghiệm và thông tin chính.",
                        "voiceover": f"{emphasis}. {facts_line}",
                        "on_screen_text": emphasis,
                    },
                    {
                        "order": 3,
                        "duration_seconds": d3,
                        "visual": "Khung hình kết với logo GDU và nút kêu gọi hành động.",
                        "voiceover": "Đăng ký ngay để giữ chỗ cùng Đại học Gia Định!",
                        "on_screen_text": "Đăng ký ngay",
                    },
                ],
                "cta": "Đăng ký ngay qua đường dẫn bên dưới",
                "caption": f"{purpose} dành cho {audience}. {emphasis}.",
                "hashtags": ["#GDU", "#DaiHocGiaDinh", "#Video"],
                "warnings": ["Mock response: kịch bản video này chưa được AI tạo."],
            }

        raise ValueError(f"Unsupported content type: {content_type}")

    async def review_visual(
        self,
        prompt: str,
        request: BaseModel,
        screenshot: bytes,
    ) -> dict[str, Any]:
        return {
            "score": 8,
            "passed": True,
            "issues": [],
            "recommendations": [],
        }
