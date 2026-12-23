import base64
import json
import re
from typing import Any

import httpx
from pydantic import BaseModel

from campaign.core.config import settings
from campaign.core.http_client import get_http_client
from campaign.providers.base import ContentProvider

CODE_FENCE_RE = re.compile(r"^\s*```(?:json)?\s*([\s\S]*?)\s*```\s*$", re.IGNORECASE)


class ProviderConfigurationError(RuntimeError):
    pass


class ProviderResponseError(RuntimeError):
    pass


def _parse_json_object(content: str) -> dict[str, Any]:
    """Parse a JSON object, tolerating markdown code fences or surrounding prose."""
    stripped = content.strip()
    try:
        parsed = json.loads(stripped)
        if isinstance(parsed, dict):
            return parsed
    except ValueError:
        pass

    fence_match = CODE_FENCE_RE.match(stripped)
    if fence_match:
        candidate = fence_match.group(1).strip()
        try:
            parsed = json.loads(candidate)
            if isinstance(parsed, dict):
                return parsed
        except ValueError:
            stripped = candidate

    start = stripped.find("{")
    end = stripped.rfind("}")
    if start != -1 and end > start:
        parsed = json.loads(stripped[start : end + 1])
        if isinstance(parsed, dict):
            return parsed
    raise ValueError("LLM Gate response did not contain a JSON object")


class LlmGateProvider(ContentProvider):
    """Calls the company's OpenAI-compatible LiteLLM/LLM Gate endpoint."""

    name = "llm-gate"

    def __init__(self) -> None:
        if not all(
            (
                settings.llm_gate_base_url,
                settings.llm_gate_api_key,
                settings.llm_gate_model,
            )
        ):
            raise ProviderConfigurationError(
                "LLM_GATE_BASE_URL, LLM_GATE_API_KEY, and LLM_GATE_MODEL are required"
            )

    async def generate_json(
        self,
        content_type: str,
        prompt: str,
        request: BaseModel,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "model": settings.llm_gate_model,
            "temperature": 0.6,
            "messages": [
                {"role": "system", "content": prompt},
                {
                    "role": "user",
                    "content": json.dumps(request.model_dump(), ensure_ascii=False),
                },
            ],
        }
        if settings.llm_gate_json_mode:
            payload["response_format"] = {"type": "json_object"}
        try:
            client = get_http_client()
            response = await client.post(
                f"{settings.llm_gate_base_url}/chat/completions",
                json=payload,
                headers={
                    "Authorization": f"Bearer {settings.llm_gate_api_key}"
                },
                timeout=settings.llm_timeout_seconds,
            )
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"]
            if not isinstance(content, str):
                raise ProviderResponseError("LLM Gate returned no text content")
            return _parse_json_object(content)
        except ProviderResponseError:
            raise
        except httpx.TimeoutException as error:
            raise ProviderResponseError(
                "LLM Gate request timed out; check the gateway and timeout setting"
            ) from error
        except httpx.HTTPStatusError as error:
            raise ProviderResponseError(
                f"LLM Gate returned HTTP {error.response.status_code}; "
                "check the endpoint, API key, model, and request format"
            ) from error
        except httpx.RequestError as error:
            raise ProviderResponseError(
                "Could not connect to LLM Gate; check the base URL and network access"
            ) from error
        except (KeyError, IndexError, TypeError, ValueError) as error:
            raise ProviderResponseError(
                "LLM Gate response was not valid JSON in the expected content schema"
            ) from error

    async def review_visual(
        self,
        prompt: str,
        request: BaseModel,
        screenshot: bytes,
    ) -> dict[str, Any]:
        """Ask the configured multimodal model to inspect the rendered preview."""
        if not screenshot:
            raise ProviderResponseError("Visual review received an empty screenshot")
        encoded = base64.b64encode(screenshot).decode("ascii")
        payload: dict[str, Any] = {
            "model": settings.llm_gate_model,
            "temperature": 0.0,
            "messages": [
                {"role": "system", "content": prompt},
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": json.dumps(
                                request.model_dump(), ensure_ascii=False
                            ),
                        },
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:image/png;base64,{encoded}"
                            },
                        },
                    ],
                },
            ],
        }
        if settings.llm_gate_json_mode:
            payload["response_format"] = {"type": "json_object"}
        try:
            client = get_http_client()
            response = await client.post(
                f"{settings.llm_gate_base_url}/chat/completions",
                json=payload,
                headers={"Authorization": f"Bearer {settings.llm_gate_api_key}"},
                timeout=settings.llm_timeout_seconds,
            )
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"]
            if not isinstance(content, str):
                raise ProviderResponseError("LLM Gate returned no visual review text")
            return _parse_json_object(content)
        except ProviderResponseError:
            raise
        except httpx.TimeoutException as error:
            raise ProviderResponseError("LLM Gate visual review timed out") from error
        except httpx.HTTPStatusError as error:
            raise ProviderResponseError(
                f"LLM Gate visual review returned HTTP {error.response.status_code}"
            ) from error
        except httpx.RequestError as error:
            raise ProviderResponseError(
                "Could not connect to LLM Gate for visual review"
            ) from error
        except (KeyError, IndexError, TypeError, ValueError) as error:
            raise ProviderResponseError(
                "LLM Gate visual review was not valid JSON"
            ) from error
