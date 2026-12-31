import asyncio
import os
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from campaign.core import config
from api.app import app
from campaign.providers.llm_gate import _parse_json_object
from campaign.providers.mock import MockProvider
from campaign.schemas.design import DesignPlan
from campaign.services.artifact_store import ArtifactStore
from campaign.services.content_audit import audit_content_payload
from campaign.services.design_generation import DesignGenerationService
from campaign.services.email_renderer import render_email_html
from campaign.services.image_search import DesignImage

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


def _sample_email_plan() -> DesignPlan:
    return DesignPlan.model_validate(
        {
            "layout_variant": "hero",
            "theme_variant": "navy gold",
            "visual_motif": "campus",
            "design_summary": "Email tuyen sinh sach se, tuong thich email client.",
            "slot_order": ["email_header", "email_body", "key_points", "cta", "closing"],
            "palette": {"tokens": PALETTE},
            "slot_designs": [
                {
                    "slot": slot,
                    "composition": "hero" if slot == "email_header" else "editorial",
                    "block_order": ["brand", "heading", "body", "key_points", "cta", "closing"],
                }
                for slot in ["email_header", "email_body", "key_points", "cta", "closing"]
            ],
        }
    )


class LlmGateParsingTests(unittest.TestCase):
    def test_parse_plain_json_object(self):
        self.assertEqual(_parse_json_object('{"ok": true, "n": 2}'), {"ok": True, "n": 2})

    def test_parse_markdown_fenced_json(self):
        raw = "```json\n{\"sentiment\": \"pos\", \"score\": 9}\n```"
        self.assertEqual(_parse_json_object(raw), {"sentiment": "pos", "score": 9})

    def test_parse_json_with_surrounding_prose(self):
        raw = "Day la ket qua:\n{\"a\": 1, \"b\": \"xin chao\"}\nChuc ban mot ngay tot lanh!"
        self.assertEqual(_parse_json_object(raw), {"a": 1, "b": "xin chao"})


class ContentAuditTests(unittest.TestCase):
    def test_prohibited_terms_word_boundary_and_keys_ignored(self):
        matched, unverified = audit_content_payload(
            payload={"số 1": "Chương trình dành cho số 10 và 15 thí sinh.", "note": "Tốt nhất miền Nam"},
            facts={"chỉ tiêu": "15 thí sinh"},
            prohibited_terms=["số 1", "tốt nhất"],
        )
        self.assertEqual(matched, ["tốt nhất"])
        self.assertEqual(unverified, ["10"])

    def test_unverified_numbers_matches_facts(self):
        matched, unverified = audit_content_payload(
            payload={"body": "Ngày 17/01/2027, học phí 12.500.000đ, hotline 19001234."},
            facts={"Ngày": "17/01/2027", "Học phí": "12.500.000đ"},
            prohibited_terms=[],
        )
        self.assertEqual(matched, [])
        self.assertEqual(unverified, ["19001234"])


class EmailRendererTests(unittest.TestCase):
    def test_email_html_uses_tables_and_inline_css_only(self):
        content = {
            "subject_options": ["Open Day GDU 2027", "Kham pha GDU"],
            "preheader": "Dang ky tham gia ngay",
            "heading": "Ngày hội Open Day 2027",
            "body": "Dòng 1.\nDòng 2.",
            "key_points": ["Thời gian: 08:00 - 16:00", "Địa điểm: Cơ sở chính"],
            "cta_label": "Đăng ký ngay",
            "closing": "Trân trọng kính mời.",
        }
        ai_img = DesignImage(
            url="data:image/png;base64,iVBORw0KGgo=",
            photographer="AI Illustration",
            photographer_url="#",
            photo_url="#",
            is_ai_generated=True,
        )
        html, warnings = render_email_html(content, _sample_email_plan(), {"email_header": ai_img})
        self.assertEqual(warnings, [])
        self.assertIn('role="presentation"', html)
        self.assertIn("{{link_huy}}", html)
        self.assertIn("Hình ảnh minh họa được tạo bằng AI", html)
        self.assertNotIn("var(--", html)
        self.assertNotIn("color-mix(", html)
        self.assertNotIn("<svg", html.lower())
        self.assertNotIn("@import", html)

    def test_email_renderer_warns_above_100kb(self):
        content = {
            "subject_options": ["Big", "Big 2"],
            "heading": "Test",
            "body": "A" * 105000,
        }
        _, warnings = render_email_html(content, _sample_email_plan(), {})
        self.assertTrue(any("100 KB" in w for w in warnings))


class ArtifactStoreTests(unittest.TestCase):
    def test_wal_mode_and_crud_and_cleanup(self):
        with tempfile.TemporaryDirectory() as tmp:
            db_path = str(Path(tmp) / "test.sqlite3")
            store = ArtifactStore(db_path)
            conn = sqlite3.connect(db_path)
            mode = conn.execute("PRAGMA journal_mode").fetchone()[0]
            conn.close()
            self.assertEqual(mode.lower(), "wal")

            cid = "11111111-1111-1111-1111-111111111111"
            store.save_content(cid, "email", {"heading": "Hi"})
            fmt, data = store.get_content(cid)
            self.assertEqual(fmt, "email")
            self.assertEqual(data["heading"], "Hi")

            did = "22222222-2222-2222-2222-222222222222"
            token = store.save_design(
                design_id=did,
                content_id=cid,
                format="email",
                plan={},
                html="<html></html>",
                provider="mock",
            )
            self.assertEqual(store.get_design(did, token)["html"], "<html></html>")
            self.assertEqual(store.cleanup_expired(30), 0)


class DesignCachingAndAiFlagTests(unittest.TestCase):
    def test_image_search_is_cached_across_attempts_and_flags_ai_media(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = ArtifactStore(str(Path(tmp) / "cache.sqlite3"))
            cid = "33333333-3333-3333-3333-333333333333"
            store.save_content(
                cid,
                "leaflet",
                {
                    "front": {"heading": "H", "body": "B"},
                    "back": {"heading": "H2", "body": "B2"},
                    "cta_label": "Go",
                },
            )
            provider = MockProvider()
            service = DesignGenerationService(provider, store)
            fake_ai_img = DesignImage(
                url="https://example.com/ai.png",
                photographer="AI Illustration",
                photographer_url="#",
                photo_url="#",
                is_ai_generated=True,
            )
            search_mock = AsyncMock(return_value=fake_ai_img)
            fail_then_pass = [
                AsyncMock(side_effect=None, return_value=type("R", (), {"passed": False, "score": 5, "issues": ["layout"], "recommendations": ["fix"]})()),
                AsyncMock(side_effect=None, return_value=type("R", (), {"passed": True, "score": 9, "issues": [], "recommendations": []})()),
            ]
            with (
                patch("campaign.services.design_generation.UnsplashImageSearch.search", search_mock),
                patch("campaign.services.design_generation.review_preview", side_effect=[
                    fail_then_pass[0].return_value,
                    fail_then_pass[1].return_value,
                ]),
                patch.object(config, "settings", config.Settings(**{**config.settings.__dict__, "design_review_attempts": 2})),
                patch("campaign.services.design_generation.settings", config.Settings(**{**config.settings.__dict__, "design_review_attempts": 2})),
            ):
                response = asyncio.run(service.generate("leaflet", cid, "note"))
            # MockProvider produces 2 leaflet image queries; even with 2 attempts each must be fetched once.
            self.assertEqual(search_mock.await_count, 2)
            self.assertTrue(response.contains_ai_media)

    def test_email_skips_automatic_image_generation(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = ArtifactStore(str(Path(tmp) / "email_no_img.sqlite3"))
            cid = "44444444-4444-4444-4444-444444444444"
            store.save_content(
                cid,
                "email",
                {
                    "subject_options": ["S1", "S2"],
                    "preheader": "P",
                    "heading": "H",
                    "body": "B",
                    "key_points": [],
                    "cta_label": "Go",
                    "closing": "Bye",
                },
            )
            service = DesignGenerationService(MockProvider(), store)
            search_mock = AsyncMock(return_value=None)
            with (
                patch("campaign.services.design_generation.UnsplashImageSearch.search", search_mock),
                patch("campaign.services.design_generation.review_preview", return_value=type("R", (), {"passed": True, "score": 9, "issues": [], "recommendations": []})()),
            ):
                response = asyncio.run(service.generate("email", cid, "note"))
            self.assertEqual(search_mock.await_count, 0)
            self.assertFalse(response.contains_ai_media)

    def test_email_rotates_style_across_repeated_generations_without_style_id(self):
        from campaign.services.email_renderer import SUPPORTED_EMAIL_STYLES

        captured_inputs = []

        class FixedEmailStyleProvider(MockProvider):
            async def generate_json(self, task, prompt, payload):
                captured_inputs.append(payload)
                plan = await super().generate_json(task, prompt, payload)
                if task == "email-design":
                    plan["style_id"] = "promo-inverted-pyramid"
                return plan

        with tempfile.TemporaryDirectory() as tmp:
            store = ArtifactStore(str(Path(tmp) / "email_rotate.sqlite3"))
            cid = "44444444-4444-4444-4444-555555555555"
            store.save_content(
                cid,
                "email",
                {
                    "subject_options": ["S1", "S2"],
                    "preheader": "P",
                    "heading": "H",
                    "body": "B",
                    "key_points": ["K1"],
                    "cta_label": "Go",
                    "closing": "Bye",
                },
            )
            service = DesignGenerationService(FixedEmailStyleProvider(), store)
            pass_review = type(
                "R", (), {"passed": True, "score": 9, "issues": [], "recommendations": []}
            )()
            with patch(
                "campaign.services.design_generation.review_preview",
                return_value=pass_review,
            ):
                first = asyncio.run(service.generate("email", cid, "note"))
                second = asyncio.run(service.generate("email", cid, "note"))

            self.assertEqual(first.style_id, "promo-inverted-pyramid")
            self.assertEqual(captured_inputs[0].previous_designs, [])
            self.assertEqual(len(captured_inputs[1].previous_designs), 1)
            self.assertEqual(
                captured_inputs[1].previous_designs[0]["style_id"],
                "promo-inverted-pyramid",
            )
            self.assertIn(second.style_id, SUPPORTED_EMAIL_STYLES)
            self.assertNotEqual(second.style_id, first.style_id)

    def test_email_rotates_all_six_styles_across_new_content_ids(self):
        from campaign.services.email_renderer import SUPPORTED_EMAIL_STYLES

        class FixedEmailStyleProvider(MockProvider):
            async def generate_json(self, task, prompt, payload):
                plan = await super().generate_json(task, prompt, payload)
                if task == "email-design":
                    plan["style_id"] = "promo-inverted-pyramid"
                return plan

        with tempfile.TemporaryDirectory() as tmp:
            store = ArtifactStore(str(Path(tmp) / "email_rotate_all6.sqlite3"))
            service = DesignGenerationService(FixedEmailStyleProvider(), store)
            pass_review = type(
                "R", (), {"passed": True, "score": 9, "issues": [], "recommendations": []}
            )()
            chosen_styles: list[str] = []
            with patch(
                "campaign.services.design_generation.review_preview",
                return_value=pass_review,
            ):
                for idx in range(6):
                    cid = f"55555555-5555-5555-5555-55555555555{idx}"
                    store.save_content(
                        cid,
                        "email",
                        {
                            "subject_options": ["Ưu đãi học bổng hạn chót", "Đăng ký ngay"],
                            "preheader": "Cơ hội học bổng sớm",
                            "heading": "Ưu đãi học bổng tuyển sinh",
                            "body": "Nhận học bổng trước hạn chót đăng ký.",
                            "key_points": ["Học bổng lên đến 50%"],
                            "cta_label": "Đăng ký ngay",
                            "closing": "Trân trọng.",
                        },
                    )
                    res = asyncio.run(service.generate("email", cid, "note"))
                    chosen_styles.append(res.style_id)

            self.assertEqual(len(set(chosen_styles)), 6)
            self.assertEqual(set(chosen_styles), set(SUPPORTED_EMAIL_STYLES))


class ApiEndpointsTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db_path = str(Path(self.tmp.name) / "api.sqlite3")
        self.orig_db = config.settings.artifact_db_path
        self.store = ArtifactStore(self.db_path)
        self.client = TestClient(app)
        self.patches = [
            patch("campaign.routers.design.store", self.store),
            patch("campaign.services.content_generation.ArtifactStore", return_value=self.store),
            patch("campaign.core.config.settings", config.Settings(**{**config.settings.__dict__, "llm_provider": "mock", "service_api_key": ""})),
            patch("campaign.core.security.settings", config.Settings(**{**config.settings.__dict__, "llm_provider": "mock", "service_api_key": ""})),
            patch("campaign.providers.factory.settings", config.Settings(**{**config.settings.__dict__, "llm_provider": "mock", "service_api_key": ""})),
        ]
        for p in self.patches:
            p.start()

    def tearDown(self):
        for p in reversed(self.patches):
            p.stop()
        self.tmp.cleanup()

    def test_health_and_auth_enforcement(self):
        self.assertEqual(self.client.get("/v1/health/live").status_code, 200)
        sec_settings = config.Settings(**{**config.settings.__dict__, "service_api_key": "top-secret"})
        with patch("campaign.core.security.settings", sec_settings):
            res = self.client.post("/v1/sentiment/analyze", json={"text": "Cảm ơn trường"})
            self.assertEqual(res.status_code, 401)
            res_ok = self.client.post(
                "/v1/sentiment/analyze",
                json={"text": "Cảm ơn trường"},
                headers={"X-Service-Key": "top-secret"},
            )
            self.assertEqual(res_ok.status_code, 200)
            self.assertEqual(res_ok.json()["sentiment"], "pos")

    def test_all_new_content_and_engagement_endpoints(self):
        base = {
            "purpose": "Open Day 2027",
            "audience": "Học sinh lớp 12",
            "tone": "Gần gũi",
            "facts": {"Ngày": "17/01/2027"},
            "prohibited_terms": ["số 1"],
        }
        r_art = self.client.post("/v1/article-content/generate", json={**base, "channels": ["fb", "ig", "zalo"]})
        self.assertEqual(r_art.status_code, 200)
        self.assertEqual(len(r_art.json()["versions"]), 3)
        self.assertEqual(r_art.json()["topic_type"], "open_day")

        r_art_explicit = self.client.post(
            "/v1/article-content/generate",
            json={**base, "channels": ["fb"], "topic_type": "scholarship"},
        )
        self.assertEqual(r_art_explicit.status_code, 200)
        self.assertEqual(r_art_explicit.json()["topic_type"], "scholarship")

        r_pos = self.client.post("/v1/poster-content/generate", json={**base, "size": "1080x1350"})
        self.assertEqual(r_pos.status_code, 200)
        self.assertEqual(r_pos.json()["size"], "1080x1350")

        r_vid = self.client.post("/v1/video-content/generate", json={**base, "duration_seconds": 30, "aspect_ratio": "9:16"})
        self.assertEqual(r_vid.status_code, 200)
        self.assertGreaterEqual(len(r_vid.json()["scenes"]), 1)

        r_aud = self.client.post(
            "/v1/content/audit",
            json={"text": "Trường số 1, học phí 99.000.000đ", "facts": {"Ngày": "17/01/2027"}, "prohibited_terms": ["số 1"]},
        )
        self.assertEqual(r_aud.status_code, 200)
        self.assertFalse(r_aud.json()["passed"])
        self.assertIn("số 1", r_aud.json()["matched_prohibited_terms"])
        self.assertIn("99.000.000", r_aud.json()["unverified_numbers"])

        from campaign.services.prompt_loader import infer_topic_type, load_article_prompt

        self.assertEqual(infer_topic_type("Open Day 2027", "Học sinh lớp 12"), "open_day")
        self.assertEqual(infer_topic_type("Học bổng Tài năng"), "scholarship")
        self.assertEqual(infer_topic_type("Tuyển sinh Thạc sĩ MBA"), "postgraduate")
        self.assertEqual(infer_topic_type("Workshop AI thực chiến"), "event")
        self.assertEqual(infer_topic_type("Review ngành Digital Marketing"), "major_review")
        self.assertEqual(infer_topic_type("Tuyển sinh đại học 2027"), "admissions")
        self.assertEqual(infer_topic_type("Thông tin chung"), "general")
        for topic in ("admissions", "open_day", "scholarship", "major_review", "postgraduate", "event"):
            self.assertIn("PLAYBOOK CHỦ ĐỀ", load_article_prompt(topic))

        r_sen = self.client.post("/v1/sentiment/analyze", json={"text": "Rất hay nhưng chờ lâu quá"})
        self.assertEqual(r_sen.status_code, 200)
        self.assertEqual(r_sen.json()["sentiment"], "neg")

        r_rep = self.client.post(
            "/v1/comments/suggest-reply",
            json={
                "channel": "fb",
                "post_context": "Open Day 2027",
                "comment_text": "Học phí ngành CNTT bao nhiêu ạ?",
                "facts": {"Ngày": "17/01/2027"},
            },
        )
        self.assertEqual(r_rep.status_code, 200)
        self.assertTrue(r_rep.json()["should_create_lead"])

    def test_email_flow_and_raw_html_endpoint(self):
        r_content = self.client.post(
            "/v1/email-content/generate",
            json={
                "purpose": "Open Day 2027",
                "audience": "Học sinh lớp 12",
                "facts": {"Ngày": "17/01/2027"},
            },
        )
        self.assertEqual(r_content.status_code, 200)
        cid = r_content.json()["content_id"]
        with patch("campaign.services.design_generation.review_preview", side_effect=RuntimeError("no gotenberg in unit test")):
            r_design = self.client.post("/v1/email-design/generate", json={"content_id": cid})
        self.assertEqual(r_design.status_code, 200)
        did = r_design.json()["design_id"]
        r_html = self.client.get(f"/v1/designs/{did}/html")
        self.assertEqual(r_html.status_code, 200)
        self.assertIn('role="presentation"', r_html.text)
        self.assertNotIn("var(--", r_html.text)


class CloudflareImageGenerationTests(unittest.TestCase):
    def test_json_base64_response_returns_data_uri(self):
        from dataclasses import replace
        from unittest.mock import MagicMock
        from campaign.services.image_search import UnsplashImageSearch

        fake_settings = replace(
            config.settings,
            cf_account_id="acc123",
            cf_api_token="tok123",
            cf_image_model="@cf/black-forest-labs/flux-1-schnell",
            cf_image_steps=4,
        )
        fake_response = MagicMock()
        fake_response.headers = {"content-type": "application/json"}
        fake_response.json.return_value = {
            "success": True,
            "result": {"image": "ZmFrZWpwZWc="},
        }
        fake_response.raise_for_status.return_value = None
        fake_client = MagicMock()
        fake_client.post = AsyncMock(return_value=fake_response)

        with patch("campaign.services.image_search.settings", fake_settings), patch(
            "campaign.services.image_search.get_http_client", return_value=fake_client
        ):
            result = asyncio.run(
                UnsplashImageSearch._generate_cloudflare_image("computer science students")
            )

        self.assertIsNotNone(result)
        self.assertEqual(result.url, "data:image/jpeg;base64,ZmFrZWpwZWc=")
        self.assertTrue(result.is_ai_generated)
        self.assertEqual(result.width, 1024)
        self.assertEqual(result.height, 1024)
        called_kwargs = fake_client.post.call_args.kwargs
        self.assertNotIn("width", called_kwargs["json"])
        self.assertNotIn("height", called_kwargs["json"])
        self.assertEqual(called_kwargs["json"]["steps"], 4)

    def test_binary_image_response_returns_data_uri(self):
        import base64
        from dataclasses import replace
        from unittest.mock import MagicMock
        from campaign.services.image_search import UnsplashImageSearch

        fake_settings = replace(
            config.settings,
            cf_account_id="acc123",
            cf_api_token="tok123",
            cf_image_model="@cf/bytedance/stable-diffusion-xl-lightning",
            cf_image_steps=4,
        )
        raw_png = b"\x89PNG\r\n\x1a\nfake"
        fake_response = MagicMock()
        fake_response.headers = {"content-type": "image/png; charset=binary"}
        fake_response.content = raw_png
        fake_response.raise_for_status.return_value = None
        fake_client = MagicMock()
        fake_client.post = AsyncMock(return_value=fake_response)

        with patch("campaign.services.image_search.settings", fake_settings), patch(
            "campaign.services.image_search.get_http_client", return_value=fake_client
        ):
            result = asyncio.run(
                UnsplashImageSearch._generate_cloudflare_image("campus tour")
            )

        self.assertIsNotNone(result)
        expected = f"data:image/png;base64,{base64.b64encode(raw_png).decode('ascii')}"
        self.assertEqual(result.url, expected)
        self.assertTrue(result.is_ai_generated)

    def test_http_error_returns_none(self):
        import httpx
        from dataclasses import replace
        from unittest.mock import MagicMock
        from campaign.services.image_search import UnsplashImageSearch

        fake_settings = replace(
            config.settings,
            cf_account_id="acc123",
            cf_api_token="tok123",
            cf_image_model="@cf/black-forest-labs/flux-1-schnell",
            cf_image_steps=4,
        )
        fake_client = MagicMock()
        fake_client.post = AsyncMock(
            side_effect=httpx.HTTPStatusError(
                "429",
                request=httpx.Request("POST", "https://api.cloudflare.com/test"),
                response=httpx.Response(429),
            )
        )

        with patch("campaign.services.image_search.settings", fake_settings), patch(
            "campaign.services.image_search.get_http_client", return_value=fake_client
        ):
            result = asyncio.run(
                UnsplashImageSearch._generate_cloudflare_image("campus tour")
            )

        self.assertIsNone(result)

    def test_missing_credentials_returns_none_without_http_call(self):
        from dataclasses import replace
        from unittest.mock import MagicMock
        from campaign.services.image_search import UnsplashImageSearch

        fake_settings = replace(
            config.settings,
            cf_account_id="",
            cf_api_token="",
            cf_image_model="@cf/black-forest-labs/flux-1-schnell",
        )
        mock_get_client = MagicMock()

        with patch("campaign.services.image_search.settings", fake_settings), patch(
            "campaign.services.image_search.get_http_client", mock_get_client
        ):
            result = asyncio.run(
                UnsplashImageSearch._generate_cloudflare_image("campus tour")
            )

        self.assertIsNone(result)
        mock_get_client.assert_not_called()

    def test_search_uses_cloudflare_when_image_gen_model_unset(self):
        from dataclasses import replace
        from campaign.services.image_search import UnsplashImageSearch

        fake_settings = replace(
            config.settings,
            image_gen_model="",
            cf_account_id="acc123",
            cf_api_token="tok123",
            cf_image_model="@cf/black-forest-labs/flux-1-schnell",
            unsplash_access_key="",
        )
        expected = DesignImage(
            url="data:image/jpeg;base64,ZmFrZQ==",
            photographer="AI Illustration",
            photographer_url="#",
            photo_url="#",
            width=1024,
            height=1024,
            relevance=0.95,
            is_ai_generated=True,
        )

        with patch("campaign.services.image_search.settings", fake_settings), patch.object(
            UnsplashImageSearch, "_search_curated_assets", return_value=None
        ), patch.object(
            UnsplashImageSearch, "_generate_ai_image", new=AsyncMock(return_value=None)
        ), patch.object(
            UnsplashImageSearch,
            "_generate_cloudflare_image",
            new=AsyncMock(return_value=expected),
        ) as mock_cf:
            result = asyncio.run(
                UnsplashImageSearch().search(
                    "computer science students",
                    orientation="landscape",
                    aspect_ratio="landscape",
                )
            )

        self.assertEqual(result, expected)
        mock_cf.assert_awaited_once()

    def test_cloudflare_image_only_skips_curated_llm_gate_and_unsplash(self):
        from dataclasses import replace
        from unittest.mock import MagicMock
        from campaign.services.image_search import UnsplashImageSearch

        fake_settings = replace(
            config.settings,
            cloudflare_image_only=True,
            image_gen_model="some-model",
            cf_account_id="acc123",
            cf_api_token="tok123",
            cf_image_model="@cf/black-forest-labs/flux-1-schnell",
            unsplash_access_key="unsplash-key",
        )
        mock_get_client = MagicMock()

        with patch("campaign.services.image_search.settings", fake_settings), patch(
            "campaign.services.image_search.get_http_client", mock_get_client
        ), patch.object(
            UnsplashImageSearch, "_search_curated_assets"
        ) as mock_curated, patch.object(
            UnsplashImageSearch, "_generate_ai_image", new=AsyncMock()
        ) as mock_llm, patch.object(
            UnsplashImageSearch, "_generate_cloudflare_image", new=AsyncMock(return_value=None)
        ) as mock_cf:
            result = asyncio.run(
                UnsplashImageSearch().search(
                    "computer science students",
                    orientation="landscape",
                    aspect_ratio="landscape",
                )
            )

        self.assertIsNone(result)
        mock_curated.assert_not_called()
        mock_llm.assert_not_awaited()
        mock_cf.assert_awaited_once()
        mock_get_client.assert_not_called()

    def test_cloudflare_image_only_disables_vector_svg_fallback(self):
        from dataclasses import replace
        from campaign.services.design_renderer import _image_markup

        fake_settings = replace(config.settings, cloudflare_image_only=True)
        with patch("campaign.services.renderer.html_builder.settings", fake_settings):
            html = _image_markup(None, "hero", motif="campus", slot="cover")

        self.assertEqual(html, "")

    def test_design_renderer_omits_photo_credit_overlay(self):
        from campaign.services.design_renderer import _image_markup

        image = DesignImage(
            url="data:image/jpeg;base64,ZmFrZQ==",
            photographer="AI Illustration",
            photographer_url="#",
            photo_url="#",
            is_ai_generated=True,
        )
        html = _image_markup(image, "hero", motif="campus", slot="cover")

        self.assertIn("<img src=", html)
        self.assertNotIn("photo-credit", html)
        self.assertNotIn("Ảnh minh họa:", html)
        self.assertNotIn("Unsplash", html)


class ImageFirstPipelineTests(unittest.TestCase):
    @staticmethod
    def _solid_png_data_uri(rgb: tuple[int, int, int]) -> str:
        import base64
        from io import BytesIO
        from PIL import Image

        buf = BytesIO()
        Image.new("RGB", (32, 32), color=rgb).save(buf, format="PNG")
        return f"data:image/png;base64,{base64.b64encode(buf.getvalue()).decode('ascii')}"

    def test_analyze_data_uri_image_extracts_hex_and_brightness(self):
        from campaign.services.image_search import analyze_data_uri_image

        dark_colors, dark_brightness = analyze_data_uri_image(
            self._solid_png_data_uri((20, 30, 50))
        )
        light_colors, light_brightness = analyze_data_uri_image(
            self._solid_png_data_uri((245, 240, 230))
        )

        self.assertEqual(dark_brightness, "dark")
        self.assertEqual(dark_colors[0], "#141E32")
        self.assertEqual(light_brightness, "light")
        self.assertEqual(light_colors[0], "#F5F0E6")

    def test_cloudflare_uses_custom_generation_prompt(self):
        from dataclasses import replace
        from unittest.mock import MagicMock
        from campaign.services.image_search import UnsplashImageSearch

        fake_settings = replace(
            config.settings,
            cf_account_id="acc123",
            cf_api_token="tok123",
            cf_image_model="@cf/black-forest-labs/flux-1-schnell",
            cf_image_steps=4,
        )
        fake_response = MagicMock()
        fake_response.headers = {"content-type": "application/json"}
        fake_response.json.return_value = {
            "success": True,
            "result": {"image": "ZmFrZWpwZWc="},
        }
        fake_response.raise_for_status.return_value = None
        fake_client = MagicMock()
        fake_client.post = AsyncMock(return_value=fake_response)

        custom_prompt = "Warm golden-hour university campus welcoming freshmen, editorial photography"
        with patch("campaign.services.image_search.settings", fake_settings), patch(
            "campaign.services.image_search.get_http_client", return_value=fake_client
        ):
            result = asyncio.run(
                UnsplashImageSearch._generate_cloudflare_image(
                    "university campus", generation_prompt=custom_prompt
                )
            )

        self.assertIsNotNone(result)
        sent_prompt = fake_client.post.call_args.kwargs["json"]["prompt"]
        self.assertIn("Warm golden-hour university campus welcoming freshmen", sent_prompt)
        self.assertIn("Zero text", sent_prompt)

    def test_image_first_pipeline_order_context_and_reuse(self):
        events: list[str] = []
        captured_design_inputs: list[object] = []
        notes = "Phong cách đại học ấm áp, trang trọng nhưng vẫn trẻ trung"
        dark_uri = self._solid_png_data_uri((24, 48, 74))

        class RecordingProvider(MockProvider):
            async def generate_json(self, content_type, prompt, request):
                events.append(f"llm:{content_type}")
                if content_type.endswith("-design"):
                    captured_design_inputs.append(request)
                return await super().generate_json(content_type, prompt, request)

        async def fake_search(
            query,
            *,
            orientation,
            aspect_ratio,
            generation_prompt=None,
            excluded_urls=None,
        ):
            events.append(f"img:{generation_prompt or query}")
            return DesignImage(
                url=dark_uri,
                photographer="AI Illustration",
                photographer_url="#",
                photo_url="#",
                width=1024,
                height=1024,
                is_ai_generated=True,
            )

        with tempfile.TemporaryDirectory() as tmp:
            store = ArtifactStore(str(Path(tmp) / "pipeline.sqlite3"))
            cid = "44444444-4444-4444-4444-444444444444"
            store.save_content(
                cid,
                "leaflet",
                {
                    "front": {"heading": "Chào tân sinh viên", "body": "Khám phá GDU", "cta_label": "Đăng ký"},
                    "back": {"heading": "Thông tin", "body": "Ngày 17/01/2027", "key_points": ["Học thử"]},
                },
            )
            service = DesignGenerationService(RecordingProvider(), store)
            reviews = [
                type("R", (), {"passed": False, "score": 5, "issues": ["spacing"], "recommendations": ["adjust"]})(),
                type("R", (), {"passed": True, "score": 9, "issues": [], "recommendations": []})(),
            ]
            search_mock = AsyncMock(side_effect=fake_search)
            with (
                patch("campaign.services.design_generation.UnsplashImageSearch.search", search_mock),
                patch("campaign.services.design_generation.review_preview", side_effect=reviews),
                patch("campaign.services.design_generation.settings", config.Settings(**{**config.settings.__dict__, "design_review_attempts": 2})),
            ):
                response = asyncio.run(service.generate("leaflet", cid, notes))

        self.assertTrue(response.contains_ai_media)
        # Stage 1 (image-brief) -> Stage 2 (img fetch) -> Stage 3 (design attempt 1 & 2)
        first_design_idx = events.index("llm:leaflet-design")
        self.assertEqual(events[0], "llm:leaflet-image-brief")
        self.assertTrue(any(e.startswith("img:") for e in events[:first_design_idx]))
        # Pre-fetched images carry design_notes in generation_prompt and are reused across attempts
        self.assertEqual(search_mock.await_count, 2)
        for call in search_mock.await_args_list:
            self.assertIn(notes, call.kwargs["generation_prompt"])
        # DesignAgentInput received analyzed image context and art_direction_brief
        self.assertEqual(len(captured_design_inputs), 2)
        design_in = captured_design_inputs[0]
        self.assertIn(notes, design_in.art_direction_brief)
        self.assertEqual(len(design_in.generated_images), 2)
        self.assertEqual(design_in.generated_images[0].brightness, "dark")
        self.assertEqual(design_in.generated_images[0].dominant_colors[0], "#18304A")

    def test_render_design_omits_empty_image_block_when_cloudflare_only_and_no_image(self):
        from dataclasses import replace
        from campaign.services.design_renderer import render_design

        plan = DesignPlan.model_validate(
            {
                "layout_variant": "hero",
                "theme_variant": "warm academic",
                "visual_motif": "campus",
                "design_summary": "Leaflet test with missing image.",
                "slot_order": ["front", "back"],
                "palette": {"tokens": PALETTE},
                "slot_designs": [
                    {
                        "slot": "front",
                        "composition": "hero",
                        "block_order": ["brand", "image", "heading", "body"],
                        "image_placement": "top",
                    },
                    {
                        "slot": "back",
                        "composition": "editorial",
                        "block_order": ["brand", "image", "heading", "body"],
                        "image_placement": "background",
                    },
                ],
            }
        )
        content = {
            "front": {"heading": "Chào tân sinh viên", "body": "Khám phá GDU"},
            "back": {"heading": "Thông tin", "body": "Ngày 20/02/2027"},
        }
        fake_settings = replace(config.settings, cloudflare_image_only=True)
        with patch("campaign.services.renderer.html_builder.settings", fake_settings):
            html = render_design(
                "leaflet",
                content,
                plan,
                image={},
                design_id="test-no-box",
                preview_token="test-token-which-is-long-enough",
            )
        body = html[html.rfind("</style>") + len("</style>"):]
        self.assertNotIn("design-block-image", body)
        self.assertNotIn("slot-bg-image", body)

    def test_cloudflare_retries_once_on_timeout_then_succeeds(self):
        import httpx
        from dataclasses import replace
        from unittest.mock import MagicMock
        from campaign.services.image_search import UnsplashImageSearch

        fake_settings = replace(
            config.settings,
            cf_account_id="acc123",
            cf_api_token="tok123",
            cf_image_model="@cf/black-forest-labs/flux-1-schnell",
            cf_image_steps=4,
        )
        ok_response = MagicMock()
        ok_response.headers = {"content-type": "application/json"}
        ok_response.json.return_value = {
            "success": True,
            "result": {"image": "ZmFrZWpwZWc="},
        }
        ok_response.raise_for_status.return_value = None
        fake_client = MagicMock()
        fake_client.post = AsyncMock(
            side_effect=[httpx.ReadTimeout("timed out"), ok_response]
        )

        with (
            patch("campaign.services.image_search.settings", fake_settings),
            patch("campaign.services.image_search.get_http_client", return_value=fake_client),
            patch("campaign.services.image_search.asyncio.sleep", new=AsyncMock()),
        ):
            result = asyncio.run(
                UnsplashImageSearch._generate_cloudflare_image("university campus")
            )

        self.assertIsNotNone(result)
        self.assertEqual(result.url, "data:image/jpeg;base64,ZmFrZWpwZWc=")
        self.assertEqual(fake_client.post.await_count, 2)

    def test_structured_body_renders_two_column_fact_grid_and_preserves_prose(self):
        from campaign.services.design_renderer import _body_markup

        structured = (
            "Ngày diễn ra: Thứ Bảy, 20/02/2027\n"
            "Thời gian: 07:30 - 16:30\n"
            "Địa điểm: Hội trường A, 371 Nguyễn Kiệm, Gò Vấp, TP.HCM\n"
            "Hoạt động chính: Workshop lắp ráp và chạy thử AI Agent cùng giảng viên, tham quan Lab, tư vấn 1-1 cùng Trưởng khoa\n"
            "Hotline: 1900 1234"
        )
        grid_html = _body_markup(structured)
        self.assertIn("structured-facts-grid", grid_html)
        self.assertIn("fact-card", grid_html)
        self.assertIn("fact-wide", grid_html)
        self.assertIn("fact-label", grid_html)
        self.assertIn("<svg", grid_html)

        prose = "Chương trình thực tập hưởng lương từ năm 3 tại hơn 50 doanh nghiệp.\nĐăng ký ngay hôm nay."
        prose_html = _body_markup(prose)
        self.assertIn("design-block-body", prose_html)
        self.assertNotIn("structured-facts-grid", prose_html)

    def test_mock_leaflet_uses_consistent_background_style_across_front_and_back(self):
        from campaign.schemas.design import DesignAgentInput

        provider = MockProvider()
        req = DesignAgentInput(
            format="leaflet",
            content={
                "front": {"heading": "Chào tân sinh viên", "body": "Khám phá GDU"},
                "back": {"heading": "Thông tin", "body": "Ngày 20/02/2027"},
            },
            available_layouts=["hero", "editorial"],
            available_components=["brand", "image", "heading", "body"],
            required_slots=["front", "back"],
            design_notes="Phong cách đại học ấm áp, trang trọng nhưng vẫn trẻ trung và gần gũi cho tân sinh viên.",
        )
        plan = asyncio.run(provider.generate_json("leaflet-design", "", req))
        slots = {s["slot"]: s for s in plan["slot_designs"]}
        self.assertEqual(slots["front"]["background_style"], slots["back"]["background_style"])
        self.assertEqual(slots["front"]["background_token"], slots["back"]["background_token"])
        self.assertEqual(slots["back"]["background_token"], "background")
        self.assertEqual(slots["front"]["alignment"], "center")

        from campaign.services.design_renderer import render_design
        rendered = render_design(
            "leaflet",
            req.content,
            DesignPlan.model_validate(plan),
            design_id="test-full-bleed",
            preview_token="test-token-which-is-long-enough",
        )
        self.assertIn(".design-slot.width-standard > .slot-flow { max-width: 100%; }", rendered)

    def test_icon_matching_prioritizes_label_and_balances_odd_fact_cards(self):
        from campaign.services.design_renderer import (
            ICON_BRIEFCASE,
            ICON_CLOCK,
            ICON_GIFT,
            ICON_MAIL,
            ICON_QR,
            ICON_WORKSHOP,
            _body_markup,
            _icon_for_point,
        )

        self.assertEqual(_icon_for_point("07:30 - 16:30", label="Thời gian"), ICON_CLOCK)
        self.assertEqual(_icon_for_point("tuyensinh@gdu.edu.vn", label="Email hỗ trợ"), ICON_MAIL)
        self.assertEqual(_icon_for_point("Quét mã QR hoặc link", label="Cách thức đăng ký"), ICON_QR)
        self.assertEqual(_icon_for_point("Tham quan phòng Lab", label="Hoạt động chính"), ICON_WORKSHOP)
        self.assertNotEqual(_icon_for_point("Giới hạn 500 suất miễn phí", label="Hạn chót đăng ký"), ICON_GIFT)
        self.assertEqual(_icon_for_point("Đăng ký trước ngày 31/03", label="Nội dung"), ICON_BRIEFCASE)

        text = (
            "Ngày: 20/02/2027\n"
            "Giờ: 07:30 - 16:30\n"
            "Email: info@gdu.edu.vn\n"
            "Mô tả: Chương trình thực tập hưởng lương từ năm 3 tại hơn 50 doanh nghiệp công nghệ đối tác lớn"
        )
        html = _body_markup(text)
        # 3 short items followed by 1 wide item -> 3rd short item promoted to fact-wide => 2 fact-wide cards total
        self.assertEqual(html.count("fact-wide"), 2)

    def test_backdrop_svg_includes_tech_honeycomb_circuit_and_flowing_silk_waves(self):
        from campaign.services.design_renderer import _slot_backdrop_svg

        for slot in ("front", "back"):
            svg = _slot_backdrop_svg("editorial_gradient", slot)
            self.assertIn("tech-honeycomb", svg)
            self.assertIn("tech-circuit", svg)
            self.assertIn("silk-wave", svg)

        tech_svg = _slot_backdrop_svg("tech_grid", "front")
        self.assertIn("tech-honeycomb", tech_svg)
        self.assertIn("tech-circuit", tech_svg)

    def test_leaflet_renders_as_single_spread_with_master_backdrop_and_framed_image(self):
        from campaign.services.design_renderer import render_design

        plan = DesignPlan.model_validate(
            {
                "layout_variant": "hero",
                "theme_variant": "warm academic",
                "visual_motif": "campus",
                "design_summary": "Unified 2-panel leaflet spread test.",
                "slot_order": ["front", "back"],
                "palette": {"tokens": PALETTE},
                "slot_designs": [
                    {
                        "slot": "front",
                        "composition": "hero",
                        "block_order": ["brand", "image", "heading", "body"],
                        "image_placement": "top",
                        "alignment": "center",
                        "background_style": "editorial_gradient",
                        "background_token": "background",
                        "text_token": "text",
                    },
                    {
                        "slot": "back",
                        "composition": "editorial",
                        "block_order": ["brand", "heading", "body"],
                        "image_placement": "none",
                        "background_style": "editorial_gradient",
                        "background_token": "background",
                        "text_token": "text",
                    },
                ],
            }
        )
        content = {
            "front": {"heading": "Chào tân sinh viên", "body": "Khám phá GDU"},
            "back": {"heading": "Thông tin", "body": "Ngày 20/02/2027"},
        }
        html = render_design(
            "leaflet",
            content,
            plan,
            design_id="test-spread",
            preview_token="test-token-which-is-long-enough",
        )
        body = html[html.rfind("</style>") + len("</style>"):]
        self.assertIn('class="leaflet-spread"', body)
        self.assertEqual(body.count("spread-master-svg"), 1)
        self.assertNotIn("slot-backdrop-svg", body)
        self.assertIn("tech-honeycomb", body)
        self.assertIn("tech-circuit", body)
        self.assertIn("silk-wave", body)
        self.assertIn("max-height: 62mm;", html)
        self.assertIn("box-shadow: 8px 8px 0", html)


class FrontendSpaRoutingTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_root_redirects_to_ui(self):
        res = self.client.get("/", follow_redirects=False)
        self.assertEqual(res.status_code, 307)
        self.assertTrue(res.headers["location"].endswith("/ui/"))

    def test_ui_without_slash_redirects_to_ui_slash(self):
        res = self.client.get("/ui", follow_redirects=False)
        self.assertEqual(res.status_code, 307)
        self.assertTrue(res.headers["location"].endswith("/ui/"))

    def test_ui_serves_react_spa_and_asset(self):
        dist_index = Path(__file__).resolve().parents[2] / "frontend-react" / "dist" / "index.html"
        if not dist_index.is_file():
            self.skipTest("frontend-react/dist is not built")
        res = self.client.get("/ui/")
        self.assertEqual(res.status_code, 200)
        self.assertIn("text/html", res.headers.get("content-type", ""))
        self.assertIn('<div id="root"></div>', res.text)

        import re
        match = re.search(r'src="\./(assets/[^"]+\.js)"', res.text)
        self.assertIsNotNone(match)
        asset_res = self.client.get(f"/ui/{match.group(1)}")
        self.assertEqual(asset_res.status_code, 200)

    def test_ui_blocks_path_traversal(self):
        res = self.client.get("/ui/..%2F..%2Fpyproject.toml")
        self.assertNotEqual(res.status_code, 200)

    def test_service_info_moved_to_v1_info(self):
        res = self.client.get("/v1/info")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json().get("name"), "edu-media-api")


if __name__ == "__main__":
    unittest.main()
