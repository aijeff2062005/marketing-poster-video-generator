import base64
from functools import lru_cache
from html import escape
from pathlib import Path
import re
from typing import Any

from campaign.core.config import settings
from campaign.schemas.design import DesignPlan, SlotDesign, contrast_ratio
from campaign.services.email_renderer import render_email_html
from campaign.services.image_search import DesignImage
from campaign.services.renderer.backdrops import (
    _brochure_style_backdrop_svg,
    _leaflet_style_backdrop_svg,
    _resolve_effective_style,
    _resolve_spread_style,
    _slot_backdrop_svg,
)
from campaign.services.renderer.css import BASE_CSS, FONT_IMPORT_CSS
from campaign.services.renderer.icons import ICON_ARROW_RIGHT, _icon_for_point

from common.brand_logos import BRAND_LOGO_DIR

LOGO_DIR = BRAND_LOGO_DIR

INTERNAL_SLOT_LABELS = {
    "front",
    "back",
    "cover",
    "insideflap",
    "insideleft",
    "insidecenter",
    "insideright",
    "emailheader",
    "emailbody",
    "keypoints",
    "cta",
    "closing",
}


def _text(value: Any) -> str:
    if isinstance(value, list):
        return "\n".join(str(item) for item in value)
    return "" if value is None else str(value)


def _clean_eyebrow(value: Any) -> str:
    text = _text(value).strip()
    if not text:
        return ""
    normalized = re.sub(r"[^a-z0-9]+", "", text.lower())
    if normalized in INTERNAL_SLOT_LABELS:
        return ""
    return text


@lru_cache(maxsize=4)
def _brand_logo_data_uri(dark_background: bool = False) -> str:
    candidates = (
        ("logo-gold-compact.png", "logo-gold-horizontal.png")
        if dark_background
        else ("logo-blue-compact.png", "logo-blue-horizontal.png")
    )
    for filename in candidates:
        path = LOGO_DIR / filename
        if path.is_file():
            encoded = base64.b64encode(path.read_bytes()).decode("ascii")
            return f"data:image/png;base64,{encoded}"
    return ""


def _is_dark_color(hex_color: str) -> bool:
    if not isinstance(hex_color, str) or not re.fullmatch(r"#[0-9a-fA-F]{6}", hex_color):
        return False
    return contrast_ratio(hex_color, "#FFFFFF") >= contrast_ratio(hex_color, "#111111")


def _brand(*, dark_background: bool = False) -> str:
    data_uri = _brand_logo_data_uri(dark_background)
    if data_uri:
        return (
            '<div class="brand brand-logo-wrap">'
            f'<img class="brand-logo" src="{data_uri}" alt="Gia Định University" />'
            '</div>'
        )
    return (
        '<div class="brand"><span class="brand-mark">G</span>'
        '<span class="brand-name">GIA ĐỊNH<br>UNIVERSITY</span></div>'
    )


def _image_markup(
    image: DesignImage | None,
    class_name: str,
    *,
    motif: str,
    slot: str = "default",
) -> str:
    if image is None:
        if settings.cloudflare_image_only:
            return ""
        variant = sum(ord(ch) for ch in slot) % 4
        uid = re.sub(r"[^a-z0-9]", "", slot.lower()) or "s"
        if variant == 0:
            shapes = (
                f'<circle cx="585" cy="95" r="150" fill="var(--palette-accent)" opacity=".22"/>'
                f'<circle cx="585" cy="95" r="95" fill="var(--palette-accent)" opacity=".34"/>'
                f'<path d="M0 320 L260 190 L510 340 L720 230 L720 420 L0 420 Z" fill="var(--palette-surface)" opacity=".12"/>'
                f'<path d="M0 365 L320 260 L720 350 L720 420 L0 420 Z" fill="var(--palette-accent)" opacity=".75"/>'
            )
        elif variant == 1:
            shapes = (
                f'<polygon points="0,0 440,0 260,420 0,420" fill="var(--palette-surface)" opacity=".08"/>'
                f'<polygon points="480,0 720,0 720,260" fill="var(--palette-accent)" opacity=".72"/>'
                f'<rect x="52" y="290" width="220" height="14" rx="7" fill="var(--palette-accent)" opacity=".85"/>'
                f'<rect x="52" y="320" width="140" height="10" rx="5" fill="var(--palette-surface)" opacity=".45"/>'
            )
        elif variant == 2:
            shapes = (
                f'<circle cx="140" cy="340" r="180" fill="none" stroke="var(--palette-accent)" stroke-width="24" opacity=".28"/>'
                f'<circle cx="140" cy="340" r="110" fill="none" stroke="var(--palette-surface)" stroke-width="6" opacity=".25"/>'
                f'<path d="M410 420 L570 110 L720 420 Z" fill="var(--palette-accent)" opacity=".65"/>'
                f'<circle cx="570" cy="110" r="32" fill="var(--palette-surface)" opacity=".3"/>'
            )
        else:
            shapes = (
                f'<path d="M0 240 Q180 140 360 240 T720 220 L720 420 L0 420 Z" fill="var(--palette-surface)" opacity=".14"/>'
                f'<path d="M0 310 Q220 230 440 310 T720 290 L720 420 L0 420 Z" fill="var(--palette-accent)" opacity=".78"/>'
                f'<rect x="520" y="54" width="130" height="130" rx="24" transform="rotate(15 585 119)" '
                f'fill="none" stroke="var(--palette-surface)" stroke-width="6" opacity=".28"/>'
            )
        return (
            f'<div class="photo-frame {class_name} vector-fallback motif-{escape(motif)}" role="img" '
            'aria-label="Minh họa đồ họa hình học">'
            '<svg viewBox="0 0 720 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'
            '<defs>'
            f'<linearGradient id="gduBg-{uid}" x1="0" y1="0" x2="1" y2="1">'
            '<stop offset="0%" stop-color="var(--palette-primary)"/>'
            '<stop offset="100%" stop-color="var(--palette-secondary)"/>'
            '</linearGradient>'
            f'<pattern id="gduDots-{uid}" width="24" height="24" patternUnits="userSpaceOnUse">'
            '<circle cx="4" cy="4" r="1.5" fill="var(--palette-surface)" fill-opacity=".2"/>'
            '</pattern>'
            '</defs>'
            f'<rect width="720" height="420" fill="url(#gduBg-{uid})"/>'
            f'<rect width="720" height="420" fill="url(#gduDots-{uid})"/>'
            f'{shapes}</svg></div>'
        )
    src = escape(image.url, quote=True)
    return f'<div class="photo-frame {class_name}"><img src="{src}" alt="Ảnh minh họa giáo dục"></div>'


def _body_markup(text: str) -> str:
    """Format dense multi-line Label: Value blocks into a scannable 2-column grid."""
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    entries: list[tuple[str, str]] = []
    for line in lines:
        match = re.match(r"^([^:\n]{2,42}):\s+(.+)$", line)
        if not match:
            continue
        label = match.group(1).strip()
        value = match.group(2).strip()
        if label.lower() in {"http", "https"}:
            continue
        entries.append((label, value))
    if len(entries) < 4:
        return f'<div class="design-block design-block-body">{escape(text)}</div>'

    is_wide = [len(value) > 65 or len(label) > 26 for label, value in entries]
    run_start: int | None = None
    for idx, wide in enumerate(is_wide):
        if not wide and run_start is None:
            run_start = idx
        elif wide and run_start is not None:
            if (idx - run_start) % 2 == 1:
                is_wide[idx - 1] = True
            run_start = None
    if run_start is not None and (len(is_wide) - run_start) % 2 == 1:
        is_wide[-1] = True

    cards = []
    for (label, value), wide in zip(entries, is_wide):
        wide_class = " fact-wide" if wide else ""
        icon = _icon_for_point(value, label=label)
        cards.append(
            f'<div class="fact-card{wide_class}">'
            f'<span class="fact-icon">{icon}</span>'
            f'<div class="fact-copy">'
            f'<span class="fact-label">{escape(label)}</span>'
            f'<span class="fact-value">{escape(value)}</span>'
            f'</div></div>'
        )
    return f'<div class="design-block design-block-body structured-facts-grid">{"".join(cards)}</div>'


def _format_plain_point(point: str) -> str:
    if ":" in point:
        head, tail = point.split(":", 1)
        if 1 <= len(head.strip()) <= 42 and tail.strip():
            return (
                f'<span class="kp-text"><span class="kp-title">{escape(head.strip())}</span>'
                f'<span class="kp-desc">{escape(tail.strip())}</span></span>'
            )
    return f'<span class="kp-text"><span class="kp-desc">{escape(point)}</span></span>'


def _format_tile_point(point: str) -> str:
    if ":" in point:
        head, tail = point.split(":", 1)
        label = head.strip()
        value = tail.strip()
        if 2 <= len(label) <= 36 and value and "http" not in label.lower():
            return (
                f'<span class="kp-tile-label">{escape(label)}</span>'
                f'<span class="kp-tile-value">{escape(value)}</span>'
            )
    return f'<span class="kp-tile-value">{escape(point)}</span>'


def _key_points(
    points: Any,
    class_name: str = "key-points",
    information_style: str = "plain",
) -> str:
    if not isinstance(points, list):
        return ""
    items = [str(point).strip() for point in points if str(point).strip()]
    if not items:
        return ""
    if information_style == "plain":
        rendered_items = "".join(
            f'<li><span class="kp-icon">{_icon_for_point(point)}</span>{_format_plain_point(point)}</li>'
            for point in items
        )
    elif information_style == "tiles":
        rendered_items = "".join(
            f"<li>{_format_tile_point(point)}</li>" for point in items
        )
    else:
        rendered_items = "".join(f"<li>{escape(point)}</li>" for point in items)
    return f'<ul class="{class_name} info-{escape(information_style)}">{rendered_items}</ul>'


def _slot_color_style(design: SlotDesign) -> str:
    return (
        f"--slot-bg:var(--palette-{escape(design.background_token)});"
        f"--slot-text:var(--palette-{escape(design.text_token)});"
        f"--slot-accent:var(--palette-{escape(design.accent_token)});"
    )


def _slot_data(format: str, content: dict[str, Any]) -> dict[str, dict[str, Any]]:
    if format == "brochure":
        return {
            section.get("slot", ""): {
                "heading": section.get("heading"),
                "body": section.get("body"),
                "key_points": section.get("key_points", []),
                "brand": section.get("brand", False),
                "eyebrow": _clean_eyebrow(section.get("eyebrow")),
                "cta": section.get("cta_label"),
            }
            for section in content.get("sections", [])
            if isinstance(section, dict)
        }
    if format == "leaflet":
        result = {}
        for slot in ("front", "back"):
            panel = content.get(slot, {})
            if isinstance(panel, dict):
                result[slot] = {
                    "heading": panel.get("heading"),
                    "body": panel.get("body"),
                    "key_points": panel.get("key_points", []),
                    "brand": True,
                    "eyebrow": _clean_eyebrow(panel.get("eyebrow")),
                    "cta": content.get("cta_label") if slot == "front" else None,
                }
        return result
    raise ValueError(f"Unsupported design format: {format}")


def _render_slot(
    data: dict[str, Any],
    design: SlotDesign,
    image: DesignImage | None,
    *,
    use_image: bool,
    visual_motif: str,
    include_backdrop: bool = True,
    palette_tokens: dict[str, str] | None = None,
) -> str:
    slot_bg_hex = (palette_tokens or {}).get(design.background_token, "")
    brand_on_dark = (
        _is_dark_color(slot_bg_hex)
        if slot_bg_hex
        else design.background_token == "primary"
    )
    if design.image_placement == "background" and use_image and image is not None:
        brand_on_dark = True
    eyebrow_text = _clean_eyebrow(data.get("eyebrow"))
    available = {
        "brand": bool(data.get("brand")) or "brand" in design.block_order,
        "image": use_image and design.image_placement != "none",
        "eyebrow": bool(eyebrow_text),
        "preheader": bool(_text(data.get("preheader")).strip()),
        "heading": bool(_text(data.get("heading")).strip()),
        "body": bool(_text(data.get("body")).strip()),
        "key_points": bool(data.get("key_points")),
        "cta": bool(_text(data.get("cta")).strip()),
        "closing": bool(_text(data.get("closing")).strip()),
    }
    order = [block for block in design.block_order if available.get(block, False)]
    # Preserve all supplied copy even if a model omits its block from the plan.
    # Brand marks are an anchor, so never append a missing mark after the copy.
    if available.get("brand") and "brand" not in order:
        order.insert(0, "brand")
    for block in ("brand", "eyebrow", "preheader", "heading", "body", "key_points", "cta", "closing"):
        if available.get(block) and block not in order:
            order.append(block)
    if available["image"] and "image" not in order:
        if design.image_placement == "top":
            order.insert(0, "image")
        elif design.image_placement == "bottom":
            order.append("image")
        elif design.image_placement == "center":
            insert_at = order.index("heading") + 1 if "heading" in order else 1
            order.insert(insert_at, "image")
        else:
            order.insert(1, "image")

    background_image_html = ""
    if available["image"] and design.image_placement == "background":
        bg_markup = _image_markup(image, "slot-image", motif=visual_motif, slot=design.slot)
        if bg_markup:
            background_image_html = (
                '<div class="design-block design-block-image slot-bg-image">'
                f'{bg_markup}</div>'
            )
        order = [block for block in order if block != "image"]

    pieces = []
    for block in order:
        if block == "brand":
            pieces.append(
                f'<div class="design-block design-block-brand">{_brand(dark_background=brand_on_dark)}</div>'
            )
        elif block == "image":
            img_markup = _image_markup(image, "slot-image", motif=visual_motif, slot=design.slot)
            if img_markup:
                pieces.append(f'<div class="design-block design-block-image">{img_markup}</div>')
        elif block == "eyebrow":
            pieces.append(f'<div class="design-block design-block-eyebrow">{escape(eyebrow_text)}</div>')
        elif block == "preheader":
            pieces.append(
                f'<div class="design-block design-block-preheader">{escape(_text(data.get("preheader")))}</div>'
            )
        elif block == "heading":
            heading_text = _text(data.get("heading"))
            if design.emphasis != "primary":
                h_icon = _icon_for_point(heading_text, label=heading_text)
                pieces.append(
                    f'<h2 class="design-block design-block-heading">'
                    f'<span class="heading-with-icon">'
                    f'<span class="heading-icon-badge">{h_icon}</span>'
                    f'<span>{escape(heading_text)}</span>'
                    f'</span></h2>'
                )
            else:
                pieces.append(
                    f'<h2 class="design-block design-block-heading">{escape(heading_text)}</h2>'
                )
        elif block == "body":
            pieces.append(_body_markup(_text(data.get("body"))))
        elif block == "key_points":
            pieces.append(
                _key_points(
                    data.get("key_points"),
                    "design-block design-block-key-points key-points",
                    information_style=design.information_style,
                )
            )
        elif block == "cta":
            pieces.append(
                f'<div class="design-block design-block-cta">{escape(_text(data.get("cta")))}'
                f'<span class="cta-arrow">{ICON_ARROW_RIGHT}</span></div>'
            )
        elif block == "closing":
            pieces.append(
                f'<div class="design-block design-block-closing">{escape(_text(data.get("closing")))}</div>'
            )

    focus_y = 25 if (design.image_focus_x == 50 and design.image_focus_y == 50) else design.image_focus_y
    classes = " ".join(
        (
            "design-slot",
            f"composition-{design.composition}",
            f"density-{design.density}",
            f"emphasis-{design.emphasis}",
            f"image-placement-{design.image_placement}",
            f"align-{design.alignment}",
            f"valign-{design.vertical_alignment}",
            f"width-{design.content_width}",
            f"info-{design.information_style}",
            f"cta-{design.cta_style}",
            f"surface-{design.surface_style}",
            f"bg-{design.background_style}",
            f"decoration-{design.decoration}",
            f"image-ratio-{design.image_ratio}",
            f"image-shape-{design.image_shape}",
        )
    )
    backdrop_svg = _slot_backdrop_svg(design.background_style, design.slot) if include_backdrop else ""
    return (
        f'<section class="{classes}" data-slot="{escape(design.slot, quote=True)}" '
        f'style="{_slot_color_style(design)}'
        f"--image-focus:{design.image_focus_x}% {focus_y}%;"
        f'--image-fit:{design.image_fit};">'
        f'{backdrop_svg}{background_image_html}<div class="slot-flow">{"".join(pieces)}</div></section>'
    )


def _render_content(
    format: str,
    content: dict[str, Any],
    plan: DesignPlan,
    images: dict[str, DesignImage],
    *,
    effective_style: str | None = None,
) -> str:
    slot_data = _slot_data(format, content)
    designs = {slot_design.slot: slot_design for slot_design in plan.slot_designs}
    rendered = []
    image_slots = {item.slot for item in plan.image_queries}
    for slot in plan.slot_order:
        data = slot_data.get(slot, {})
        design = designs[slot]
        wants_image = design.image_placement != "none" or "image" in design.block_order
        use_image = wants_image and slot in image_slots
        body = _render_slot(
            data,
            design,
            images.get(slot),
            use_image=use_image,
            visual_motif=plan.visual_motif,
            include_backdrop=(format != "leaflet"),
            palette_tokens=plan.palette.tokens,
        )
        if format == "brochure":
            rendered.append(
                f'<article class="brochure-panel" data-slot="{escape(slot, quote=True)}" '
                f'style="{_slot_color_style(design)}">{body}</article>'
            )
        elif format == "leaflet":
            rendered.append(
                f'<article class="leaflet-page" data-slot="{escape(slot, quote=True)}" '
                f'style="{_slot_color_style(design)}">{body}</article>'
            )
        else:
            rendered.append(body)

    if format == "brochure":
        spread_style = _resolve_spread_style(plan)
        return (
            '<main class="brochure-preview">'
            f'<section class="brochure-spread spread-style-{escape(spread_style)}" aria-label="Mặt ngoài">'
            f'{"".join(rendered[:3])}{_brochure_style_backdrop_svg(effective_style, spread_style, "out")}</section>'
            f'<section class="brochure-spread spread-style-{escape(spread_style)}" aria-label="Mặt trong">'
            f'{"".join(rendered[3:6])}{_brochure_style_backdrop_svg(effective_style, spread_style, "in")}</section>'
            "</main>"
        )
    return (
        '<main class="leaflet-preview">'
        f'<section class="leaflet-spread" aria-label="Leaflet 2 mặt">'
        f'{_leaflet_style_backdrop_svg(effective_style, "lf")}{"".join(rendered)}'
        '</section></main>'
    )


def render_design(
    format: str,
    content: dict[str, Any],
    plan: DesignPlan,
    *,
    image: dict[str, DesignImage] | None = None,
    design_id: str,
    preview_token: str,
    style_id: str | None = None,
) -> str:
    if format == "email":
        email_html, _ = render_email_html(content, plan, image or {})
        return email_html
    palette = plan.palette.tokens
    page_sizes = {"brochure": "A4 landscape", "leaflet": "A4 landscape"}
    if format not in page_sizes:
        raise ValueError(f"Unsupported design format: {format}")
    page_size = page_sizes[format]
    effective_style = _resolve_effective_style(format, plan, style_id)
    body = _render_content(
        format, content, plan, image or {}, effective_style=effective_style
    )
    token_css = "".join(
        f"--palette-{name}:{value};" for name, value in palette.items()
    )
    typography = plan.typography
    typography_classes = " ".join(
        (
            f"type-scale-{typography.scale}",
            f"heading-weight-{typography.heading_weight}",
            f"letter-style-{typography.letter_style}",
            f"font-heading-{typography.heading_family}",
            f"font-body-{typography.body_family}",
        )
    )
    style_class = f"style-{effective_style}" if effective_style else ""
    shell_classes = " ".join(
        part for part in (
            "preview-shell",
            f"format-{format}",
            style_class,
            f"motif-{plan.visual_motif}",
            f"spacing-{plan.spacing}",
            f"shape-{plan.shape_language}",
            f"decorative-language-{plan.decorative_language}",
            typography_classes,
        )
        if part
    )
    hint_style = f" · {escape(effective_style)}" if effective_style else ""

    preview_path = f"/v1/designs/{escape(design_id)}/preview?token={escape(preview_token)}"
    return f"""<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GDU {escape(format.title())} Preview</title><style>{FONT_IMPORT_CSS}
@page {{ size: {page_size}; margin: 0; }}
:root{{{token_css}
--primary:var(--palette-primary);--accent:var(--palette-accent);--page-bg:var(--palette-background);}}
{BASE_CSS}
body {{ background: var(--page-bg); }}
</style></head><body>
<main class="{shell_classes}">
<nav class="preview-toolbar"><button onclick="window.print()">In / Lưu PDF</button>
<a href="{preview_path}" target="_blank" rel="noopener">Mở preview riêng</a>
<span class="hint">Bản nháp thiết kế giáo dục · {escape(plan.theme_variant)}{hint_style}</span></nav>
{body}
</main></body></html>"""
