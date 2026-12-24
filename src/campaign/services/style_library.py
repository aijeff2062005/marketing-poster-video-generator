from functools import lru_cache
import hashlib
import os
from pathlib import Path
import re

from common.paths import project_path

_LOCAL_STYLE_LIBRARY_DIR = Path(__file__).resolve().parents[3] / "assets" / "style_library"
STYLE_LIBRARY_DIR = Path(
    os.getenv(
        "STYLE_LIBRARY_DIR",
        str(
            _LOCAL_STYLE_LIBRARY_DIR
            if _LOCAL_STYLE_LIBRARY_DIR.is_dir()
            else project_path("assets", "style_library")
        ),
    )
)
SUPPORTED_STYLE_FORMATS = ("brochure", "leaflet", "email")
_STYLE_ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,63}$")
_HEX_COLOR_RE = re.compile(r"#[0-9A-Fa-f]{6}")

STYLE_PRESETS: dict[str, dict[str, dict[str, str]]] = {
    "leaflet": {
        "eco-double-wave": {
            "layout_variant": "hero",
            "background_style": "wave_bottom",
            "image_shape": "arch",
            "image_placement": "background",
            "information_style": "plain",
            "shape_language": "organic",
            "decorative_language": "organic",
        },
        "nature-concentric-arc": {
            "layout_variant": "split",
            "background_style": "wave_top",
            "image_shape": "circle_dashed",
            "image_placement": "top",
            "information_style": "numbered",
            "shape_language": "organic",
            "decorative_language": "organic",
        },
        "nature-minimal-curve": {
            "layout_variant": "editorial",
            "background_style": "editorial_gradient",
            "image_shape": "arch",
            "image_placement": "bottom",
            "information_style": "plain",
            "shape_language": "minimal",
            "decorative_language": "linework",
        },
        "minimalist-bento-card": {
            "layout_variant": "cards",
            "background_style": "bento_modular",
            "image_shape": "soft",
            "image_placement": "top",
            "information_style": "tiles",
            "shape_language": "soft",
            "decorative_language": "geometric",
        },
        "swiss-promo-grid": {
            "layout_variant": "split",
            "background_style": "swiss_grid",
            "image_shape": "square",
            "image_placement": "center",
            "information_style": "numbered",
            "shape_language": "angular",
            "decorative_language": "geometric",
        },
        "editorial-storytelling": {
            "layout_variant": "editorial",
            "background_style": "ribbon_header",
            "image_shape": "cut",
            "image_placement": "background",
            "information_style": "timeline",
            "shape_language": "editorial",
            "decorative_language": "editorial",
        },
        "crafted-organic-tactile": {
            "layout_variant": "timeline",
            "background_style": "framed_band",
            "image_shape": "pill",
            "image_placement": "bottom",
            "information_style": "timeline",
            "shape_language": "organic",
            "decorative_language": "editorial",
        },
        "vibrant-minimal-contrast": {
            "layout_variant": "hero",
            "background_style": "split_top_bottom",
            "image_shape": "cut",
            "image_placement": "background",
            "information_style": "plain",
            "shape_language": "angular",
            "decorative_language": "geometric",
        },
        "neo-pop-youthful": {
            "layout_variant": "cards",
            "background_style": "neo_pop",
            "image_shape": "circle_dashed",
            "image_placement": "center",
            "information_style": "tiles",
            "shape_language": "soft",
            "decorative_language": "organic",
        },
        "bold-typo-poster": {
            "layout_variant": "split",
            "background_style": "diagonal_prism",
            "image_shape": "square",
            "image_placement": "background",
            "information_style": "numbered",
            "shape_language": "angular",
            "decorative_language": "linework",
        },
    },
    "brochure": {
        "trifold-fnb-geometric": {
            "spread_style": "diagonal_ribbon",
            "layout_variant": "cards",
            "background_style": "diagonal_prism",
            "image_shape": "circle",
            "image_placement": "top",
            "information_style": "tiles",
            "shape_language": "angular",
            "decorative_language": "geometric",
        },
        "trifold-eco-botanical": {
            "spread_style": "organic_wave",
            "layout_variant": "editorial",
            "background_style": "wave_bottom",
            "image_shape": "arch",
            "image_placement": "top",
            "information_style": "plain",
            "shape_language": "organic",
            "decorative_language": "organic",
        },
        "trifold-corporate-ribbon": {
            "spread_style": "horizontal_band",
            "layout_variant": "split",
            "background_style": "ribbon_header",
            "image_shape": "soft",
            "image_placement": "background",
            "information_style": "numbered",
            "shape_language": "soft",
            "decorative_language": "linework",
        },
        "editorial-luxury-magazine": {
            "spread_style": "editorial_clean",
            "layout_variant": "editorial",
            "background_style": "editorial_gradient",
            "image_shape": "square",
            "image_placement": "center",
            "information_style": "timeline",
            "shape_language": "editorial",
            "decorative_language": "editorial",
        },
        "modern-tech-gradient": {
            "spread_style": "tech_grid",
            "layout_variant": "hero",
            "background_style": "tech_grid",
            "image_shape": "hexagon",
            "image_placement": "background",
            "information_style": "tiles",
            "shape_language": "angular",
            "decorative_language": "geometric",
        },
        "swiss-grid-corporate": {
            "spread_style": "horizontal_band",
            "layout_variant": "split",
            "background_style": "swiss_grid",
            "image_shape": "square",
            "image_placement": "top",
            "information_style": "numbered",
            "shape_language": "angular",
            "decorative_language": "linework",
        },
        "infographic-data-trifold": {
            "spread_style": "horizontal_band",
            "layout_variant": "timeline",
            "background_style": "framed_band",
            "image_shape": "soft",
            "image_placement": "top",
            "information_style": "timeline",
            "shape_language": "soft",
            "decorative_language": "linework",
        },
        "phygital-qr-minimal-trifold": {
            "spread_style": "editorial_clean",
            "layout_variant": "split",
            "background_style": "solid",
            "image_shape": "pill",
            "image_placement": "center",
            "information_style": "numbered",
            "shape_language": "minimal",
            "decorative_language": "linework",
        },
        "vibrant-colorblock-trifold": {
            "spread_style": "playful_circle",
            "layout_variant": "hero",
            "background_style": "neo_pop",
            "image_shape": "circle",
            "image_placement": "background",
            "information_style": "tiles",
            "shape_language": "soft",
            "decorative_language": "geometric",
        },
    },
}


def get_style_preset(format: str, style_id: str | None) -> dict[str, str] | None:
    if not style_id:
        return None
    preset = STYLE_PRESETS.get(format, {}).get(style_id.strip().lower())
    return dict(preset) if preset else None


def format_style_preset_line(format: str, style_id: str) -> str:
    preset = get_style_preset(format, style_id)
    if not preset:
        return ""
    return ", ".join(f"{key}={value}" for key, value in preset.items())


def _validate_format(format: str) -> Path:
    if format not in SUPPORTED_STYLE_FORMATS:
        raise ValueError(f"Unsupported style format: {format}")
    return STYLE_LIBRARY_DIR / format


def _validate_style_id(style_id: str) -> str:
    cleaned = style_id.strip().lower()
    if not _STYLE_ID_RE.fullmatch(cleaned):
        raise ValueError(f"Invalid style_id format: {style_id!r}")
    return cleaned


def list_style_ids(format: str) -> list[str]:
    format_dir = _validate_format(format)
    if not format_dir.is_dir():
        return []
    return sorted(
        entry.name
        for entry in format_dir.iterdir()
        if entry.is_dir()
        and _STYLE_ID_RE.fullmatch(entry.name)
        and (entry / "notes.md").is_file()
    )


def load_style_notes(format: str, style_id: str) -> str:
    format_dir = _validate_format(format)
    cleaned_id = _validate_style_id(style_id)
    available = list_style_ids(format)
    style_dir = (format_dir / cleaned_id).resolve()
    try:
        style_dir.relative_to(format_dir.resolve())
    except ValueError as error:
        raise ValueError(f"Invalid style_id path: {style_id!r}") from error
    notes_path = style_dir / "notes.md"
    if not notes_path.is_file():
        available_text = ", ".join(available) if available else "none"
        raise ValueError(
            f"Unknown style_id '{cleaned_id}' for format '{format}'. "
            f"Available styles: {available_text}"
        )
    content = notes_path.read_text(encoding="utf-8").strip()
    if not content:
        raise RuntimeError(f"Style notes file is empty: {notes_path}")
    return content


def _extract_style_summary_line(format: str, style_id: str, notes: str) -> str:
    title = style_id
    overview = ""
    colors: list[str] = []
    seen_colors: set[str] = set()
    in_overview = False

    for raw_line in notes.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if line.startswith("# ") and title == style_id:
            title = line[2:].strip()
            continue
        if line.startswith("## "):
            in_overview = "tổng quan" in line.lower()
            continue
        if in_overview and not overview and line.startswith("- "):
            overview = line[2:].strip()
        for hex_match in _HEX_COLOR_RE.findall(line):
            color = hex_match.upper()
            if color not in seen_colors and len(colors) < 5:
                seen_colors.add(color)
                colors.append(color)

    color_text = " ".join(colors) if colors else "campaign-driven"
    detail = f" — {overview}" if overview else ""
    preset_line = format_style_preset_line(format, style_id)
    preset_text = f" [preset: {preset_line}]" if preset_line else ""
    return f"- `{style_id}` ({title}){detail} | Palette hints: {color_text}{preset_text}"


@lru_cache(maxsize=6)
def build_style_catalog_summary(format: str) -> str:
    style_ids = list_style_ids(format)
    if not style_ids:
        return ""
    lines = [
        _extract_style_summary_line(format, style_id, load_style_notes(format, style_id))
        for style_id in style_ids
    ]
    return "\n".join(lines)


def _flatten_text(value: object) -> str:
    if isinstance(value, dict):
        return " ".join(_flatten_text(item) for item in value.values())
    if isinstance(value, list):
        return " ".join(_flatten_text(item) for item in value)
    if value is None:
        return ""
    return str(value)


def _seed_pick(candidates: list[str], seed: str) -> str:
    if not candidates:
        raise ValueError("Candidates list cannot be empty")
    if not seed:
        return candidates[0]
    digest = hashlib.sha256(seed.encode("utf-8")).digest()
    return candidates[int.from_bytes(digest[:4], "big") % len(candidates)]


def choose_default_style_id(
    format: str,
    content: dict[str, object],
    design_notes: str | None = None,
    variation_seed: str = "",
    excluded_styles: set[str] | None = None,
) -> str | None:
    """Select the best-matching style_id from the library when the user/AI omits one."""
    available = list_style_ids(format)
    if not available:
        return None
    available_set = set(available)
    excluded = {s.strip().lower() for s in (excluded_styles or set()) if s}
    haystack = f"{_flatten_text(content)} {design_notes or ''}".lower()

    def pick_if_available(candidates: tuple[str, ...]) -> str | None:
        matched = [style for style in candidates if style in available_set]
        if not matched:
            return None
        fresh = [style for style in matched if style not in excluded]
        if excluded and not fresh:
            return None
        pool = fresh or matched
        return _seed_pick(pool, variation_seed) if len(pool) > 1 else pool[0]

    rules: dict[str, list[tuple[tuple[str, ...], tuple[str, ...]]]] = {
        "leaflet": [
            (
                ("môi trường", "thiên nhiên", "bền vững", "esg", "cộng đồng", "eco", "nature", "green", "xanh"),
                ("eco-double-wave", "nature-concentric-arc", "nature-minimal-curve"),
            ),
            (
                ("giảm giá", "ưu đãi", "khuyến mãi", "sale", "voucher", "promo", "học bổng", "early bird", "coupon", "deal"),
                ("swiss-promo-grid", "vibrant-minimal-contrast", "bold-typo-poster"),
            ),
            (
                ("workshop", "ai ", "ai-", "trí tuệ nhân tạo", "công nghệ", "tech", "api", "lab", "tuyển sinh", "open day", "digital", "phần mềm", "prompt"),
                ("vibrant-minimal-contrast", "neo-pop-youthful", "bold-typo-poster", "minimalist-bento-card", "swiss-promo-grid"),
            ),
            (
                ("triển lãm", "văn hóa", "nghệ thuật", "học thuật", "editorial", "tạp chí", "sách", "hội thảo khoa học"),
                ("editorial-storytelling", "bold-typo-poster"),
            ),
            (
                ("thủ công", "bakery", "cafe", "cà phê", "organic", "spa", "wellness", "gốm", "thuần chay"),
                ("crafted-organic-tactile",),
            ),
        ],
        "brochure": [
            (
                ("f&b", "ẩm thực", "nhà hàng", "quán ăn", "menu", "món ăn", "giảm giá", "voucher", "khai trương"),
                ("trifold-fnb-geometric", "vibrant-colorblock-trifold"),
            ),
            (
                ("môi trường", "thiên nhiên", "organic", "eco", "spa", "wellness", "xanh", "thực phẩm sạch"),
                ("trifold-eco-botanical",),
            ),
            (
                ("xây dựng", "kỹ thuật", "công nghiệp", "logistics", "b2b", "nhà thầu", "cơ điện"),
                ("trifold-corporate-ribbon", "swiss-grid-corporate", "infographic-data-trifold"),
            ),
            (
                ("ai ", "ai-", "trí tuệ nhân tạo", "công nghệ", "saas", "crm", "tech", "lab", "chuyển đổi số", "api"),
                ("modern-tech-gradient", "infographic-data-trifold", "phygital-qr-minimal-trifold", "vibrant-colorblock-trifold"),
            ),
            (
                ("cao cấp", "luxury", "resort", "bất động sản", "kiến trúc", "nội thất", "thời trang", "hạng sang"),
                ("editorial-luxury-magazine",),
            ),
            (
                ("tài chính", "đại học", "tuyển sinh", "đào tạo", "báo cáo", "giáo dục", "ngân hàng", "doanh nghiệp"),
                ("swiss-grid-corporate", "infographic-data-trifold", "phygital-qr-minimal-trifold", "vibrant-colorblock-trifold", "modern-tech-gradient"),
            ),
        ],
        "email": [
            (
                ("giảm giá", "ưu đãi", "khuyến mãi", "sale", "hạn chót", "early bird", "voucher", "deadline", "học bổng"),
                ("promo-inverted-pyramid", "modular-card-ecommerce", "zigzag-story-email", "saas-product-launch"),
            ),
            (
                ("bản tin", "newsletter", "hàng tuần", "hàng tháng", "điểm tin", "cập nhật tuần"),
                ("editorial-newsletter", "zigzag-story-email", "modular-card-ecommerce"),
            ),
            (
                ("sản phẩm", "combo", "mua ngay", "cửa hàng", "đơn hàng", "bộ sưu tập", "chương trình", "ngành học"),
                ("modular-card-ecommerce", "zigzag-story-email", "promo-inverted-pyramid"),
            ),
            (
                ("ra mắt", "tính năng", "ai ", "ai-", "api", "workshop", "beta", "crm", "công nghệ", "prompt", "open day", "tuyển sinh"),
                ("saas-product-launch", "dark-mode-native", "zigzag-story-email", "modular-card-ecommerce", "editorial-newsletter"),
            ),
        ],
    }

    for keywords, candidates in rules.get(format, ()):
        if any(keyword in haystack for keyword in keywords):
            chosen = pick_if_available(candidates)
            if chosen:
                return chosen

    fresh_available = [style for style in available if style not in excluded]
    return _seed_pick(fresh_available or available, variation_seed)


def build_style_reference_block(
    format: str, style_id: str | None = None
) -> str:
    if style_id is not None:
        cleaned_id = _validate_style_id(style_id)
        notes = load_style_notes(format, cleaned_id)
        preset_line = format_style_preset_line(format, cleaned_id)
        preset_block = (
            f"\n\n## System Attributes Preset ({cleaned_id})\n"
            "Use these exact native schema attributes as the baseline for this style "
            "(only deviate if required by content readability or review_feedback):\n"
            f"- {preset_line}\n"
            if preset_line
            else ""
        )
        return (
            f"# Selected Style Reference ({cleaned_id})\n\n"
            "Adapt this visual reference faithfully to the campaign content by translating "
            "its palette mood, typography feel, shape language, background style, and "
            "layout rhythm into the JSON schema's allowed tokens. "
            f'Return `"style_id": "{cleaned_id}"` in your JSON output. '
            "Preserve exact campaign facts and copy (never copy placeholder text from the reference), "
            f"and guarantee >= 4.5:1 text/background contrast.{preset_block}\n\n"
            f"{notes}"
        )

    catalog = build_style_catalog_summary(format)
    if not catalog:
        return ""
    email_note = (
        "\nAll 6 email styles below are versatile layout patterns well-suited for "
        "education, admissions, scholarships, and event campaigns—do NOT restrict "
        "a style by its slug name (`modular-card-ecommerce` works great for "
        "multi-highlight/scholarship/program cards, `saas-product-launch` for "
        "Open Day/program announcements, `dark-mode-native` for bold modern/tech "
        "events, `zigzag-story-email` for two-column alternating storytelling). "
        "Actively vary across all 6 styles instead of defaulting to `promo-inverted-pyramid`.\n"
        if format == "email"
        else ""
    )
    return (
        f"# Available Style Library References ({format})\n\n"
        "No fixed `style_id` was forced. You MUST choose the single best-matching `style_id` "
        'from the list below and return it in the JSON field `"style_id"`, based on the '
        "campaign mood, audience, and `variation_seed` (avoid repeating the same look every time). "
        f"Translate its palette and layout rhythm into valid schema tokens with >= 4.5:1 contrast:\n{email_note}\n"
        f"{catalog}"
    )
