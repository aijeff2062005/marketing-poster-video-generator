from __future__ import annotations

import base64
import io
import json
import urllib.error
import urllib.request
from dataclasses import dataclass

from PIL import Image, ImageOps

from common.env import get_env, get_env_optional


@dataclass(frozen=True)
class ReferenceImage:
    content_type: str
    data: bytes


class PosterGenerationError(RuntimeError):
    pass


class PosterImageClient:
    """Generate one composed poster through an OpenAI-compatible image gateway."""

    def __init__(self) -> None:
        self.base_url = get_env("POSTER_LLM_BASE_URL").rstrip("/")
        self.api_key = get_env("POSTER_LLM_API_KEY")
        self.model = get_env_optional("POSTER_IMAGE_MODEL") or "gemini-3.1-flash-image"
        self.timeout = float(get_env_optional("POSTER_GENERATION_TIMEOUT_SEC") or "300")

    def generate(
        self,
        *,
        prompt: str,
        references: list[ReferenceImage],
        aspect_ratio: str,
        image_size: str,
    ) -> bytes:
        content: list[dict] = [{"type": "text", "text": prompt}]
        for reference in references:
            encoded = base64.b64encode(reference.data).decode("ascii")
            content.append(
                {
                    "type": "image_url",
                    "image_url": {
                        "url": f"data:{reference.content_type};base64,{encoded}",
                    },
                }
            )
        payload = {
            "model": self.model,
            "messages": [{"role": "user", "content": content}],
            "modalities": ["image", "text"],
            "stream": False,
            "image_config": {
                "aspect_ratio": aspect_ratio,
                "image_size": image_size,
            },
        }
        request = urllib.request.Request(
            f"{self.base_url}/chat/completions",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=self.timeout) as response:
                result = json.loads(response.read())
        except urllib.error.HTTPError as exc:
            raise PosterGenerationError(f"Image gateway returned HTTP {exc.code}.") from exc
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            raise PosterGenerationError("Image gateway request failed.") from exc
        image_url = self._image_url(result)
        if image_url.startswith("data:"):
            try:
                return base64.b64decode(image_url.split(",", 1)[1], validate=True)
            except (ValueError, base64.binascii.Error) as exc:
                raise PosterGenerationError("Image gateway returned invalid image data.") from exc
        try:
            with urllib.request.urlopen(image_url, timeout=self.timeout) as response:
                return response.read()
        except (urllib.error.URLError, TimeoutError) as exc:
            raise PosterGenerationError("Could not download the generated image.") from exc

    @staticmethod
    def _image_url(payload: dict) -> str:
        try:
            value = payload["choices"][0]["message"]["images"][0]["image_url"]["url"]
        except (KeyError, IndexError, TypeError) as exc:
            raise PosterGenerationError("Image gateway response contains no image.") from exc
        if not isinstance(value, str) or not value:
            raise PosterGenerationError("Image gateway returned an invalid image URL.")
        return value


def normalize_png(image_bytes: bytes, width: int, height: int) -> bytes:
    try:
        with Image.open(io.BytesIO(image_bytes)) as source:
            image = ImageOps.exif_transpose(source).convert("RGB")
            normalized = ImageOps.fit(image, (width, height), method=Image.Resampling.LANCZOS)
            output = io.BytesIO()
            normalized.save(output, format="PNG", optimize=True)
            return output.getvalue()
    except (OSError, ValueError) as exc:
        raise PosterGenerationError("Generated image is not a valid raster image.") from exc
