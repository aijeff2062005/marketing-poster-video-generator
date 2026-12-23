from typing import Any

import httpx

from campaign.core.config import settings
from campaign.core.http_client import get_http_client
from campaign.providers.base import ContentProvider
from campaign.schemas.design import VisualReviewRequest, VisualReviewResult
from campaign.services.prompt_loader import load_visual_review_prompt


def _strip_toolbar_for_capture(html: str) -> str:
    """Hide the screen preview toolbar so visual QA inspects only the rendered artifact."""
    hide_css = "<style>.preview-toolbar{display:none!important;}.preview-shell{padding:12px!important;}</style>"
    if "</head>" in html:
        return html.replace("</head>", f"{hide_css}</head>", 1)
    return hide_css + html


async def capture_preview(html: str) -> bytes:
    """Render the saved draft as a clean PNG using the same Chromium engine."""
    clean_html = _strip_toolbar_for_capture(html)
    client = get_http_client()
    response = await client.post(
        f"{settings.gotenberg_base_url}/forms/chromium/screenshot/html",
        files={"files": ("index.html", clean_html.encode("utf-8"), "text/html")},
        data={
            "format": "png",
            "width": "1280",
            "height": "1600",
            "waitDelay": "1s",
        },
        timeout=60,
    )
    response.raise_for_status()
    if not response.content.startswith(b"\x89PNG\r\n\x1a\n"):
        raise ValueError("Chromium screenshot response was not a PNG")
    return response.content


async def review_preview(
    provider: ContentProvider,
    *,
    format: str,
    content: dict[str, Any],
    design_summary: str,
    design_notes: str | None,
    attempt: int,
    html: str,
) -> VisualReviewResult:
    screenshot = await capture_preview(html)
    request = VisualReviewRequest(
        format=format,  # type: ignore[arg-type]
        content_summary=str(content)[:2400],
        design_summary=design_summary,
        design_notes=design_notes,
        attempt=attempt,
    )
    raw = await provider.review_visual(
        load_visual_review_prompt(), request, screenshot
    )
    return VisualReviewResult.model_validate(raw)
