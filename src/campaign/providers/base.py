from typing import Any, Protocol

from pydantic import BaseModel


class ContentProvider(Protocol):
    name: str

    async def generate_json(
        self,
        content_type: str,
        prompt: str,
        request: BaseModel,
    ) -> dict[str, Any]: ...

    async def review_visual(
        self,
        prompt: str,
        request: BaseModel,
        screenshot: bytes,
    ) -> dict[str, Any]: ...

