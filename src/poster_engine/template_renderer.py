from __future__ import annotations

import io
import textwrap
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFont, ImageOps

from common.brand_logos import brand_logo_bytes

TEMPLATES = {
    "campus-modern": {
        "name": "Campus Modern",
        "description": "Ảnh toàn khung, gradient tối và điểm nhấn xanh hiện đại.",
        "accent": "#45D6B5",
        "panel": "bottom",
    },
    "campus-clean": {
        "name": "Campus Clean",
        "description": "Bố cục sáng, tối giản cho trường học và cơ sở vật chất.",
        "accent": "#2563EB",
        "panel": "top",
    },
    "campus-bold": {
        "name": "Campus Bold",
        "description": "Tiêu đề lớn, tương phản cao cho sự kiện và tuyển sinh.",
        "accent": "#FFCC33",
        "panel": "center",
    },
}


def list_templates() -> list[dict[str, str]]:
    return [
        {"id": template_id, "name": item["name"], "description": item["description"]}
        for template_id, item in TEMPLATES.items()
    ]


def render_template(
    *,
    prompt: str,
    template_id: str,
    width: int,
    height: int,
    reference_image: bytes | None,
) -> bytes:
    config = TEMPLATES.get(template_id)
    if config is None:
        raise ValueError("Poster template does not exist.")
    canvas = _background(reference_image, width, height)
    draw = ImageDraw.Draw(canvas, "RGBA")
    panel = config["panel"]
    if panel == "top":
        box = (0, 0, width, int(height * 0.44))
    elif panel == "center":
        box = (0, int(height * 0.22), width, int(height * 0.78))
    else:
        box = (0, int(height * 0.52), width, height)
    draw.rectangle(box, fill=(8, 20, 36, 220))
    margin = max(48, width // 14)
    cursor_y = box[1] + margin
    logo_raw = brand_logo_bytes("gold-horizontal")
    if logo_raw:
        with Image.open(io.BytesIO(logo_raw)) as logo_img:
            logo_rgba = logo_img.convert("RGBA")
            logo_h = max(44, height // 18)
            logo_w = max(1, int(round(logo_rgba.width * (logo_h / max(logo_rgba.height, 1)))))
            logo_resized = logo_rgba.resize((logo_w, logo_h), Image.Resampling.LANCZOS)
            canvas.paste(logo_resized, (margin, cursor_y), logo_resized)
            cursor_y += logo_h + max(20, height // 60)
    accent_height = max(8, height // 120)
    draw.rounded_rectangle(
        (margin, cursor_y, margin + width // 5, cursor_y + accent_height),
        radius=accent_height // 2,
        fill=config["accent"],
    )
    title_font = _font(max(42, width // 14), bold=True)
    body_font = _font(max(24, width // 34), bold=False)
    title, body = _split_copy(prompt)
    y = cursor_y + accent_height + max(24, height // 55)
    title_lines = _wrap(draw, title, title_font, width - margin * 2, max_lines=4)
    draw.multiline_text(
        (margin, y),
        "\n".join(title_lines),
        font=title_font,
        fill="white",
        spacing=max(8, height // 100),
    )
    title_box = draw.multiline_textbbox(
        (margin, y),
        "\n".join(title_lines),
        font=title_font,
        spacing=max(8, height // 100),
    )
    if body:
        body_y = title_box[3] + max(20, height // 60)
        body_lines = _wrap(draw, body, body_font, width - margin * 2, max_lines=4)
        draw.multiline_text(
            (margin, body_y),
            "\n".join(body_lines),
            font=body_font,
            fill=(230, 238, 245, 255),
            spacing=max(6, height // 130),
        )
    output = io.BytesIO()
    canvas.save(output, format="PNG", optimize=True)
    return output.getvalue()


def _background(reference_image: bytes | None, width: int, height: int) -> Image.Image:
    if reference_image:
        with Image.open(io.BytesIO(reference_image)) as source:
            fitted = ImageOps.fit(
                ImageOps.exif_transpose(source).convert("RGB"),
                (width, height),
                method=Image.Resampling.LANCZOS,
            )
            return ImageEnhance.Contrast(fitted).enhance(1.05)
    canvas = Image.new("RGB", (width, height), "#18304A")
    draw = ImageDraw.Draw(canvas)
    for y in range(height):
        ratio = y / max(height - 1, 1)
        draw.line((0, y, width, y), fill=(24 + int(18 * ratio), 48 + int(25 * ratio), 74 + int(28 * ratio)))
    return canvas


def _split_copy(prompt: str) -> tuple[str, str]:
    normalized = " ".join(prompt.split())
    for separator in ("\n", ". ", " - ", ": "):
        if separator in normalized:
            title, body = normalized.split(separator, 1)
            return title[:140], body[:320]
    return normalized[:140], normalized[140:460]


def _font(size: int, *, bold: bool) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    names = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf",
    ]
    for name in names:
        if Path(name).is_file():
            return ImageFont.truetype(name, size=size)
    return ImageFont.load_default()


def _wrap(draw: ImageDraw.ImageDraw, text: str, font, max_width: int, *, max_lines: int) -> list[str]:
    words = textwrap.wrap(text, width=34) or [text]
    lines: list[str] = []
    current = ""
    for fragment in words:
        candidate = f"{current} {fragment}".strip()
        if draw.textbbox((0, 0), candidate, font=font)[2] <= max_width:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = fragment
        if len(lines) >= max_lines:
            break
    if current and len(lines) < max_lines:
        lines.append(current)
    return lines[:max_lines]
