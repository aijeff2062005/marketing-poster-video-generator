import asyncio
import base64
from dataclasses import dataclass
from io import BytesIO
import logging
import math
import mimetypes
from pathlib import Path
import re
from typing import Any, Literal
import unicodedata
from urllib.parse import urlencode

import httpx

from campaign.core.config import settings
from campaign.core.http_client import get_http_client

logger = logging.getLogger(__name__)


def analyze_data_uri_image(
    url: str,
) -> tuple[list[str], Literal["dark", "medium", "light", "unknown"]]:
    """Extract top dominant hex colors and perceived brightness from a base64 data URI."""
    if not (url and url.startswith("data:image/") and ";base64," in url):
        return [], "unknown"
    try:
        from PIL import Image

        encoded = url.split(";base64,", 1)[1]
        raw = base64.b64decode(encoded)
        with Image.open(BytesIO(raw)) as source:
            img = source.convert("RGB").resize((64, 64))
        pixels = list(img.getdata())
        if not pixels:
            return [], "unknown"
        avg_lum = sum(
            (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255.0 for r, g, b in pixels
        ) / len(pixels)
        brightness: Literal["dark", "medium", "light", "unknown"]
        if avg_lum < 0.38:
            brightness = "dark"
        elif avg_lum > 0.68:
            brightness = "light"
        else:
            brightness = "medium"

        quantized = img.quantize(colors=5, method=Image.Quantize.MEDIANCUT)
        palette = quantized.getpalette() or []
        color_counts = quantized.getcolors() or []
        color_counts.sort(key=lambda item: item[0], reverse=True)
        hex_colors: list[str] = []
        for _, index in color_counts:
            offset = index * 3
            if offset + 2 >= len(palette):
                continue
            r, g, b = palette[offset], palette[offset + 1], palette[offset + 2]
            hex_value = f"#{r:02X}{g:02X}{b:02X}"
            if hex_value not in hex_colors:
                hex_colors.append(hex_value)
            if len(hex_colors) >= 3:
                break
        return hex_colors, brightness
    except Exception:
        return [], "unknown"


def _build_generation_prompt(search_query: str, generation_prompt: str | None) -> str:
    if generation_prompt and generation_prompt.strip():
        prompt = generation_prompt.strip()
        lowered = prompt.lower()
        if "zero text" not in lowered and "no text" not in lowered:
            prompt = f"{prompt}. Zero text, zero watermark, no logos."
        return prompt[:2000]
    return (
        f"Clean, bright, modern editorial photography for a university education campaign: {search_query}. "
        "Natural lighting, authentic atmosphere, sharp focus, zero text, zero watermark, no logos."
    )


@dataclass(frozen=True)
class DesignImage:
    url: str
    photographer: str
    photographer_url: str
    photo_url: str
    width: int = 0
    height: int = 0
    relevance: float = 0.0
    is_ai_generated: bool = False


class UnsplashImageSearch:
    """Optional image lookup; design generation remains usable without a key."""

    @staticmethod
    def _normalize_query(query: str) -> str:
        """Turn Vietnamese planner text into short English visual-search terms."""
        decomposed = unicodedata.normalize("NFKD", query.lower())
        ascii_text = "".join(char for char in decomposed if not unicodedata.combining(char))
        phrases = (
            ("nganh cong nghe thong tin", "computer science"),
            ("cong nghe thong tin", "computer science"),
            ("hoc sinh lop 12", "high school students"),
            ("ky nang hoc tap", "study skills"),
            ("ky thuat ghi chu", "note taking"),
            ("quan ly thoi gian", "time management"),
            ("thong tin su kien", "education event"),
            ("tham quan truong", "campus tour"),
            ("giang vien", "lecturer"),
            ("sinh vien", "students"),
            ("trai nghiem", "learning"),
            ("dai hoc", "university"),
            ("su kien", "event"),
            ("open day", "open day"),
        )
        for source, target in phrases:
            ascii_text = re.sub(rf"\b{re.escape(source)}\b", target, ascii_text)
        removed_phrases = (
            "co hoi", "danh cho", "cac ban", "kham pha", "hanh trinh", "moi truong",
            "thong tin", "tham gia", "cung chung toi", "chung toi", "nganh", "lop",
        )
        for phrase in removed_phrases:
            ascii_text = re.sub(rf"\b{re.escape(phrase)}\b", " ", ascii_text)
        stopwords = {
            "a", "an", "and", "at", "for", "from", "in", "of", "on", "the", "to",
            "with", "about", "danh", "de", "va", "cua", "duoc", "cho", "voi", "la",
            "nhung", "mot", "ban", "hoc", "lop", "12", "open", "day", "event",
        }
        terms = [
            token for token in re.findall(r"[a-z0-9]+", ascii_text)
            if token not in stopwords and len(token) > 1
        ]
        return " ".join(dict.fromkeys(terms))[:120] or "university students learning"

    @staticmethod
    def _search_curated_assets(
        search_query: str,
        *,
        excluded_urls: set[str] | None = None,
    ) -> DesignImage | None:
        """Prefer approved local institution photos in CURATED_ASSETS_DIR when present."""
        assets_dir = Path(settings.curated_assets_dir)
        if not assets_dir.is_dir():
            return None
        excluded = excluded_urls or set()
        query_terms = set(re.findall(r"[a-z0-9]{2,}", search_query.lower()))
        best: tuple[float, Path] | None = None
        for path in sorted(assets_dir.iterdir()):
            if not path.is_file() or path.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"}:
                continue
            curated_id = f"curated:{path.name}"
            if curated_id in excluded or path.name in excluded:
                continue
            name_terms = set(re.findall(r"[a-z0-9]{2,}", path.stem.lower()))
            overlap = len(query_terms & name_terms)
            score = overlap / max(1, len(query_terms)) if query_terms else 0.1
            if overlap > 0 and (best is None or score > best[0]):
                best = (score, path)
        if best is None:
            return None
        chosen = best[1]
        mime, _ = mimetypes.guess_type(chosen.name)
        encoded = base64.b64encode(chosen.read_bytes()).decode("ascii")
        return DesignImage(
            url=f"data:{mime or 'image/jpeg'};base64,{encoded}",
            photographer="GDU",
            photographer_url="#",
            photo_url=f"curated:{chosen.name}",
            relevance=1.0,
        )

    @staticmethod
    def _extract_image_from_chat_completion(payload: dict[str, Any]) -> str | None:
        choices = payload.get("choices")
        if not isinstance(choices, list) or not choices:
            return None
        message = choices[0].get("message") if isinstance(choices[0], dict) else None
        if not isinstance(message, dict):
            return None
        images = message.get("images")
        if isinstance(images, list):
            for entry in images:
                if not isinstance(entry, dict):
                    continue
                image_url = entry.get("image_url")
                if isinstance(image_url, dict) and image_url.get("url"):
                    return str(image_url["url"])
                if isinstance(image_url, str) and image_url:
                    return image_url
                if entry.get("b64_json"):
                    raw_b64 = str(entry["b64_json"])
                    return (
                        raw_b64
                        if raw_b64.startswith("data:image/")
                        else f"data:image/png;base64,{raw_b64}"
                    )
        content = message.get("content")
        if isinstance(content, str) and content:
            match = re.search(r"data:image/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+", content)
            if match:
                return match.group(0)
        if isinstance(content, list):
            for part in content:
                if not isinstance(part, dict):
                    continue
                image_url = part.get("image_url")
                if isinstance(image_url, dict) and image_url.get("url"):
                    return str(image_url["url"])
                if isinstance(part.get("text"), str):
                    match = re.search(
                        r"data:image/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+",
                        part["text"],
                    )
                    if match:
                        return match.group(0)
        return None

    @staticmethod
    async def _generate_ai_image(
        search_query: str,
        *,
        orientation: str,
        generation_prompt: str | None = None,
    ) -> DesignImage | None:
        """AI image generation via LiteLLM / Gemini (supports IMAGE_LLM_* and legacy IMAGE_GEN_MODEL)."""
        model = settings.image_image_model or settings.image_gen_model
        raw_base = (settings.image_llm_base_url or settings.llm_gate_base_url).rstrip("/")
        api_key = settings.image_llm_api_key or settings.llm_gate_api_key
        timeout = settings.image_generation_timeout_sec
        if not (model and raw_base and api_key):
            return None
        api_base = raw_base if raw_base.endswith("/v1") else f"{raw_base}/v1"
        headers = {"Authorization": f"Bearer {api_key}"}
        size = (
            "1024x1024"
            if orientation == "square"
            else ("1024x1536" if orientation == "portrait" else "1536x1024")
        )
        width, height = (int(part) for part in size.split("x", 1))
        prompt = _build_generation_prompt(search_query, generation_prompt)
        client = get_http_client()

        # Primary for Gemini multimodal models: pass GDU uniform reference image via /v1/chat/completions
        uniform_data_url: str | None = None
        try:
            import base64
            from common.paths import project_path

            uniform_path = project_path("assets", "brand", "gdu_uniform_navy_polo.jpg")
            if uniform_path.is_file():
                b64 = base64.b64encode(uniform_path.read_bytes()).decode("ascii")
                uniform_data_url = f"data:image/jpeg;base64,{b64}"
        except Exception:
            uniform_data_url = None

        if uniform_data_url and "gemini" in model.lower():
            gdu_prompt = (
                f"{prompt}\n\n"
                "BRAND & UNIFORM RULE (STRICT): Whenever Vietnamese university students appear in the scene, "
                "dress them in the exact Gia Dinh University (GDU) navy blue polo uniform with the GDU crest on the left chest "
                "shown in the attached reference image. NEVER invent any other university name, hoodie text, or third-party logo."
            )
            try:
                chat_response = await client.post(
                    f"{api_base}/chat/completions",
                    json={
                        "model": model,
                        "messages": [
                            {
                                "role": "user",
                                "content": [
                                    {"type": "text", "text": gdu_prompt},
                                    {"type": "image_url", "image_url": {"url": uniform_data_url}},
                                ],
                            }
                        ],
                        "modalities": ["image", "text"],
                    },
                    headers=headers,
                    timeout=timeout,
                )
                chat_response.raise_for_status()
                payload = chat_response.json()
                extracted_url = (
                    UnsplashImageSearch._extract_image_from_chat_completion(payload)
                    if isinstance(payload, dict)
                    else None
                )
                if extracted_url:
                    return DesignImage(
                        url=extracted_url,
                        photographer="AI Illustration",
                        photographer_url="#",
                        photo_url="#",
                        width=width,
                        height=height,
                        relevance=0.95,
                        is_ai_generated=True,
                    )
            except Exception as exc:
                logger.warning(
                    "AI multimodal GDU uniform generation failed for model=%s, falling back: %s",
                    model,
                    exc,
                )

        # Secondary: OpenAI/LiteLLM /v1/images/generations
        try:
            response = await client.post(
                f"{api_base}/images/generations",
                json={
                    "model": model,
                    "prompt": prompt,
                    "n": 1,
                    "size": size,
                    "response_format": "b64_json",
                },
                headers=headers,
                timeout=timeout,
            )
            response.raise_for_status()
            data = (response.json().get("data") or [{}])[0]
            if data.get("b64_json"):
                raw_b64 = str(data["b64_json"])
                url = (
                    raw_b64
                    if raw_b64.startswith("data:image/")
                    else f"data:image/png;base64,{raw_b64}"
                )
                return DesignImage(
                    url=url,
                    photographer="AI Illustration",
                    photographer_url="#",
                    photo_url="#",
                    width=width,
                    height=height,
                    relevance=0.95,
                    is_ai_generated=True,
                )
            if data.get("url"):
                return DesignImage(
                    url=str(data["url"]),
                    photographer="AI Illustration",
                    photographer_url="#",
                    photo_url="#",
                    width=width,
                    height=height,
                    relevance=0.95,
                    is_ai_generated=True,
                )
            logger.warning(
                "AI /images/generations returned no image for model=%s", model
            )
        except httpx.HTTPStatusError as exc:
            logger.warning(
                "AI /images/generations HTTP %s for model=%s: %s",
                exc.response.status_code,
                model,
                (exc.response.text or "")[:200],
            )
        except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError) as exc:
            logger.warning(
                "AI /images/generations error for model=%s: %s", model, exc
            )

        # Fallback: Gemini multimodal image models via LiteLLM /v1/chat/completions
        try:
            chat_response = await client.post(
                f"{api_base}/chat/completions",
                json={
                    "model": model,
                    "messages": [{"role": "user", "content": prompt}],
                    "modalities": ["image", "text"],
                },
                headers=headers,
                timeout=timeout,
            )
            chat_response.raise_for_status()
            payload = chat_response.json()
            extracted_url = (
                UnsplashImageSearch._extract_image_from_chat_completion(payload)
                if isinstance(payload, dict)
                else None
            )
            if extracted_url:
                return DesignImage(
                    url=extracted_url,
                    photographer="AI Illustration",
                    photographer_url="#",
                    photo_url="#",
                    width=width,
                    height=height,
                    relevance=0.95,
                    is_ai_generated=True,
                )
            logger.warning(
                "AI /chat/completions returned no image for model=%s", model
            )
        except httpx.HTTPStatusError as exc:
            logger.warning(
                "AI /chat/completions HTTP %s for model=%s: %s",
                exc.response.status_code,
                model,
                (exc.response.text or "")[:200],
            )
        except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError) as exc:
            logger.warning(
                "AI /chat/completions error for model=%s: %s", model, exc
            )
        return None

    @staticmethod
    async def _generate_cloudflare_image(
        search_query: str,
        *,
        generation_prompt: str | None = None,
    ) -> DesignImage | None:
        """Optional AI image generation via Cloudflare Workers AI."""
        if not (settings.cf_account_id and settings.cf_api_token and settings.cf_image_model):
            return None
        prompt = _build_generation_prompt(search_query, generation_prompt)
        url = (
            f"https://api.cloudflare.com/client/v4/accounts/{settings.cf_account_id}"
            f"/ai/run/{settings.cf_image_model}"
        )
        for attempt in range(2):
            try:
                client = get_http_client()
                response = await client.post(
                    url,
                    json={"prompt": prompt, "steps": settings.cf_image_steps},
                    headers={"Authorization": f"Bearer {settings.cf_api_token}"},
                    timeout=45,
                )
                response.raise_for_status()
                content_type = response.headers.get("content-type", "").split(";", 1)[0].strip().lower()
                if content_type.startswith("image/"):
                    encoded = base64.b64encode(response.content).decode("ascii")
                    return DesignImage(
                        url=f"data:{content_type};base64,{encoded}",
                        photographer="AI Illustration",
                        photographer_url="#",
                        photo_url="#",
                        width=1024,
                        height=1024,
                        relevance=0.95,
                        is_ai_generated=True,
                    )
                payload = response.json()
                result = payload.get("result") if isinstance(payload, dict) else None
                if payload.get("success", True) and isinstance(result, dict) and result.get("image"):
                    return DesignImage(
                        url=f"data:image/jpeg;base64,{result['image']}",
                        photographer="AI Illustration",
                        photographer_url="#",
                        photo_url="#",
                        width=1024,
                        height=1024,
                        relevance=0.95,
                        is_ai_generated=True,
                    )
                logger.warning(
                    "Cloudflare Workers AI returned unexpected payload (attempt %s): keys=%s",
                    attempt + 1,
                    list(payload.keys()) if isinstance(payload, dict) else type(payload).__name__,
                )
                return None
            except httpx.HTTPStatusError as exc:
                status = exc.response.status_code
                body_snippet = (exc.response.text or "")[:200]
                logger.warning(
                    "Cloudflare Workers AI HTTP %s (attempt %s): %s",
                    status,
                    attempt + 1,
                    body_snippet,
                )
                if (status == 429 or status >= 500) and attempt == 0:
                    await asyncio.sleep(1.0)
                    continue
                return None
            except (httpx.TimeoutException, httpx.ConnectError) as exc:
                logger.warning(
                    "Cloudflare Workers AI transient error (attempt %s): %s",
                    attempt + 1,
                    exc,
                )
                if attempt == 0:
                    await asyncio.sleep(1.0)
                    continue
                return None
            except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
                logger.warning(
                    "Cloudflare Workers AI error (attempt %s): %s",
                    attempt + 1,
                    exc,
                )
                return None
        return None

    async def search(
        self,
        query: str,
        *,
        orientation: str,
        aspect_ratio: str,
        generation_prompt: str | None = None,
        excluded_urls: set[str] | None = None,
    ) -> DesignImage | None:
        if not query.strip() and not (generation_prompt and generation_prompt.strip()):
            return None

        excluded = excluded_urls or set()
        search_query = self._normalize_query(query or (generation_prompt or ""))
        if settings.cloudflare_image_only:
            return await self._generate_cloudflare_image(
                search_query, generation_prompt=generation_prompt
            )

        curated = self._search_curated_assets(search_query, excluded_urls=excluded)
        if curated is not None:
            return curated

        generated = await self._generate_ai_image(
            search_query,
            orientation=orientation,
            generation_prompt=generation_prompt,
        )
        if generated is not None:
            return generated

        cf_generated = await self._generate_cloudflare_image(
            search_query, generation_prompt=generation_prompt
        )
        if cf_generated is not None:
            return cf_generated

        if not settings.unsplash_access_key:
            return None
        desired_ratio = {
            "wide": 16 / 9,
            "landscape": 4 / 3,
            "square": 1.0,
            "portrait": 4 / 5,
            "tall": 2 / 3,
        }.get(aspect_ratio, 4 / 3)
        try:
            client = get_http_client()
            response = await client.get(
                "https://api.unsplash.com/search/photos",
                params={
                    "query": search_query,
                    "per_page": 10,
                    "orientation": orientation,
                    "content_filter": "high",
                },
                headers={
                    "Authorization": f"Client-ID {settings.unsplash_access_key}"
                },
                timeout=8,
            )
            response.raise_for_status()
            photos = response.json().get("results", [])
            query_terms = set(re.findall(r"[a-z0-9]{3,}", search_query.lower()))
            stopwords = {
                "with", "from", "into", "their", "this", "that", "students",
                "student", "university", "college", "school", "campus", "education",
                "event", "information", "about", "group", "people",
            }
            query_terms -= stopwords
            candidates = []
            for index, photo in enumerate(photos):
                user = photo.get("user", {})
                urls = photo.get("urls", {})
                links = photo.get("links", {})
                user_url = user.get("links", {}).get("html", "")
                photo_url = links.get("html", "")
                width = photo.get("width") or 0
                height = photo.get("height") or 0
                if not all((urls.get("regular"), user.get("name"), user_url, photo_url)):
                    continue
                if photo_url in excluded or urls["regular"] in excluded:
                    continue
                metadata = " ".join(
                    [
                        str(photo.get("alt_description") or ""),
                        str(photo.get("description") or ""),
                        str(photo.get("slug") or ""),
                        " ".join(
                            str(tag.get("title") or "")
                            for tag in (photo.get("tags") or [])
                            if isinstance(tag, dict)
                        ),
                    ]
                ).lower()
                metadata_terms = set(re.findall(r"[a-z0-9]{3,}", metadata))
                text_score = (
                    len(query_terms & metadata_terms) / max(1, len(query_terms))
                    if metadata_terms
                    else 0.0
                )
                # Require subject evidence, not only a matching image shape.
                if text_score < 0.12:
                    continue
                actual_ratio = width / height if width and height else desired_ratio
                ratio_score = max(
                    0.0,
                    1.0 - abs(math.log(max(actual_ratio, 0.01) / desired_ratio)) / 1.5,
                )
                position_score = 1.0 - index / max(1, len(photos))
                relevance = 0.62 * text_score + 0.28 * ratio_score + 0.10 * position_score
                if relevance < 0.22:
                    continue
                attribution_params = urlencode(
                    {
                        "utm_source": "gdu_ai_campaign_service",
                        "utm_medium": "referral",
                    }
                )
                separator = "&" if "?" in user_url else "?"
                candidates.append(
                    (
                        relevance,
                        DesignImage(
                            url=urls["regular"],
                            photographer=user["name"],
                            photographer_url=f"{user_url}{separator}{attribution_params}",
                            photo_url=photo_url,
                            width=width,
                            height=height,
                            relevance=relevance,
                        ),
                    )
                )
            return max(candidates, key=lambda item: item[0])[1] if candidates else None
        except httpx.HTTPError:
            return None
        return None
