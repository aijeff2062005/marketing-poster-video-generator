import unittest

from campaign.schemas.design import DesignGenerationRequest, DesignPlan
from campaign.services.design_generation import DesignGenerationService
from campaign.services.design_renderer import _brand, render_design
from campaign.services.image_search import UnsplashImageSearch
from campaign.services.prompt_loader import load_design_prompt, load_visual_review_prompt
from campaign.services.style_library import choose_default_style_id, list_style_ids


PALETTE = {
    "primary": "#18304A",
    "secondary": "#2E7779",
    "accent": "#F4B73F",
    "background": "#F4F6F8",
    "surface": "#FFFFFF",
    "text": "#19232D",
    "muted_text": "#4C5A66",
    "on_primary": "#FFFFFF",
    "on_accent": "#19232D",
    "border": "#D4DCE3",
}


class DesignPlanningTests(unittest.TestCase):
    def test_format_prompts_load_distinct_knowledge(self):
        email = load_design_prompt("email")
        brochure = load_design_prompt("brochure")
        leaflet = load_design_prompt("leaflet")
        self.assertIn("Email Marketing Design Knowledge", email)
        self.assertIn("Brochure Design Knowledge", brochure)
        self.assertIn("Leaflet Design Knowledge", leaflet)

    def test_missing_image_query_is_derived_from_its_own_slot(self):
        result = {
            "layout_variant": "editorial",
            "theme_variant": "test campaign",
            "visual_motif": "learning",
            "design_summary": "Two sides with distinct roles.",
            "slot_order": ["front", "back"],
            "palette": {"tokens": PALETTE},
            "slot_designs": [
                {
                    "slot": "front",
                    "composition": "hero",
                    "block_order": ["brand", "heading", "image", "body", "cta"],
                    "image_placement": "top",
                    "image_ratio": "landscape",
                },
                {
                    "slot": "back",
                    "composition": "timeline",
                    "block_order": ["heading", "image", "body", "key_points"],
                    "image_placement": "side",
                    "image_ratio": "portrait",
                },
            ],
            "image_queries": [
                {
                    "slot": "front",
                    "query": "university students computer science lab",
                    "orientation": "landscape",
                    "aspect_ratio": "landscape",
                }
            ],
        }
        content = {
            "front": {"heading": "Open Day ngành công nghệ", "body": "Trải nghiệm học tập."},
            "back": {"heading": "Giao lưu giảng viên", "body": "Tìm hiểu ngành học."},
        }
        normalized, _ = DesignGenerationService._normalize_plan(
            result, ["front", "back"], "leaflet", content
        )
        plan = DesignPlan.model_validate(normalized)
        back_query = next(item for item in plan.image_queries if item.slot == "back")
        self.assertIn("Giao lưu giảng viên", back_query.query)
        self.assertEqual(back_query.aspect_ratio, "portrait")

    def test_technical_slot_names_are_not_visible_print_labels(self):
        result = {
            "layout_variant": "editorial",
            "theme_variant": "test campaign",
            "visual_motif": "learning",
            "design_summary": "Two sides with distinct roles.",
            "slot_order": ["front", "back"],
            "palette": {"tokens": PALETTE},
            "slot_designs": [
                {"slot": "front", "composition": "hero", "block_order": ["heading", "body"]},
                {"slot": "back", "composition": "editorial", "block_order": ["heading", "body"]},
            ],
        }
        normalized, _ = DesignGenerationService._normalize_plan(
            result,
            ["front", "back"],
            "leaflet",
            {
                "front": {"heading": "Lời mời", "body": "Cùng tham gia."},
                "back": {"heading": "Thông tin", "body": "Thời gian và địa điểm."},
            },
        )
        plan = DesignPlan.model_validate(normalized)
        html = render_design("leaflet", {
            "front": {"heading": "Lời mời", "body": "Cùng tham gia."},
            "back": {"heading": "Thông tin", "body": "Thời gian và địa điểm."},
        }, plan, design_id="test-design", preview_token="test-token-which-is-long-enough")
        self.assertNotIn(">FRONT<", html)
        self.assertNotIn(">BACK<", html)
        self.assertIn("Lời mời", html)
        body = html[html.rfind("</style>") + len("</style>"):]
        self.assertLess(body.index("design-block-brand"), body.index("design-block-heading"))

    def test_vietnamese_image_queries_become_compact_english_search_terms(self):
        query = UnsplashImageSearch._normalize_query(
            "Open Day Ngành Công Nghệ Thông Tin Cơ hội dành cho học sinh lớp 12"
        )
        self.assertIn("computer science", query)
        self.assertIn("high school students", query)
        self.assertLessEqual(len(query.split()), 8)

    def test_visual_review_checks_unbalanced_page_whitespace(self):
        prompt = load_visual_review_prompt()
        self.assertIn("each physical panel/page independently", prompt)
        self.assertIn("Do not treat whitespace as intentional solely", prompt)

    def test_eyebrow_strips_internal_slot_names_and_wires_information_style(self):
        result = {
            "layout_variant": "editorial",
            "theme_variant": "test campaign",
            "visual_motif": "learning",
            "design_summary": "Two sides with structured information.",
            "slot_order": ["front", "back"],
            "palette": {"tokens": PALETTE},
            "slot_designs": [
                {
                    "slot": "front",
                    "composition": "hero",
                    "block_order": ["brand", "eyebrow", "heading", "body", "cta"],
                    "image_placement": "background",
                },
                {
                    "slot": "back",
                    "composition": "editorial",
                    "block_order": ["eyebrow", "heading", "body", "key_points"],
                    "information_style": "numbered",
                },
            ],
        }
        content = {
            "front": {"eyebrow": "FRONT", "heading": "Lời mời", "body": "Cùng tham gia."},
            "back": {
                "eyebrow": "inside_left",
                "heading": "Thông tin",
                "body": "Lịch trình cụ thể.",
                "key_points": ["08:00 Đón khách", "09:00 Tham quan"],
            },
            "cta_label": "Đăng ký",
        }
        normalized, _ = DesignGenerationService._normalize_plan(
            result, ["front", "back"], "leaflet", content
        )
        plan = DesignPlan.model_validate(normalized)
        html = render_design(
            "leaflet",
            content,
            plan,
            design_id="test-design",
            preview_token="test-token-which-is-long-enough",
        )
        self.assertNotIn(">FRONT<", html)
        self.assertNotIn(">inside_left<", html)
        self.assertIn("info-numbered", html)

    def test_new_vector_styles_hexagon_and_two_tier_icon_points_render(self):
        partial_palette = dict(PALETTE)
        partial_palette["primary"] = "#065F46"
        partial_palette["accent"] = "#F59E0B"
        del partial_palette["border"]  # trigger smart partial merge instead of wiping palette
        result = {
            "layout_variant": "editorial",
            "theme_variant": "fresh emerald",
            "visual_motif": "learning",
            "design_summary": "Diverse vector styles with hexagon and icon points.",
            "slot_order": ["front", "back"],
            "palette": {"tokens": partial_palette},
            "slot_designs": [
                {
                    "slot": "front",
                    "composition": "hero",
                    "block_order": ["brand", "heading", "image", "body", "cta"],
                    "image_placement": "center",
                    "image_shape": "hexagon",
                    "background_style": "diagonal_prism",
                },
                {
                    "slot": "back",
                    "composition": "editorial",
                    "block_order": ["heading", "body", "key_points"],
                    "background_style": "swiss_grid",
                    "information_style": "plain",
                },
            ],
        }
        content = {
            "front": {"heading": "Ngày hội", "body": "Khám phá ngành học."},
            "back": {
                "heading": "Thông tin",
                "body": "Chi tiết sự kiện.",
                "key_points": [
                    "Thời gian: 08:00 - 15:30",
                    "Học bổng: Miễn phí tham dự",
                ],
            },
            "cta_label": "Đăng ký",
        }
        normalized, _ = DesignGenerationService._normalize_plan(
            result, ["front", "back"], "leaflet", content
        )
        plan = DesignPlan.model_validate(normalized)
        # Smart palette preservation kept #065F46 instead of wiping to DEFAULT_PALETTE
        self.assertEqual(plan.palette.tokens["primary"], "#065F46")
        html = render_design(
            "leaflet",
            content,
            plan,
            design_id="test-design-2",
            preview_token="test-token-which-is-long-enough",
        )
        self.assertIn("bg-diagonal_prism", html)
        self.assertIn("bg-swiss_grid", html)
        self.assertIn("image-shape-hexagon", html)
        self.assertIn("kp-title", html)
        self.assertIn("kp-desc", html)

    def test_style_library_lists_expected_formats(self):
        self.assertEqual(len(list_style_ids("brochure")), 9)
        self.assertEqual(len(list_style_ids("leaflet")), 10)
        self.assertEqual(len(list_style_ids("email")), 6)

    def test_design_prompt_injects_style_catalog_and_selected_style(self):
        leaflet_prompt = load_design_prompt("leaflet")
        self.assertIn("# Available Style Library References (leaflet)", leaflet_prompt)

        brochure_prompt = load_design_prompt("brochure", style_id="trifold-fnb-geometric")
        self.assertIn("# Selected Style Reference (trifold-fnb-geometric)", brochure_prompt)
        self.assertIn("#E67E22", brochure_prompt)

    def test_invalid_or_traversal_style_id_raises_value_error(self):
        with self.assertRaises(ValueError):
            load_design_prompt("brochure", style_id="non-existent-style")
        with self.assertRaises(ValueError):
            load_design_prompt("brochure", style_id="../secret")

    def test_design_request_accepts_optional_style_id(self):
        req = DesignGenerationRequest(content_id="0" * 36, style_id="eco-double-wave")
        self.assertEqual(req.style_id, "eco-double-wave")

    def test_brand_renders_real_gdu_logo_data_uri(self):
        light_logo = _brand(dark_background=False)
        dark_logo = _brand(dark_background=True)
        self.assertIn("brand-logo", light_logo)
        self.assertIn("data:image/png;base64,", light_logo)
        self.assertIn("data:image/png;base64,", dark_logo)
        self.assertNotEqual(light_logo, dark_logo)

    def test_render_design_applies_style_library_skins(self):
        leaflet_content = {
            "front": {"heading": "Ngày hội xanh", "body": "Cùng hành động."},
            "back": {"heading": "Thông tin", "body": "Chi tiết sự kiện."},
        }
        leaflet_plan_raw = {
            "layout_variant": "editorial",
            "theme_variant": "eco test",
            "visual_motif": "community",
            "design_summary": "Two-sided eco leaflet.",
            "slot_order": ["front", "back"],
            "palette": {"tokens": PALETTE},
            "slot_designs": [
                {"slot": "front", "composition": "hero", "block_order": ["brand", "heading", "body"]},
                {"slot": "back", "composition": "editorial", "block_order": ["brand", "heading", "body"]},
            ],
        }
        norm_lf, _ = DesignGenerationService._normalize_plan(
            leaflet_plan_raw, ["front", "back"], "leaflet", leaflet_content
        )
        lf_plan = DesignPlan.model_validate(norm_lf)

        eco_html = render_design(
            "leaflet", leaflet_content, lf_plan,
            design_id="d1", preview_token="t" * 24, style_id="eco-double-wave",
        )
        self.assertIn("style-eco-double-wave", eco_html)
        self.assertNotIn("tech-honeycomb", eco_html)
        self.assertIn("data:image/png;base64,", eco_html)

        swiss_html = render_design(
            "leaflet", leaflet_content, lf_plan,
            design_id="d2", preview_token="t" * 24, style_id="swiss-promo-grid",
        )
        self.assertIn("style-swiss-promo-grid", swiss_html)

        brochure_slots = ["back", "inside_flap", "cover", "inside_left", "inside_center", "inside_right"]
        brochure_content = {
            "sections": [
                {"slot": s, "heading": f"H-{s}", "body": "Nội dung."} for s in brochure_slots
            ]
        }
        brochure_raw = {
            "layout_variant": "editorial",
            "theme_variant": "corp ribbon",
            "visual_motif": "campus",
            "design_summary": "Tri-fold corporate ribbon brochure.",
            "slot_order": brochure_slots,
            "palette": {"tokens": PALETTE},
            "slot_designs": [
                {"slot": s, "composition": "editorial", "block_order": ["heading", "body"]}
                for s in brochure_slots
            ],
        }
        norm_br, _ = DesignGenerationService._normalize_plan(
            brochure_raw, brochure_slots, "brochure", brochure_content
        )
        br_plan = DesignPlan.model_validate(norm_br)
        ribbon_html = render_design(
            "brochure", brochure_content, br_plan,
            design_id="d3", preview_token="t" * 24, style_id="trifold-corporate-ribbon",
        )
        self.assertIn("style-trifold-corporate-ribbon", ribbon_html)

    def test_choose_default_style_id_matches_campaign_domain(self):
        self.assertIn(
            choose_default_style_id(
                "leaflet",
                {"front": {"heading": "Workshop Thực chiến: AI Prompt & API Service"}},
            ),
            {
                "vibrant-minimal-contrast",
                "neo-pop-youthful",
                "bold-typo-poster",
                "minimalist-bento-card",
                "swiss-promo-grid",
            },
        )
        self.assertIn(
            choose_default_style_id(
                "leaflet",
                {"front": {"heading": "Flash Sale giảm giá 50% học bổng sớm"}},
            ),
            {"swiss-promo-grid", "vibrant-minimal-contrast", "bold-typo-poster"},
        )
        eco = choose_default_style_id(
            "leaflet",
            {"front": {"heading": "Chiến dịch môi trường xanh bền vững"}},
            variation_seed="abc123",
        )
        self.assertIn(eco, {"eco-double-wave", "nature-concentric-arc", "nature-minimal-curve"})
        self.assertIn(
            choose_default_style_id(
                "brochure",
                {"sections": [{"heading": "Nền tảng AI CRM thế hệ mới"}]},
            ),
            {
                "modern-tech-gradient",
                "infographic-data-trifold",
                "phygital-qr-minimal-trifold",
                "vibrant-colorblock-trifold",
            },
        )

    def test_normalize_plan_handles_auto_and_override_style_id(self):
        content = {
            "front": {"heading": "Workshop AI Prompt Lab", "body": "Thực hành API."},
            "back": {"heading": "Thông tin", "body": "Đăng ký sớm."},
        }
        base = {
            "layout_variant": "editorial",
            "theme_variant": "ai workshop",
            "visual_motif": "technology",
            "design_summary": "Workshop leaflet design.",
            "slot_order": ["front", "back"],
            "palette": {"tokens": PALETTE},
            "slot_designs": [
                {"slot": "front", "composition": "hero", "block_order": ["heading", "body"]},
                {"slot": "back", "composition": "editorial", "block_order": ["heading", "body"]},
            ],
        }
        # 1) Missing style_id -> auto-selected by domain
        norm_auto, _ = DesignGenerationService._normalize_plan(
            base, ["front", "back"], "leaflet", content
        )
        self.assertIn(
            norm_auto["style_id"],
            {
                "vibrant-minimal-contrast",
                "neo-pop-youthful",
                "bold-typo-poster",
                "minimalist-bento-card",
                "swiss-promo-grid",
            },
        )

        # 2) Valid AI-chosen style_id -> preserved when unused
        norm_ai, _ = DesignGenerationService._normalize_plan(
            {**base, "style_id": "swiss-promo-grid"},
            ["front", "back"], "leaflet", content,
        )
        self.assertEqual(norm_ai["style_id"], "swiss-promo-grid")

        # 3) Repeated AI-chosen style_id -> rotated away automatically
        norm_rotated, _ = DesignGenerationService._normalize_plan(
            {**base, "style_id": "minimalist-bento-card"},
            ["front", "back"], "leaflet", content,
            recent_style_ids={"minimalist-bento-card"},
        )
        self.assertNotEqual(norm_rotated["style_id"], "minimalist-bento-card")

        # 4) Explicit user requested_style_id -> always wins even if recently used
        norm_override, _ = DesignGenerationService._normalize_plan(
            {**base, "style_id": "swiss-promo-grid"},
            ["front", "back"], "leaflet", content,
            requested_style_id="nature-concentric-arc",
            recent_style_ids={"nature-concentric-arc"},
        )
        self.assertEqual(norm_override["style_id"], "nature-concentric-arc")

    def test_generate_ai_image_supports_new_gemini_env_and_chat_fallback(self):
        import asyncio
        from dataclasses import replace
        from unittest.mock import AsyncMock, MagicMock, patch
        import httpx
        from campaign.services import image_search as image_search_mod

        fake_settings = replace(
            image_search_mod.settings,
            image_image_model="gemini-3.1-flash-image",
            image_llm_base_url="https://litellm.imespro.ai",
            image_llm_api_key="sk-image-test",
            image_generation_timeout_sec=300.0,
            image_gen_model="",
            llm_gate_base_url="https://old-host/v1",
            llm_gate_api_key="sk-old-test",
        )
        ok_resp = MagicMock()
        ok_resp.raise_for_status.return_value = None
        ok_resp.json.return_value = {"data": [{"b64_json": "QUJD"}]}

        fake_client = MagicMock()
        fake_client.post = AsyncMock(return_value=ok_resp)

        with patch.object(image_search_mod, "settings", fake_settings), patch.object(
            image_search_mod, "get_http_client", return_value=fake_client
        ):
            img = asyncio.run(
                UnsplashImageSearch._generate_ai_image(
                    "modern university workshop", orientation="portrait"
                )
            )
        self.assertIsNotNone(img)
        self.assertTrue(img.is_ai_generated)
        self.assertEqual(img.url, "data:image/png;base64,QUJD")
        args, kwargs = fake_client.post.call_args
        self.assertEqual(args[0], "https://litellm.imespro.ai/v1/images/generations")
        self.assertEqual(kwargs["json"]["model"], "gemini-3.1-flash-image")
        self.assertEqual(kwargs["headers"]["Authorization"], "Bearer sk-image-test")
        self.assertEqual(kwargs["timeout"], 300.0)

        # Fallback to legacy IMAGE_GEN_MODEL + LLM_GATE_*
        legacy_settings = replace(
            fake_settings,
            image_image_model="",
            image_llm_base_url="",
            image_llm_api_key="",
            image_gen_model="legacy-img-model",
            llm_gate_base_url="https://old-host/v1",
            llm_gate_api_key="sk-old-test",
        )
        fake_client.post = AsyncMock(return_value=ok_resp)
        with patch.object(image_search_mod, "settings", legacy_settings), patch.object(
            image_search_mod, "get_http_client", return_value=fake_client
        ):
            img_legacy = asyncio.run(
                UnsplashImageSearch._generate_ai_image(
                    "campus life", orientation="landscape"
                )
            )
        self.assertIsNotNone(img_legacy)
        args, kwargs = fake_client.post.call_args
        self.assertEqual(args[0], "https://old-host/v1/images/generations")
        self.assertEqual(kwargs["json"]["model"], "legacy-img-model")
        self.assertEqual(kwargs["headers"]["Authorization"], "Bearer sk-old-test")

        # Fallback to /v1/chat/completions when /images/generations returns HTTP 404
        req = httpx.Request("POST", "https://litellm.imespro.ai/v1/images/generations")
        err_resp = httpx.Response(404, request=req, text="not found")
        first_call = MagicMock()
        first_call.raise_for_status.side_effect = httpx.HTTPStatusError(
            "404", request=req, response=err_resp
        )
        chat_resp = MagicMock()
        chat_resp.raise_for_status.return_value = None
        chat_resp.json.return_value = {
            "choices": [
                {
                    "message": {
                        "images": [
                            {"image_url": {"url": "data:image/jpeg;base64,R0lG"}}
                        ]
                    }
                }
            ]
        }
        fake_client.post = AsyncMock(side_effect=[first_call, chat_resp])
        with patch.object(image_search_mod, "settings", fake_settings), patch.object(
            image_search_mod, "get_http_client", return_value=fake_client
        ):
            img_chat = asyncio.run(
                UnsplashImageSearch._generate_ai_image(
                    "students coding", orientation="square"
                )
            )
        self.assertIsNotNone(img_chat)
        self.assertEqual(img_chat.url, "data:image/jpeg;base64,R0lG")
        self.assertEqual(
            fake_client.post.call_args_list[1].args[0],
            "https://litellm.imespro.ai/v1/chat/completions",
        )

    def test_renderer_skin_uses_palette_tokens_and_responsive_scale(self):
        from campaign.services.renderer.css import BASE_CSS

        # 1. style-minimalist-bento-card uses palette tokens instead of hardcoded light hexes
        bento_start = BASE_CSS.index(".preview-shell.style-minimalist-bento-card .leaflet-spread")
        bento_end = BASE_CSS.index(".preview-shell.style-editorial-storytelling")
        bento_css = BASE_CSS[bento_start:bento_end]
        self.assertIn("var(--palette-surface)", bento_css)
        self.assertIn("var(--palette-border)", bento_css)
        self.assertNotIn("#FFFFFF", bento_css)
        self.assertNotIn("#F2F4F7", bento_css)

        # 2. Leaflet and brochure typography uses --type-scale-factor rather than vw
        self.assertIn("--type-scale-factor: 0.9;", BASE_CSS)
        self.assertIn("--type-scale-factor: 1;", BASE_CSS)
        self.assertIn("--type-scale-factor: 1.12;", BASE_CSS)
        for selector in (
            ".brochure-panel .design-block-heading",
            ".brochure-panel .emphasis-primary .design-block-heading",
            ".leaflet-page .design-block-heading",
            ".leaflet-page .emphasis-primary .design-block-heading",
            ".leaflet-page .density-compact .design-block-heading",
        ):
            pos = BASE_CSS.index(selector)
            block = BASE_CSS[pos : BASE_CSS.index("}", pos)]
            self.assertIn("var(--type-scale-factor", block)
            self.assertNotIn("vw", block)

        # 3. Dead email canvas CSS removed from BASE_CSS
        self.assertNotIn(".email-canvas", BASE_CSS)
        self.assertNotIn(".email-card", BASE_CSS)

        # 4. Rendering a dark-palette leaflet with minimalist-bento-card includes logo & tokens
        dark_palette = {
            "primary": "#06B6D4",
            "secondary": "#38BDF8",
            "accent": "#22D3EE",
            "background": "#0B1120",
            "surface": "#131D31",
            "text": "#F1F5F9",
            "muted_text": "#94A3B8",
            "on_primary": "#04131D",
            "on_accent": "#04131D",
            "border": "#1E293B",
        }
        content = {
            "front": {"heading": "AI Prompt Lab 2027", "body": "Thực hành API & LLM."},
            "back": {"heading": "Thông tin tham dự", "body": "Đăng ký trực tuyến."},
            "cta_label": "Đăng ký ngay",
        }
        raw_plan = {
            "layout_variant": "hero",
            "theme_variant": "dark_modern",
            "visual_motif": "technology",
            "design_summary": "Dark modern bento leaflet.",
            "slot_order": ["front", "back"],
            "palette": {"tokens": dark_palette},
            "typography": {"scale": "expressive"},
            "slot_designs": [
                {"slot": "front", "composition": "hero", "block_order": ["brand", "heading", "body", "cta"]},
                {"slot": "back", "composition": "editorial", "block_order": ["brand", "heading", "body"]},
            ],
        }
        norm, _ = DesignGenerationService._normalize_plan(raw_plan, ["front", "back"], "leaflet", content)
        plan = DesignPlan.model_validate(norm)
        html = render_design(
            "leaflet",
            content,
            plan,
            design_id="bento-dark-1",
            preview_token="t" * 24,
            style_id="minimalist-bento-card",
        )
        self.assertIn("style-minimalist-bento-card", html)
        self.assertIn("data:image/png;base64,", html)
        self.assertIn("--palette-surface:#131D31", html)
        self.assertIn("--palette-text:#F1F5F9", html)

    def test_email_renderer_supports_four_distinct_styles(self):
        from campaign.services.email_renderer import render_email_html

        content = {
            "subject_options": ["Thông báo học bổng 2027"],
            "preheader": "Đăng ký nhận học bổng sớm tại Đại học Gia Định",
            "heading": "Chạm Tay Vào Tương Lai Tại GDU",
            "body": "Đoạn mở đầu giới thiệu chương trình học bổng năm 2027.\nĐoạn thứ hai hướng dẫn chi tiết hồ sơ xét tuyển.",
            "key_points": [
                "Học bổng lên đến 100% học phí học kỳ đầu",
                "Tư vấn 1-1 cùng giảng viên chuyên ngành",
                "Tham quan phòng lab hiện đại tại cơ sở chính",
            ],
            "cta_label": "Đăng ký ngay",
            "closing": "Trân trọng, Phòng Tuyển sinh Đại học Gia Định.",
        }
        palette = {
            "primary": "#0F172A",
            "secondary": "#1E293B",
            "accent": "#B91C1C",
            "background": "#F4F5F7",
            "surface": "#FFFFFF",
            "text": "#111827",
            "muted_text": "#4B5563",
            "on_primary": "#FFFFFF",
            "on_accent": "#FFFFFF",
            "border": "#E5E7EB",
        }
        raw_plan = {
            "layout_variant": "editorial",
            "theme_variant": "clean_light",
            "visual_motif": "education",
            "design_summary": "Email test plan.",
            "slot_order": ["email_header", "email_body", "key_points", "cta"],
            "palette": {"tokens": palette},
            "typography": {"scale": "balanced"},
            "slot_designs": [
                {"slot": "email_header", "composition": "hero", "block_order": ["brand", "heading"]},
                {"slot": "email_body", "composition": "editorial", "block_order": ["body"]},
                {"slot": "key_points", "composition": "cards", "block_order": ["list"]},
                {"slot": "cta", "composition": "cta", "block_order": ["cta"]},
            ],
        }
        norm, _ = DesignGenerationService._normalize_plan(
            raw_plan,
            ["email_header", "email_body", "key_points", "cta"],
            "email",
            content,
        )
        plan = DesignPlan.model_validate(norm)

        styles = (
            "promo-inverted-pyramid",
            "editorial-newsletter",
            "modular-card-ecommerce",
            "saas-product-launch",
            "dark-mode-native",
            "zigzag-story-email",
        )
        outputs = {}
        for style_id in styles:
            html, warnings = render_email_html(content, plan, {}, style_id=style_id)
            self.assertIn(f'data-email-style="{style_id}"', html)
            self.assertIn("{{link_cta}}", html)
            self.assertIn("{{link_huy}}", html)
            self.assertIn("data:image/png;base64,", html)
            self.assertFalse(
                any("100 KB" in w for w in warnings),
                f"Unexpected >100KB warning for {style_id}: {warnings}",
            )
            outputs[style_id] = html

        self.assertEqual(len(set(outputs.values())), 6)
        self.assertIn("text-align:center", outputs["promo-inverted-pyramid"])
        self.assertIn("Georgia", outputs["editorial-newsletter"])
        self.assertIn('width="50%"', outputs["modular-card-ecommerce"])
        self.assertIn("&#10003;", outputs["saas-product-launch"])
        self.assertIn("#121212", outputs["dark-mode-native"])
        self.assertIn("DARK MODE", outputs["dark-mode-native"])
        self.assertIn("BƯỚC 01", outputs["zigzag-story-email"])
        self.assertIn("text-align:right", outputs["zigzag-story-email"])

    def test_artifact_store_list_recent_designs_orders_newest_first(self):
        import tempfile
        from pathlib import Path
        from campaign.services.artifact_store import ArtifactStore

        with tempfile.TemporaryDirectory() as tmpdir:
            store = ArtifactStore(str(Path(tmpdir) / "test.sqlite3"))
            store.save_content("cid-1", "leaflet", {"front": {"heading": "A"}, "back": {"heading": "B"}})
            store.save_design(
                design_id="d-1",
                content_id="cid-1",
                format="leaflet",
                plan={"style_id": "nature-minimal-curve", "layout_variant": "hero"},
                html="<html>1</html>",
                provider="mock",
            )
            store.save_design(
                design_id="d-2",
                content_id="cid-1",
                format="leaflet",
                plan={"style_id": "minimalist-bento-card", "layout_variant": "cards"},
                html="<html>2</html>",
                provider="mock",
            )
            recent = store.list_recent_designs("cid-1", "leaflet", limit=5)
            self.assertEqual(len(recent), 2)
            self.assertEqual(recent[0]["style_id"], "minimalist-bento-card")
            self.assertEqual(recent[1]["style_id"], "nature-minimal-curve")
            self.assertEqual(store.list_recent_designs("cid-1", "brochure", limit=5), [])

    def test_curated_search_skips_excluded_urls(self):
        import tempfile
        from pathlib import Path
        from unittest.mock import patch
        from campaign.services import image_search as image_search_mod
        from campaign.services.image_search import UnsplashImageSearch

        with tempfile.TemporaryDirectory() as tmpdir:
            tmp_path = Path(tmpdir)
            (tmp_path / "campus_students_a.jpg").write_bytes(b"img-a")
            (tmp_path / "campus_students_b.jpg").write_bytes(b"img-b")
            fake_settings = type("S", (), {"curated_assets_dir": str(tmp_path)})()
            with patch.object(image_search_mod, "settings", fake_settings):
                first = UnsplashImageSearch._search_curated_assets("campus students")
                self.assertIsNotNone(first)
                self.assertEqual(first.photo_url, "curated:campus_students_a.jpg")
                second = UnsplashImageSearch._search_curated_assets(
                    "campus students",
                    excluded_urls={first.photo_url},
                )
                self.assertIsNotNone(second)
                self.assertEqual(second.photo_url, "curated:campus_students_b.jpg")
                third = UnsplashImageSearch._search_curated_assets(
                    "campus students",
                    excluded_urls={first.photo_url, second.photo_url},
                )
                self.assertIsNone(third)

    def test_second_render_passes_previous_designs_and_image_prompts(self):
        import asyncio
        import json
        import tempfile
        from pathlib import Path
        from unittest.mock import AsyncMock, patch
        from campaign.services.artifact_store import ArtifactStore
        from campaign.services.image_search import DesignImage

        captured_brief_inputs = []
        captured_design_inputs = []

        class RecordingProvider:
            name = "mock"

            async def generate_json(self, task_name, prompt, payload):
                if task_name.endswith("-image-brief"):
                    captured_brief_inputs.append(payload)
                    return {
                        "style_direction": "Fresh editorial photography",
                        "preferred_background_mode": "vector_style",
                        "image_prompts": [
                            {
                                "slot": "front",
                                "prompt": f"Students studying at angle {len(captured_brief_inputs)}",
                                "search_query": "students campus study",
                                "orientation": "portrait",
                                "aspect_ratio": "portrait",
                                "intended_role": "feature",
                            }
                        ],
                    }
                if task_name.endswith("-design"):
                    captured_design_inputs.append(payload)
                    return {
                        "layout_variant": "hero" if len(captured_design_inputs) == 1 else "split",
                        "theme_variant": "clean_light",
                        "style_id": "nature-minimal-curve" if len(captured_design_inputs) == 1 else "editorial-storytelling",
                        "visual_motif": "learning",
                        "design_summary": "Cohesive test leaflet design.",
                        "slot_order": ["front", "back"],
                        "palette": {
                            "tokens": {
                                "primary": "#0F3D3E",
                                "secondary": "#1B5E63",
                                "accent": "#0F766E",
                                "background": "#F4F7F6",
                                "surface": "#FFFFFF",
                                "text": "#111827",
                                "muted_text": "#4B5563",
                                "on_primary": "#FFFFFF",
                                "on_accent": "#FFFFFF",
                                "border": "#D1D5DB",
                            }
                        },
                        "slot_designs": [
                            {"slot": "front", "composition": "hero", "block_order": ["brand", "heading", "body", "cta"]},
                            {"slot": "back", "composition": "editorial", "block_order": ["brand", "heading", "body"]},
                        ],
                    }
                return {"score": 9, "passed": True, "issues": [], "recommendations": []}

        with tempfile.TemporaryDirectory() as tmpdir:
            store = ArtifactStore(str(Path(tmpdir) / "history.sqlite3"))
            content_id = "11111111-1111-1111-1111-111111111111"
            store.save_content(
                content_id,
                "leaflet",
                {
                    "front": {"heading": "Open Day 2027", "body": "Khám phá GDU."},
                    "back": {"heading": "Thông tin", "body": "371 Nguyễn Kiệm."},
                    "cta_label": "Đăng ký",
                },
            )
            fake_img = DesignImage(
                url="data:image/png;base64,QUJDREVGRw==",
                photographer="AI Illustration",
                photographer_url="#",
                photo_url="curated:open_day_1.jpg",
                width=512,
                height=512,
                is_ai_generated=True,
            )
            service = DesignGenerationService(RecordingProvider(), store)
            with patch(
                "campaign.services.image_search.UnsplashImageSearch.search",
                new=AsyncMock(return_value=fake_img),
            ), patch(
                "campaign.services.design_generation.review_preview",
                new=AsyncMock(return_value=type("R", (), {"passed": True, "score": 9, "issues": [], "recommendations": []})()),
            ):
                asyncio.run(service.generate("leaflet", content_id, None))
                asyncio.run(service.generate("leaflet", content_id, None))

            self.assertEqual(len(captured_brief_inputs), 2)
            self.assertEqual(captured_brief_inputs[0].previous_image_prompts, [])
            self.assertTrue(captured_brief_inputs[1].variation_seed)
            self.assertIn("Students studying at angle 1", captured_brief_inputs[1].previous_image_prompts)

            self.assertEqual(len(captured_design_inputs), 2)
            self.assertEqual(captured_design_inputs[0].previous_designs, [])
            self.assertEqual(len(captured_design_inputs[1].previous_designs), 1)
            self.assertEqual(
                captured_design_inputs[1].previous_designs[0]["style_id"],
                "nature-minimal-curve",
            )

            saved = store.list_recent_designs(content_id, "leaflet", limit=5)
            self.assertEqual(len(saved), 2)
            saved_json = json.dumps(saved)
            self.assertNotIn("QUJDREVGRw==", saved_json)
            self.assertIn("curated:open_day_1.jpg", saved_json)

    def test_style_presets_cover_all_print_styles_and_inject_into_catalog(self):
        from campaign.services.style_library import (
            STYLE_PRESETS,
            build_style_catalog_summary,
            build_style_reference_block,
            list_style_ids,
        )

        for fmt in ("leaflet", "brochure"):
            ids = set(list_style_ids(fmt))
            self.assertTrue(ids)
            self.assertEqual(set(STYLE_PRESETS[fmt].keys()), ids)
            catalog = build_style_catalog_summary(fmt)
            self.assertIn("[preset:", catalog)
            self.assertIn("background_style=", catalog)
            self.assertIn("image_shape=", catalog)
            if fmt == "brochure":
                self.assertIn("spread_style=", catalog)

        ref_block = build_style_reference_block("leaflet", "swiss-promo-grid")
        self.assertIn("System Attributes Preset (swiss-promo-grid)", ref_block)
        self.assertIn("background_style=swiss_grid", ref_block)
        self.assertIn("image_shape=square", ref_block)

        raw_plan = {
            "style_id": "swiss-promo-grid",
            "theme_variant": "bold swiss",
            "visual_motif": "geometric",
            "design_summary": "Swiss grid promo leaflet test.",
            "slot_order": ["front", "back"],
            "palette": {
                "tokens": {
                    "primary": "#111827",
                    "secondary": "#374151",
                    "accent": "#B91C1C",
                    "background": "#F9FAFB",
                    "surface": "#FFFFFF",
                    "text": "#111827",
                    "muted_text": "#4B5563",
                    "on_primary": "#FFFFFF",
                    "on_accent": "#FFFFFF",
                    "border": "#D1D5DB",
                }
            },
            "slot_designs": [
                {"slot": "front", "composition": "split", "block_order": ["brand", "heading", "body", "cta"]},
                {"slot": "back", "composition": "editorial", "block_order": ["brand", "heading", "body"]},
            ],
        }
        norm, _ = DesignGenerationService._normalize_plan(
            raw_plan,
            ["front", "back"],
            "leaflet",
            {"front": {"heading": "Sale"}, "back": {"heading": "Info"}},
        )
        self.assertEqual(norm["layout_variant"], "split")
        self.assertEqual(norm["shape_language"], "angular")
        self.assertEqual(norm["decorative_language"], "geometric")
        self.assertEqual(norm["slot_designs"][0]["background_style"], "swiss_grid")
        self.assertEqual(norm["slot_designs"][0]["image_shape"], "square")

    def test_all_leaflet_and_brochure_styles_have_distinct_svg_backdrops(self):
        from campaign.services.renderer.backdrops import (
            _brochure_style_backdrop_svg,
            _leaflet_style_backdrop_svg,
        )
        from campaign.services.style_library import list_style_ids

        leaflet_ids = list_style_ids("leaflet")
        leaflet_svgs = {}
        for sid in leaflet_ids:
            svg = _leaflet_style_backdrop_svg(sid, "t")
            self.assertIn("<svg", svg, f"Missing SVG for leaflet style {sid}")
            leaflet_svgs[sid] = svg
        self.assertEqual(len(set(leaflet_svgs.values())), len(leaflet_ids))

        brochure_ids = list_style_ids("brochure")
        brochure_svgs = {}
        for sid in brochure_ids:
            svg = _brochure_style_backdrop_svg(sid, "organic_wave", "t")
            self.assertIn("<svg", svg, f"Missing SVG for brochure style {sid}")
            brochure_svgs[sid] = svg
        self.assertEqual(len(set(brochure_svgs.values())), len(brochure_ids))

    def test_brochure_design_normalizes_back_flap_alias(self):
        import asyncio
        import tempfile
        from pathlib import Path
        from unittest.mock import AsyncMock, patch
        from campaign.services.artifact_store import ArtifactStore
        from campaign.providers.mock import MockProvider

        with tempfile.TemporaryDirectory() as tmpdir:
            store = ArtifactStore(str(Path(tmpdir) / "brochure.sqlite3"))
            content_id = "22222222-2222-2222-2222-222222222222"
            store.save_content(
                content_id,
                "brochure",
                {
                    "sections": [
                        {"slot": "cover", "heading": "Cover", "body": "Intro"},
                        {"slot": "inside_left", "heading": "Left", "body": "L"},
                        {"slot": "inside_center", "heading": "Center", "body": "C"},
                        {"slot": "inside_right", "heading": "Right", "body": "R"},
                        {"slot": "back_flap", "heading": "Flap", "body": "Teaser"},
                        {"slot": "back", "heading": "Back", "body": "Contact"},
                    ]
                },
            )
            service = DesignGenerationService(MockProvider(), store)
            with patch(
                "campaign.services.image_search.UnsplashImageSearch.search",
                new=AsyncMock(return_value=None),
            ), patch(
                "campaign.services.design_generation.review_preview",
                new=AsyncMock(
                    return_value=type(
                        "R", (), {"passed": True, "score": 9, "issues": [], "recommendations": []}
                    )()
                ),
            ):
                response = asyncio.run(service.generate("brochure", content_id, None))
            self.assertEqual(response.format, "brochure")
            self.assertEqual(response.content_id, content_id)

    def test_svg_backdrops_keep_mid_page_text_zone_clear_of_opaque_shapes(self):
        import re
        import xml.etree.ElementTree as ET
        from campaign.services.renderer.backdrops import (
            _brochure_style_backdrop_svg,
            _leaflet_style_backdrop_svg,
            _spread_master_svg,
        )
        from campaign.services.style_library import list_style_ids

        def assert_clear(label: str, svg: str) -> None:
            root = ET.fromstring(svg)
            for elem in root.iter():
                tag = elem.tag.split("}")[-1]
                if tag not in {"path", "circle", "polygon"}:
                    continue
                fill = elem.attrib.get("fill", "")
                if fill.startswith("url("):
                    continue
                op = float(elem.attrib.get("opacity", "1.0"))
                if op <= 0.45:
                    continue
                ys: list[float] = []
                if tag == "circle":
                    cy = float(elem.attrib.get("cy", "0"))
                    r = float(elem.attrib.get("r", "0"))
                    ys = [cy - r, cy + r]
                elif tag == "polygon":
                    pts = re.findall(r"(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)", elem.attrib.get("points", ""))
                    ys = [float(y) for _, y in pts]
                elif tag == "path":
                    nums = [float(n) for n in re.findall(r"-?\d+(?:\.\d+)?", elem.attrib.get("d", ""))]
                    ys = nums[1::2]
                in_mid_zone = any(180 < y < 610 for y in ys)
                self.assertFalse(
                    in_mid_zone,
                    f"Opaque {tag} (opacity={op}) enters mid-page text zone in {label}: y={ys}",
                )

        for sid in list_style_ids("leaflet"):
            assert_clear(f"leaflet:{sid}", _leaflet_style_backdrop_svg(sid, "t"))
        for sid in list_style_ids("brochure"):
            assert_clear(f"brochure:{sid}", _brochure_style_backdrop_svg(sid, "organic_wave", "t"))
        for spread_style in ("organic_wave", "diagonal_ribbon", "horizontal_band", "playful_circle", "tech_grid", "editorial_clean"):
            assert_clear(f"spread:{spread_style}", _spread_master_svg(spread_style, "t"))


if __name__ == "__main__":
    unittest.main()
