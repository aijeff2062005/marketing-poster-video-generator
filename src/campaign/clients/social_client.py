"""Server-to-server HTTP client for Social Publishing Service."""

import os
from typing import Any
import httpx
from fastapi import HTTPException

SOCIAL_SERVICE_URL = os.getenv("SOCIAL_SERVICE_URL", "http://127.0.0.1:8010").rstrip("/")
SOCIAL_SERVICE_API_KEY = os.getenv("SOCIAL_SERVICE_API_KEY", "dev-internal-api-key")


class SocialPublishingClient:
    def __init__(self, base_url: str = SOCIAL_SERVICE_URL, api_key: str = SOCIAL_SERVICE_API_KEY) -> None:
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key

    async def request(
        self,
        method: str,
        path: str,
        *,
        params: dict[str, Any] | None = None,
        json_body: Any | None = None,
        timeout: float = 30.0,
    ) -> Any:
        url = f"{self.base_url}{path}"
        headers = {"X-API-Key": self.api_key, "Content-Type": "application/json"}
        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                resp = await client.request(method, url, headers=headers, params=params, json=json_body)
        except httpx.HTTPError as exc:
            raise HTTPException(status_code=502, detail=f"Social Publishing Service unavailable: {exc}") from exc

        if not resp.content:
            data: Any = {}
        else:
            try:
                data = resp.json()
            except ValueError:
                data = {"detail": resp.text}
        if resp.status_code >= 400:
            detail = data.get("detail", data) if isinstance(data, dict) else data
            raise HTTPException(status_code=resp.status_code, detail=detail)
        return data


social_client = SocialPublishingClient()
