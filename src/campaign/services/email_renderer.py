import base64
from functools import lru_cache
from html import escape
from pathlib import Path
import re
from typing import Any

from campaign.schemas.design import DesignPlan, contrast_ratio
from campaign.services.image_search import DesignImage

MAX_EMAIL_BYTES = 100 * 1024
SAFE_IMAGE_URL_RE = re.compile(r"^(?:https?://|data:image/)", re.IGNORECASE)
SAFE_FONT_STACK = "Arial, Helvetica, sans-serif"
SERIF_FONT_STACK = "Georgia, 'Times New Roman', serif"
from common.brand_logos import BRAND_LOGO_DIR

LOGO_DIR = BRAND_LOGO_DIR
SUPPORTED_EMAIL_STYLES = (
    "promo-inverted-pyramid",
    "editorial-newsletter",
    "modular-card-ecommerce",
    "saas-product-launch",
    "dark-mode-native",
    "zigzag-story-email",
)
DEFAULT_EMAIL_STYLE = "promo-inverted-pyramid"


@lru_cache(maxsize=4)
def _email_logo_data_uri(dark_background: bool = True) -> str:
    filename = "logo-gold-compact.png" if dark_background else "logo-blue-compact.png"
    path = LOGO_DIR / filename
    if not path.is_file():
        return ""
    return f"data:image/png;base64,{base64.b64encode(path.read_bytes()).decode('ascii')}"


def _text(value: Any) -> str:
    return str(value).strip() if value is not None else ""


def _resolve_email_style(style_id: str | None, plan: DesignPlan) -> str:
    candidate = (style_id or plan.style_id or DEFAULT_EMAIL_STYLE).strip().lower()
    if candidate in SUPPORTED_EMAIL_STYLES:
        return candidate
    return DEFAULT_EMAIL_STYLE


def _split_paragraphs(text: str) -> list[str]:
    return [part.strip() for part in text.splitlines() if part.strip()]


def _paragraphs_html(
    text: str,
    *,
    color: str,
    font_size: int = 15,
    line_height: float = 1.6,
    align: str = "left",
) -> str:
    parts = _split_paragraphs(text)
    if not parts:
        return ""
    rendered = []
    for index, part in enumerate(parts):
        margin_bottom = "0" if index == len(parts) - 1 else "12px"
        rendered.append(
            f'<p style="margin:0 0 {margin_bottom};font-family:{SAFE_FONT_STACK};'
            f'font-size:{font_size}px;line-height:{line_height};color:{color};text-align:{align};">{escape(part)}</p>'
        )
    return "".join(rendered)


def _brand_logo_html(
    *,
    dark_background: bool,
    primary: str,
    accent: str,
    on_primary: str,
    height: int = 54,
    centered: bool = True,
) -> str:
    logo_uri = _email_logo_data_uri(dark_background=dark_background)
    img_margin = "0 auto" if centered else "0"
    if logo_uri:
        return (
            f'<img src="{logo_uri}" alt="Trường Đại học Gia Định" height="{height}" '
            f'style="display:block;height:{height}px;width:auto;max-width:260px;margin:{img_margin};'
            f'border:0;outline:none;text-decoration:none;" />'
        )
    text_color = on_primary if dark_background else primary
    align_attr = 'align="center"' if centered else ""
    table_style = "margin:0 auto;border-collapse:collapse;" if centered else "border-collapse:collapse;"
    return (
        f'<table role="presentation" cellpadding="0" cellspacing="0" border="0" {align_attr} style="{table_style}">'
        f'<tr>'
        f'<td width="42" valign="middle">'
        f'<table role="presentation" width="34" height="34" cellpadding="0" cellspacing="0" border="0" style="border:2px solid {accent};border-collapse:collapse;">'
        f'<tr><td align="center" valign="middle" style="font-family:{SAFE_FONT_STACK};font-size:15px;font-weight:bold;color:{accent};line-height:1;">G</td></tr>'
        f'</table>'
        f'</td>'
        f'<td valign="middle" style="font-family:{SAFE_FONT_STACK};font-size:13px;font-weight:bold;letter-spacing:0.8px;text-transform:uppercase;color:{text_color};line-height:1.3;">'
        f'Trường Đại học Gia Định'
        f'</td>'
        f'</tr>'
        f'</table>'
    )


def _cta_button_html(
    cta_label: str,
    *,
    bg_color: str,
    text_color: str,
    padding: str = "13px 26px",
    border_radius: int = 6,
    centered: bool = False,
    margin: str = "0 0 24px",
) -> str:
    if not cta_label:
        return ""
    align_attr = ' align="center"' if centered else ""
    margin_css = f"margin:{margin};"
    if centered and "auto" not in margin:
        parts = margin.split()
        if len(parts) == 3:
            margin_css = f"margin:{parts[0]} auto {parts[2]};"
        else:
            margin_css = "margin:0 auto 24px;"
    return (
        f'<table role="presentation" cellpadding="0" cellspacing="0" border="0"{align_attr} style="{margin_css}">'
        f'<tr><td align="center" bgcolor="{bg_color}" style="background-color:{bg_color};border-radius:{border_radius}px;">'
        f'<a href="{{{{link_cta}}}}" target="_blank" '
        f'style="display:inline-block;padding:{padding};font-family:{SAFE_FONT_STACK};'
        f'font-size:14px;line-height:1.2;font-weight:bold;color:{text_color};text-decoration:none;'
        f'border-radius:{border_radius}px;">{escape(cta_label)}</a>'
        f'</td></tr></table>'
    )


def _key_points_html(
    items: list[Any],
    *,
    accent: str,
    text_color: str,
    surface: str,
    border: str,
) -> str:
    clean = [_text(item) for item in items if _text(item)]
    if not clean:
        return ""
    rows = []
    for index, item in enumerate(clean):
        row_border = "" if index == len(clean) - 1 else f"border-bottom:1px solid {border};"
        rows.append(
            f'<tr>'
            f'<td width="22" valign="top" style="padding:10px 8px 10px 0;{row_border}'
            f'font-family:{SAFE_FONT_STACK};font-size:14px;line-height:1.5;color:{accent};font-weight:bold;">&#9679;</td>'
            f'<td valign="top" style="padding:10px 0;{row_border}'
            f'font-family:{SAFE_FONT_STACK};font-size:14px;line-height:1.55;color:{text_color};">{escape(item)}</td>'
            f'</tr>'
        )
    return (
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
        f'style="width:100%;border-collapse:collapse;background-color:{surface};'
        f'border:1px solid {border};border-radius:8px;margin:0 0 22px;">'
        f'<tr><td style="padding:4px 18px;">'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
        f'style="width:100%;border-collapse:collapse;">{"".join(rows)}</table>'
        f'</td></tr></table>'
    )


def _editorial_digest_html(
    items: list[Any],
    *,
    accent: str,
    primary: str,
    text_color: str,
    muted_text: str,
    border: str,
) -> str:
    clean = [_text(item) for item in items if _text(item)]
    if not clean:
        return ""
    rows = []
    for index, item in enumerate(clean):
        row_border = "" if index == len(clean) - 1 else f"border-bottom:1px solid {border};"
        num_label = f"{index + 1:02d}"
        rows.append(
            f'<tr>'
            f'<td width="40" valign="top" style="padding:14px 10px 14px 0;{row_border}'
            f'font-family:{SERIF_FONT_STACK};font-size:18px;font-weight:bold;line-height:1.3;color:{accent};">{num_label}</td>'
            f'<td valign="top" style="padding:14px 0;{row_border}">'
            f'<p style="margin:0 0 4px;font-family:{SAFE_FONT_STACK};font-size:10px;line-height:1.2;'
            f'font-weight:bold;letter-spacing:0.8px;text-transform:uppercase;color:{muted_text};">ĐIỂM TIN {num_label}</p>'
            f'<p style="margin:0;font-family:{SAFE_FONT_STACK};font-size:15px;line-height:1.6;color:{text_color};">{escape(item)}</p>'
            f'</td>'
            f'</tr>'
        )
    return (
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
        f'style="width:100%;border-collapse:collapse;border-top:2px solid {primary};border-bottom:1px solid {border};margin:0 0 22px;">'
        f'{"".join(rows)}'
        f'</table>'
    )


def _modular_card_grid_html(
    items: list[Any],
    *,
    primary: str,
    accent: str,
    on_accent: str,
    surface: str,
    text_color: str,
    border: str,
    start_index: int = 0,
) -> str:
    clean = [_text(item) for item in items if _text(item)]
    if not clean:
        return ""

    def _card(item_text: str, idx: int) -> str:
        top_color = primary if idx % 2 == 0 else accent
        return (
            f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
            f'bgcolor="{surface}" style="width:100%;border-collapse:separate;background-color:{surface};'
            f'border:1px solid {border};border-top:3px solid {top_color};border-radius:10px;">'
            f'<tr><td style="padding:16px;">'
            f'<span style="display:inline-block;padding:3px 9px;margin:0 0 10px;'
            f'background-color:{accent};color:{on_accent};font-family:{SAFE_FONT_STACK};'
            f'font-size:10px;font-weight:bold;letter-spacing:0.6px;text-transform:uppercase;border-radius:999px;">'
            f'MỤC {start_index + idx + 1:02d}</span>'
            f'<p style="margin:0;font-family:{SAFE_FONT_STACK};font-size:14px;line-height:1.55;color:{text_color};">'
            f'{escape(item_text)}</p>'
            f'</td></tr></table>'
        )

    rows = []
    i = 0
    while i < len(clean):
        if i + 1 < len(clean):
            rows.append(
                f'<tr>'
                f'<td width="50%" valign="top" style="padding:0 6px 12px 0;">{_card(clean[i], i)}</td>'
                f'<td width="50%" valign="top" style="padding:0 0 12px 6px;">{_card(clean[i + 1], i + 1)}</td>'
                f'</tr>'
            )
            i += 2
        else:
            rows.append(
                f'<tr>'
                f'<td colspan="2" valign="top" style="padding:0 0 12px 0;">{_card(clean[i], i)}</td>'
                f'</tr>'
            )
            i += 1
    return (
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
        f'style="width:100%;border-collapse:collapse;margin:0 0 4px;">'
        f'{"".join(rows)}'
        f'</table>'
    )


def _checklist_html(
    items: list[Any],
    *,
    primary: str,
    on_primary: str,
    accent: str,
    text_color: str,
    border: str,
) -> str:
    clean = [_text(item) for item in items if _text(item)]
    if not clean:
        return ""
    rows = []
    for index, item in enumerate(clean):
        pad_bottom = "0" if index == len(clean) - 1 else "10px"
        rows.append(
            f'<tr>'
            f'<td width="38" valign="top" style="padding:0 10px {pad_bottom} 0;">'
            f'<table role="presentation" width="28" height="28" cellpadding="0" cellspacing="0" border="0" '
            f'style="width:28px;height:28px;border-collapse:collapse;">'
            f'<tr><td align="center" valign="middle" bgcolor="{primary}" '
            f'style="width:28px;height:28px;background-color:{primary};color:{accent};'
            f'font-family:{SAFE_FONT_STACK};font-size:14px;line-height:1;font-weight:bold;border-radius:999px;">&#10003;</td></tr>'
            f'</table>'
            f'</td>'
            f'<td valign="top" style="padding:0 0 {pad_bottom} 0;">'
            f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
            f'bgcolor="#F8FAFC" style="width:100%;border-collapse:collapse;background-color:#F8FAFC;'
            f'border:1px solid {border};border-left:3px solid {primary};border-radius:6px;">'
            f'<tr><td style="padding:10px 14px;font-family:{SAFE_FONT_STACK};font-size:14px;'
            f'line-height:1.55;color:#1E293B;">{escape(item)}</td></tr>'
            f'</table>'
            f'</td>'
            f'</tr>'
        )
    return (
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
        f'style="width:100%;border-collapse:collapse;margin:0 0 22px;">'
        f'{"".join(rows)}'
        f'</table>'
    )


def _hero_image_html(
    image: DesignImage | None,
    *,
    muted_text: str,
    border: str,
) -> str:
    if image is None or not SAFE_IMAGE_URL_RE.match(image.url or ""):
        return ""
    alt_text = "Hình ảnh minh họa chiến dịch Đại học Gia Định"
    credit = ""
    if image.photographer and image.photographer not in {"GDU"}:
        if image.is_ai_generated or image.photographer == "AI Illustration":
            credit_text = "Hình ảnh minh họa được tạo bằng AI"
        else:
            credit_text = f"Ảnh: {image.photographer}"
        credit = (
            f'<tr><td style="padding:6px 24px 0;font-family:{SAFE_FONT_STACK};'
            f'font-size:11px;line-height:1.4;color:{muted_text};text-align:right;'
            f'border-bottom:1px solid {border};">{escape(credit_text)}</td></tr>'
        )
    return (
        f'<tr><td style="padding:0;line-height:0;font-size:0;">'
        f'<img src="{escape(image.url, quote=True)}" alt="{escape(alt_text, quote=True)}" '
        f'width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;outline:none;text-decoration:none;">'
        f'</td></tr>{credit}'
    )


def _footer_row_html(*, background: str, border: str, muted_text: str, primary: str, padding: str = "18px 28px") -> str:
    return (
        f'<tr>'
        f'<td bgcolor="{background}" style="background-color:{background};padding:{padding};'
        f'border-top:1px solid {border};font-family:{SAFE_FONT_STACK};font-size:12px;line-height:1.6;'
        f'color:{muted_text};text-align:center;">'
        f'Bạn nhận email này vì đã đồng ý nhận thông tin từ Trường Đại học Gia Định.<br>'
        f'<a href="{{{{link_huy}}}}" target="_blank" style="color:{primary};text-decoration:underline;">Hủy đăng ký nhận tin</a>'
        f'</td>'
        f'</tr>'
    )


def _build_promo_inverted_pyramid(
    *,
    tokens: dict[str, str],
    subject: str,
    heading: str,
    body_text: str,
    key_points: list[Any],
    cta_label: str,
    closing: str,
    hero_image: DesignImage | None,
) -> str:
    primary = tokens["primary"]
    accent = tokens["accent"]
    surface = tokens["surface"]
    muted_text = tokens["muted_text"]
    on_primary = tokens["on_primary"]
    on_accent = tokens["on_accent"]
    border = tokens["border"]

    badge_text = subject or "THÔNG TIN NỔI BẬT"
    logo_html = _brand_logo_html(
        dark_background=True,
        primary=primary,
        accent=accent,
        on_primary=on_primary,
        height=54,
        centered=True,
    )
    parts = _split_paragraphs(body_text)
    lead_text = parts[0] if parts else ""
    extra_body = "\n".join(parts[1:]) if len(parts) > 1 else ""

    lead_block = (
        f'<p style="margin:0 0 22px;font-family:{SAFE_FONT_STACK};font-size:15px;line-height:1.6;'
        f'color:{on_primary};text-align:center;opacity:0.92;">{escape(lead_text)}</p>'
        if lead_text
        else ""
    )
    cta_block = _cta_button_html(
        cta_label,
        bg_color=accent,
        text_color=on_accent,
        padding="14px 36px",
        border_radius=999,
        centered=True,
        margin="0 auto 6px",
    )

    clean_points = [_text(item) for item in key_points if _text(item)]
    ticket_rows = ""
    if clean_points:
        rows = []
        for idx, item in enumerate(clean_points):
            row_border = "" if idx == len(clean_points) - 1 else "border-bottom:1px dashed #F59E0B;"
            rows.append(
                f'<tr>'
                f'<td width="22" valign="top" style="padding:11px 6px 11px 0;{row_border}'
                f'font-family:{SAFE_FONT_STACK};font-size:14px;line-height:1.5;color:{accent};font-weight:bold;">&#9733;</td>'
                f'<td valign="top" style="padding:11px 0;{row_border}'
                f'font-family:{SAFE_FONT_STACK};font-size:14px;line-height:1.55;color:#1F2937;text-align:left;">'
                f'{escape(item)}'
                f'</td>'
                f'</tr>'
            )
        ticket_rows = (
            f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
            f'bgcolor="#FFFBEB" style="width:100%;border-collapse:separate;background-color:#FFFBEB;'
            f'border:2px dashed {accent};border-radius:12px;margin:0 0 20px;">'
            f'<tr><td align="left" style="padding:14px 20px 8px;font-family:{SAFE_FONT_STACK};'
            f'font-size:11px;font-weight:bold;letter-spacing:1.2px;text-transform:uppercase;color:{primary};text-align:left;">'
            f'ĐIỂM NỔI BẬT CHƯƠNG TRÌNH</td></tr>'
            f'<tr><td style="padding:0 20px 10px;">'
            f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
            f'style="width:100%;border-collapse:collapse;">{"".join(rows)}</table>'
            f'</td></tr></table>'
        )

    extra_block = (
        f'<div style="margin:0 0 20px;">{_paragraphs_html(extra_body, color=muted_text, font_size=14, line_height=1.6, align="left")}</div>'
        if extra_body
        else ""
    )
    closing_block = (
        f'<p style="margin:0;padding-top:14px;border-top:1px solid {border};'
        f'font-family:{SAFE_FONT_STACK};font-size:13px;line-height:1.6;color:{muted_text};text-align:left;">'
        f'{escape(closing)}</p>'
        if closing
        else ""
    )

    return (
        f'<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="{surface}" '
        f'style="width:100%;max-width:600px;border-collapse:collapse;background-color:{surface};'
        f'border:1px solid #FDE68A;border-radius:14px;overflow:hidden;">'
        f'<tr><td align="center" bgcolor="{primary}" style="background-color:{primary};padding:28px 28px 32px;'
        f'border-bottom:5px solid {accent};text-align:center;">'
        f'<div style="margin:0 0 18px;">{logo_html}</div>'
        f'<span style="display:inline-block;padding:5px 14px;margin:0 0 14px;background-color:{accent};'
        f'color:{on_accent};font-family:{SAFE_FONT_STACK};font-size:11px;font-weight:bold;'
        f'letter-spacing:0.9px;text-transform:uppercase;border-radius:999px;">{escape(badge_text)}</span>'
        f'<h1 style="margin:0 0 12px;font-family:{SAFE_FONT_STACK};font-size:28px;line-height:1.22;'
        f'font-weight:bold;color:{on_primary};text-align:center;">{escape(heading)}</h1>'
        f'{lead_block}'
        f'{cta_block}'
        f'</td></tr>'
        f'{_hero_image_html(hero_image, muted_text=muted_text, border=border)}'
        f'<tr><td style="padding:26px 28px 24px;text-align:left;">'
        f'{extra_block}'
        f'{ticket_rows}'
        f'{closing_block}'
        f'</td></tr>'
        f'{_footer_row_html(background=primary, border=primary, muted_text=on_primary, primary=accent, padding="16px 28px")}'
        f'</table>'
    )


def _build_editorial_newsletter(
    *,
    tokens: dict[str, str],
    subject: str,
    heading: str,
    body_text: str,
    key_points: list[Any],
    cta_label: str,
    closing: str,
    hero_image: DesignImage | None,
) -> str:
    primary = tokens["primary"]
    accent = tokens["accent"]
    surface = tokens["surface"]
    text_color = tokens["text"]
    muted_text = tokens["muted_text"]
    on_primary = tokens["on_primary"]
    border = "#DDD5C7"

    logo_html = _brand_logo_html(
        dark_background=False,
        primary=primary,
        accent=accent,
        on_primary=on_primary,
        height=54,
        centered=True,
    )
    eyebrow_block = (
        f'<p style="margin:0 0 8px;font-family:{SAFE_FONT_STACK};font-size:11px;line-height:1.4;'
        f'font-weight:bold;letter-spacing:1.1px;text-transform:uppercase;color:{accent};">{escape(subject)}</p>'
        if subject
        else ""
    )
    parts = _split_paragraphs(body_text)
    lead_para = parts[0] if parts else ""
    rest_body = "\n".join(parts[1:]) if len(parts) > 1 else ""
    pull_quote_block = (
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
        f'bgcolor="#FBF8F1" style="width:100%;border-collapse:collapse;background-color:#FBF8F1;'
        f'border-left:4px solid {accent};margin:0 0 18px;">'
        f'<tr><td style="padding:14px 18px;font-family:{SERIF_FONT_STACK};font-size:15px;'
        f'font-style:italic;line-height:1.65;color:#1F2937;">{escape(lead_para)}</td></tr></table>'
        if lead_para
        else ""
    )
    rest_body_block = (
        f'<div style="margin:0 0 22px;">{_paragraphs_html(rest_body, color=text_color, font_size=15, line_height=1.65)}</div>'
        if rest_body
        else ""
    )
    digest_block = _editorial_digest_html(
        key_points,
        accent=accent,
        primary=primary,
        text_color=text_color,
        muted_text=muted_text,
        border=border,
    )
    cta_block = _cta_button_html(
        cta_label,
        bg_color=primary,
        text_color=on_primary,
        padding="12px 26px",
        border_radius=2,
        centered=False,
        margin="0 0 22px",
    )
    closing_block = (
        f'<p style="margin:0;padding-top:14px;border-top:1px solid {border};'
        f'font-family:{SERIF_FONT_STACK};font-size:14px;font-style:italic;line-height:1.6;color:{muted_text};">'
        f'{escape(closing)}</p>'
        if closing
        else ""
    )

    return (
        f'<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="{surface}" '
        f'style="width:100%;max-width:600px;border-collapse:collapse;background-color:{surface};'
        f'border-top:3px solid {primary};border-bottom:1px solid {border};border-left:1px solid #E8E0D0;border-right:1px solid #E8E0D0;">'
        f'<tr><td align="center" style="padding:22px 30px 18px;border-bottom:3px double {primary};text-align:center;">'
        f'<div style="margin:0 0 10px;">{logo_html}</div>'
        f'<p style="margin:0;font-family:{SERIF_FONT_STACK};font-size:11px;font-weight:bold;'
        f'letter-spacing:1.1px;text-transform:uppercase;color:{muted_text};text-align:center;">'
        f'BẢN TIN HỌC THUẬT &middot; ĐẠI HỌC GIA ĐỊNH</p>'
        f'</td></tr>'
        f'{_hero_image_html(hero_image, muted_text=muted_text, border=border)}'
        f'<tr><td style="padding:30px 30px 26px;">'
        f'{eyebrow_block}'
        f'<h1 style="margin:0 0 18px;font-family:{SERIF_FONT_STACK};font-size:27px;line-height:1.28;'
        f'font-weight:bold;color:{text_color};">{escape(heading)}</h1>'
        f'{pull_quote_block}'
        f'{rest_body_block}'
        f'{digest_block}'
        f'{cta_block}'
        f'{closing_block}'
        f'</td></tr>'
        f'{_footer_row_html(background="#FBF8F1", border=border, muted_text=muted_text, primary=primary, padding="16px 30px")}'
        f'</table>'
    )


def _build_modular_card_ecommerce(
    *,
    tokens: dict[str, str],
    subject: str,
    heading: str,
    body_text: str,
    key_points: list[Any],
    cta_label: str,
    closing: str,
    hero_image: DesignImage | None,
) -> str:
    primary = tokens["primary"]
    accent = tokens["accent"]
    surface = tokens["surface"]
    text_color = tokens["text"]
    muted_text = tokens["muted_text"]
    on_primary = tokens["on_primary"]
    on_accent = tokens["on_accent"]
    border = "#CBD5E1"

    logo_html = _brand_logo_html(
        dark_background=False,
        primary=primary,
        accent=accent,
        on_primary=on_primary,
        height=54,
        centered=True,
    )
    pill_label = subject[:32] + ("…" if len(subject) > 32 else "") if subject else "THÔNG TIN MỚI"
    clean_points = [_text(item) for item in key_points if _text(item)]
    # Keep at least 2 items for the 2-column modular grid when available.
    if len(clean_points) >= 3:
        spotlight_text = clean_points[0]
        grid_points = clean_points[1:]
        grid_start_index = 1
    else:
        spotlight_text = subject or "Khám phá thông tin chi tiết và giữ chỗ ngay hôm nay."
        grid_points = clean_points
        grid_start_index = 0

    hero_cta_block = _cta_button_html(
        cta_label,
        bg_color=primary,
        text_color=on_primary,
        padding="11px 18px",
        border_radius=8,
        centered=False,
        margin="0",
    )
    grid_block = _modular_card_grid_html(
        grid_points,
        primary=primary,
        accent=accent,
        on_accent=on_accent,
        surface=surface,
        text_color=text_color,
        border=border,
        start_index=grid_start_index,
    )
    closing_card = (
        f'<tr><td style="padding:0 0 14px;">'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="{surface}" '
        f'style="width:100%;border-collapse:separate;background-color:{surface};border:1px solid {border};border-radius:12px;">'
        f'<tr><td align="center" style="padding:16px 22px;font-family:{SAFE_FONT_STACK};font-size:14px;'
        f'line-height:1.55;color:{muted_text};text-align:center;">{escape(closing)}</td></tr></table>'
        f'</td></tr>'
        if closing
        else ""
    )

    return (
        f'<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" '
        f'style="width:100%;max-width:600px;border-collapse:collapse;">'
        f'<tr><td style="padding:0 0 14px;">'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="{surface}" '
        f'style="width:100%;border-collapse:separate;background-color:{surface};border:1px solid {border};border-radius:12px;">'
        f'<tr><td align="center" style="padding:18px 20px 16px;text-align:center;">'
        f'{logo_html}'
        f'<div style="margin:10px 0 0;text-align:center;">'
        f'<span style="display:inline-block;padding:4px 12px;background-color:{accent};color:{on_accent};'
        f'font-family:{SAFE_FONT_STACK};font-size:10px;font-weight:bold;letter-spacing:0.6px;'
        f'text-transform:uppercase;border-radius:999px;">{escape(pill_label)}</span>'
        f'</div>'
        f'</td></tr></table>'
        f'</td></tr>'
        f'<tr><td style="padding:0 0 14px;">'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="{surface}" '
        f'style="width:100%;border-collapse:separate;background-color:{surface};border:1px solid {border};border-radius:12px;overflow:hidden;">'
        f'{_hero_image_html(hero_image, muted_text=muted_text, border=border)}'
        f'<tr><td style="padding:20px;">'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;">'
        f'<tr>'
        f'<td width="58%" valign="top" style="padding:0 14px 0 0;">'
        f'<h1 style="margin:0 0 10px;font-family:{SAFE_FONT_STACK};font-size:21px;line-height:1.28;'
        f'font-weight:bold;color:{text_color};">{escape(heading)}</h1>'
        f'<div>{_paragraphs_html(body_text, color=muted_text, font_size=14, line_height=1.58)}</div>'
        f'</td>'
        f'<td width="42%" valign="top" bgcolor="#F0F6FC" '
        f'style="background-color:#F0F6FC;border:1px solid #BFDBFE;border-top:3px solid {accent};'
        f'border-radius:10px;padding:14px;">'
        f'<p style="margin:0 0 6px;font-family:{SAFE_FONT_STACK};font-size:10px;font-weight:bold;'
        f'letter-spacing:0.8px;text-transform:uppercase;color:{primary};">ĐIỂM NHẤN CHÍNH</p>'
        f'<p style="margin:0 0 14px;font-family:{SAFE_FONT_STACK};font-size:13px;line-height:1.5;'
        f'color:#1E293B;">{escape(spotlight_text)}</p>'
        f'{hero_cta_block}'
        f'</td>'
        f'</tr></table>'
        f'</td></tr></table>'
        f'</td></tr>'
        f'{f"<tr><td>{grid_block}</td></tr>" if grid_block else ""}'
        f'{closing_card}'
        f'<tr><td>'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;">'
        f'{_footer_row_html(background="#DDE6F2", border=border, muted_text=muted_text, primary=primary, padding="14px 20px")}'
        f'</table>'
        f'</td></tr>'
        f'</table>'
    )


def _build_saas_product_launch(
    *,
    tokens: dict[str, str],
    subject: str,
    heading: str,
    body_text: str,
    key_points: list[Any],
    cta_label: str,
    closing: str,
    hero_image: DesignImage | None,
) -> str:
    primary = tokens["primary"]
    accent = tokens["accent"]
    surface = tokens["surface"]
    text_color = tokens["text"]
    muted_text = tokens["muted_text"]
    on_primary = tokens["on_primary"]
    on_accent = tokens["on_accent"]
    border = tokens["border"]

    is_dark_primary = contrast_ratio(primary, "#FFFFFF") >= contrast_ratio(primary, "#111111")
    logo_html = _brand_logo_html(
        dark_background=is_dark_primary,
        primary=primary,
        accent=accent,
        on_primary=on_primary,
        height=54,
        centered=True,
    )
    badge_text = subject or "NEW RELEASE"

    parts = _split_paragraphs(body_text)
    hero_intro = parts[0] if parts else ""
    remaining_body = "\n".join(parts[1:]) if len(parts) > 1 else ""

    hero_intro_html = (
        f'<p style="margin:0 0 20px;font-family:{SAFE_FONT_STACK};font-size:15px;line-height:1.6;'
        f'color:{on_primary};opacity:0.92;">{escape(hero_intro)}</p>'
        if hero_intro
        else ""
    )
    hero_cta_block = _cta_button_html(
        cta_label,
        bg_color=accent,
        text_color=on_accent,
        padding="12px 24px",
        border_radius=6,
        centered=False,
        margin="0",
    )
    body_block = (
        f'<div style="margin:0 0 20px;">{_paragraphs_html(remaining_body, color=text_color, font_size=15, line_height=1.6)}</div>'
        if remaining_body
        else ""
    )
    checklist_block = _checklist_html(
        key_points,
        primary=primary,
        on_primary=on_primary,
        accent=accent,
        text_color=text_color,
        border=border,
    )
    bottom_cta_block = _cta_button_html(
        cta_label,
        bg_color=primary,
        text_color=on_primary,
        padding="11px 22px",
        border_radius=6,
        centered=False,
        margin="0",
    )
    closing_html = (
        f'<p style="margin:0 0 12px;font-family:{SAFE_FONT_STACK};font-size:13px;line-height:1.55;color:#334155;">{escape(closing)}</p>'
        if closing
        else ""
    )
    bottom_strip = (
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
        f'bgcolor="#F1F5F9" style="width:100%;border-collapse:collapse;background-color:#F1F5F9;'
        f'border:1px solid {border};border-radius:8px;">'
        f'<tr><td style="padding:16px 18px;">'
        f'{closing_html}'
        f'{bottom_cta_block}'
        f'</td></tr></table>'
        if (closing or cta_label)
        else ""
    )

    return (
        f'<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="{surface}" '
        f'style="width:100%;max-width:600px;border-collapse:collapse;background-color:{surface};'
        f'border:1px solid {border};border-radius:12px;overflow:hidden;">'
        f'<tr><td bgcolor="{primary}" style="background-color:{primary};padding:28px 28px 30px;'
        f'border-top:5px solid {accent};border-bottom:1px solid {primary};">'
        f'<div style="margin:0 0 20px;text-align:center;">{logo_html}</div>'
        f'<span style="display:inline-block;padding:4px 12px;margin:0 0 12px;background-color:{accent};'
        f'color:{on_accent};font-family:{SAFE_FONT_STACK};font-size:11px;font-weight:bold;'
        f'letter-spacing:0.8px;text-transform:uppercase;border-radius:999px;">{escape(badge_text)}</span>'
        f'<h1 style="margin:0 0 12px;font-family:{SAFE_FONT_STACK};font-size:26px;line-height:1.25;'
        f'font-weight:bold;color:{on_primary};">{escape(heading)}</h1>'
        f'{hero_intro_html}'
        f'{hero_cta_block}'
        f'</td></tr>'
        f'{_hero_image_html(hero_image, muted_text=muted_text, border=border)}'
        f'<tr><td style="padding:26px 28px 24px;">'
        f'{body_block}'
        f'{checklist_block}'
        f'{bottom_strip}'
        f'</td></tr>'
        f'{_footer_row_html(background="#E2E8F0", border=border, muted_text=muted_text, primary=primary, padding="16px 28px")}'
        f'</table>'
    )


def _build_dark_mode_native(
    *,
    tokens: dict[str, str],
    subject: str,
    heading: str,
    body_text: str,
    key_points: list[Any],
    cta_label: str,
    closing: str,
    hero_image: DesignImage | None,
) -> str:
    accent = tokens["accent"]
    dark_bg = "#121212"
    dark_card = "#1A1D24"
    dark_item = "#222733"
    dark_border = "#2A3242"
    light_text = "#F8FAFC"
    muted_light = "#CBD5E1"
    cta_text = (
        "#111827"
        if contrast_ratio("#111827", accent) >= contrast_ratio("#FFFFFF", accent)
        else "#FFFFFF"
    )
    badge_text = subject or "THÔNG BÁO ĐẶC BIỆT"

    logo_html = _brand_logo_html(
        dark_background=True,
        primary=dark_card,
        accent=accent,
        on_primary=light_text,
        height=54,
        centered=True,
    )
    clean_points = [_text(item) for item in key_points if _text(item)]
    rows_html = ""
    if clean_points:
        item_cards = []
        for idx, item in enumerate(clean_points):
            mb = "0" if idx == len(clean_points) - 1 else "10px"
            item_cards.append(
                f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
                f'bgcolor="{dark_item}" style="width:100%;border-collapse:collapse;background-color:{dark_item};'
                f'border:1px solid {dark_border};border-left:3px solid {accent};border-radius:8px;margin:0 0 {mb};">'
                f'<tr>'
                f'<td width="28" valign="top" style="padding:12px 6px 12px 14px;'
                f'font-family:{SAFE_FONT_STACK};font-size:13px;font-weight:bold;color:{accent};">&#9670;</td>'
                f'<td valign="top" style="padding:12px 14px 12px 4px;'
                f'font-family:{SAFE_FONT_STACK};font-size:14px;line-height:1.55;color:{light_text};">{escape(item)}</td>'
                f'</tr></table>'
            )
        rows_html = f'<div style="margin:0 0 24px;">{"".join(item_cards)}</div>'

    cta_block = _cta_button_html(
        cta_label,
        bg_color=accent,
        text_color=cta_text,
        padding="14px 28px",
        border_radius=8,
        centered=False,
        margin="0 0 22px",
    )
    closing_block = (
        f'<p style="margin:0;padding-top:16px;border-top:1px solid {dark_border};'
        f'font-family:{SAFE_FONT_STACK};font-size:13px;line-height:1.6;color:{muted_light};">'
        f'{escape(closing)}</p>'
        if closing
        else ""
    )

    return (
        f'<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="{dark_card}" '
        f'style="width:100%;max-width:600px;border-collapse:collapse;background-color:{dark_card};'
        f'border:1px solid {dark_border};border-top:4px solid {accent};border-radius:12px;overflow:hidden;">'
        f'<tr><td align="center" style="padding:22px 28px 18px;border-bottom:1px solid {dark_border};text-align:center;">'
        f'{logo_html}'
        f'<div style="margin:10px 0 0;text-align:center;">'
        f'<span style="display:inline-block;padding:4px 12px;background-color:{accent};color:{cta_text};'
        f'font-family:{SAFE_FONT_STACK};font-size:10px;font-weight:bold;letter-spacing:0.8px;'
        f'text-transform:uppercase;border-radius:999px;">DARK MODE</span>'
        f'</div>'
        f'</td></tr>'
        f'{_hero_image_html(hero_image, muted_text=muted_light, border=dark_border)}'
        f'<tr><td style="padding:28px 28px 24px;">'
        f'<p style="margin:0 0 8px;font-family:{SAFE_FONT_STACK};font-size:11px;font-weight:bold;'
        f'letter-spacing:0.9px;text-transform:uppercase;color:{accent};">{escape(badge_text)}</p>'
        f'<h1 style="margin:0 0 14px;font-family:{SAFE_FONT_STACK};font-size:26px;line-height:1.28;'
        f'font-weight:bold;color:{light_text};">{escape(heading)}</h1>'
        f'<div style="margin:0 0 22px;">{_paragraphs_html(body_text, color=muted_light, font_size=15, line_height=1.6)}</div>'
        f'{rows_html}'
        f'{cta_block}'
        f'{closing_block}'
        f'</td></tr>'
        f'{_footer_row_html(background=dark_bg, border=dark_border, muted_text=muted_light, primary=accent, padding="16px 28px")}'
        f'</table>'
    )


def _build_zigzag_story_email(
    *,
    tokens: dict[str, str],
    subject: str,
    heading: str,
    body_text: str,
    key_points: list[Any],
    cta_label: str,
    closing: str,
    hero_image: DesignImage | None,
) -> str:
    primary = tokens["primary"]
    accent = tokens["accent"]
    surface = tokens["surface"]
    text_color = tokens["text"]
    muted_text = tokens["muted_text"]
    on_primary = tokens["on_primary"]
    on_accent = tokens["on_accent"]
    border = tokens["border"]

    logo_html = _brand_logo_html(
        dark_background=False,
        primary=primary,
        accent=accent,
        on_primary=on_primary,
        height=54,
        centered=True,
    )
    eyebrow_block = (
        f'<p style="margin:0 0 8px;font-family:{SAFE_FONT_STACK};font-size:11px;font-weight:bold;'
        f'letter-spacing:0.9px;text-transform:uppercase;color:{primary};">{escape(subject)}</p>'
        if subject
        else ""
    )

    clean_points = [_text(item) for item in key_points if _text(item)]
    zigzag_rows = []
    for idx, item in enumerate(clean_points):
        num = f"{idx + 1:02d}"
        is_left_badge = idx % 2 == 0
        tile_bg = primary if is_left_badge else accent
        tile_fg = on_primary if is_left_badge else on_accent
        badge_cell = (
            f'<td width="82" align="center" valign="middle" bgcolor="{tile_bg}" '
            f'style="width:82px;background-color:{tile_bg};color:{tile_fg};padding:18px 8px;'
            f'border-radius:10px;font-family:{SAFE_FONT_STACK};font-size:22px;font-weight:bold;line-height:1;">'
            f'{num}</td>'
        )
        text_align = "left" if is_left_badge else "right"
        pad_style = "padding:8px 0 8px 16px;" if is_left_badge else "padding:8px 16px 8px 0;"
        text_cell = (
            f'<td valign="middle" style="{pad_style}text-align:{text_align};">'
            f'<p style="margin:0 0 3px;font-family:{SAFE_FONT_STACK};font-size:10px;font-weight:bold;'
            f'letter-spacing:0.7px;text-transform:uppercase;color:{accent};">BƯỚC {num}</p>'
            f'<p style="margin:0;font-family:{SAFE_FONT_STACK};font-size:14px;line-height:1.55;color:{text_color};">'
            f'{escape(item)}</p></td>'
        )
        cells = f"{badge_cell}{text_cell}" if is_left_badge else f"{text_cell}{badge_cell}"
        mb = "0" if idx == len(clean_points) - 1 else "12px"
        zigzag_rows.append(
            f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
            f'bgcolor="#F8FAFC" style="width:100%;border-collapse:separate;background-color:#F8FAFC;'
            f'border:1px solid {border};border-radius:10px;margin:0 0 {mb};">'
            f'<tr><td style="padding:10px 12px;">'
            f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
            f'style="width:100%;border-collapse:collapse;"><tr>{cells}</tr></table>'
            f'</td></tr></table>'
        )
    zigzag_block = (
        f'<tr><td bgcolor="{surface}" style="background-color:{surface};padding:26px 28px;">'
        f'{"".join(zigzag_rows)}'
        f'</td></tr>'
        if zigzag_rows
        else ""
    )

    closing_text_html = (
        f'<p style="margin:0 0 18px;font-family:{SAFE_FONT_STACK};font-size:15px;'
        f'line-height:1.6;color:{on_primary};text-align:center;">{escape(closing)}</p>'
        if closing
        else ""
    )
    cta_block = _cta_button_html(
        cta_label,
        bg_color=accent,
        text_color=on_accent,
        padding="14px 32px",
        border_radius=8,
        centered=True,
        margin="0 auto 0",
    )
    cta_band = (
        f'<tr><td align="center" bgcolor="{primary}" style="background-color:{primary};padding:26px 28px;text-align:center;">'
        f'{closing_text_html}{cta_block}'
        f'</td></tr>'
        if (closing or cta_label)
        else ""
    )

    return (
        f'<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="{surface}" '
        f'style="width:100%;max-width:600px;border-collapse:collapse;background-color:{surface};'
        f'border:1px solid {border};border-top:5px solid {accent};border-radius:10px;overflow:hidden;">'
        f'<tr><td align="center" bgcolor="{surface}" style="background-color:{surface};padding:20px 28px;border-bottom:1px solid {border};text-align:center;">{logo_html}</td></tr>'
        f'{_hero_image_html(hero_image, muted_text=muted_text, border=border)}'
        f'<tr><td bgcolor="#EEF4FA" style="background-color:#EEF4FA;padding:26px 28px;border-bottom:1px solid {border};">'
        f'{eyebrow_block}'
        f'<h1 style="margin:0 0 12px;font-family:{SAFE_FONT_STACK};font-size:25px;line-height:1.28;'
        f'font-weight:bold;color:#1E293B;">{escape(heading)}</h1>'
        f'<div>{_paragraphs_html(body_text, color="#334155", font_size=15, line_height=1.6)}</div>'
        f'</td></tr>'
        f'{zigzag_block}'
        f'{cta_band}'
        f'{_footer_row_html(background="#F1F5F9", border=border, muted_text=muted_text, primary=primary, padding="16px 28px")}'
        f'</table>'
    )


def render_email_html(
    content: dict[str, Any],
    plan: DesignPlan,
    images: dict[str, DesignImage] | None = None,
    *,
    style_id: str | None = None,
) -> tuple[str, list[str]]:
    """Render email-client-compatible table-based HTML with inline CSS only."""
    tokens = plan.palette.tokens
    background = tokens["background"]
    text_color = tokens["text"]

    effective_style = _resolve_email_style(style_id, plan)

    subjects = content.get("subject_options", [])
    subject = _text(subjects[0]) if isinstance(subjects, list) and subjects else ""
    preheader = _text(content.get("preheader"))
    heading = _text(content.get("heading")) or subject or "Thông tin từ Đại học Gia Định"
    body_text = _text(content.get("body"))
    key_points = content.get("key_points") if isinstance(content.get("key_points"), list) else []
    cta_label = _text(content.get("cta_label"))
    closing = _text(content.get("closing"))

    hero_image = None
    if images:
        for slot in ("email_header", "email_body", "key_points", "cta"):
            if slot in images:
                hero_image = images[slot]
                break
        if hero_image is None:
            hero_image = next(iter(images.values()), None)

    style_canvas_bg = {
        "promo-inverted-pyramid": "#FFF7ED",
        "editorial-newsletter": "#F6F1E7",
        "modular-card-ecommerce": "#E8EFF7",
        "saas-product-launch": "#EDF2F7",
        "dark-mode-native": "#121212",
        "zigzag-story-email": "#F1F5F9",
    }
    body_bg = style_canvas_bg.get(effective_style, background)
    body_text_color = "#F8FAFC" if effective_style == "dark-mode-native" else text_color

    preheader_block = (
        f'<div style="display:none;max-height:0;overflow:hidden;opacity:0;'
        f'font-size:1px;line-height:1px;color:{body_bg};">{escape(preheader)}</div>'
        if preheader
        else ""
    )

    builder_kwargs = {
        "tokens": tokens,
        "subject": subject,
        "heading": heading,
        "body_text": body_text,
        "key_points": key_points,
        "cta_label": cta_label,
        "closing": closing,
        "hero_image": hero_image,
    }
    if effective_style == "editorial-newsletter":
        inner_html = _build_editorial_newsletter(**builder_kwargs)
    elif effective_style == "modular-card-ecommerce":
        inner_html = _build_modular_card_ecommerce(**builder_kwargs)
    elif effective_style == "saas-product-launch":
        inner_html = _build_saas_product_launch(**builder_kwargs)
    elif effective_style == "dark-mode-native":
        inner_html = _build_dark_mode_native(**builder_kwargs)
    elif effective_style == "zigzag-story-email":
        inner_html = _build_zigzag_story_email(**builder_kwargs)
    else:
        inner_html = _build_promo_inverted_pyramid(**builder_kwargs)

    html = f"""<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<title>{escape(subject or heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:{body_bg};color:{body_text_color};font-family:{SAFE_FONT_STACK};">
{preheader_block}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="{body_bg}" data-email-style="{escape(effective_style, quote=True)}" style="width:100%;border-collapse:collapse;background-color:{body_bg};">
<tr>
<td align="center" style="padding:24px 12px;">
{inner_html}
</td>
</tr>
</table>
</body>
</html>"""

    warnings: list[str] = []
    byte_size = len(html.encode("utf-8"))
    if byte_size > MAX_EMAIL_BYTES:
        kb = round(byte_size / 1024)
        warnings.append(
            f"HTML email nặng {kb} KB (> 100 KB); Gmail có thể cắt bớt phần cuối email."
        )
    return html, warnings
