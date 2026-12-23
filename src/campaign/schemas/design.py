import re
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator, model_validator


class DesignGenerationRequest(BaseModel):
    """References previously generated content to create a visual draft."""

    content_id: str = Field(min_length=36, max_length=36)
    design_notes: str | None = Field(default=None, max_length=1200)
    style_id: str | None = Field(default=None, max_length=64)


class ImagePromptSpec(BaseModel):
    slot: str = Field(min_length=1, max_length=40)
    prompt: str = Field(min_length=8, max_length=500)
    search_query: str = Field(min_length=3, max_length=120)
    orientation: Literal["portrait", "landscape", "square"] = "landscape"
    aspect_ratio: Literal["wide", "landscape", "square", "portrait", "tall"] = "landscape"
    intended_role: Literal["feature", "background", "supporting"] = "feature"


class ImageBriefInput(BaseModel):
    format: Literal["email", "brochure", "leaflet"]
    content: dict[str, object]
    required_slots: list[str]
    design_notes: str | None = None
    style_id: str | None = Field(default=None, max_length=64)
    variation_seed: str = Field(default="", max_length=32)
    previous_image_prompts: list[str] = Field(default_factory=list, max_length=8)


class ImageBriefPlan(BaseModel):
    style_direction: str = Field(min_length=5, max_length=400)
    preferred_background_mode: Literal["vector_style", "photo_background"] = "vector_style"
    image_prompts: list[ImagePromptSpec] = Field(default_factory=list, max_length=6)


class GeneratedImageContext(BaseModel):
    slot: str
    prompt_used: str
    is_ai_generated: bool = False
    width: int = 0
    height: int = 0
    intended_role: Literal["feature", "background", "supporting"] = "feature"
    dominant_colors: list[str] = Field(default_factory=list, max_length=5)
    brightness: Literal["dark", "medium", "light", "unknown"] = "unknown"


class DesignAgentInput(BaseModel):
    format: Literal["email", "brochure", "leaflet"]
    content: dict[str, object]
    available_layouts: list[str]
    available_components: list[str]
    required_slots: list[str]
    design_notes: str | None = None
    style_id: str | None = Field(default=None, max_length=64)
    variation_seed: str = Field(default="", max_length=32)
    review_feedback: list[str] = Field(default_factory=list, max_length=8)
    art_direction_brief: str | None = None
    preferred_background_mode: Literal["vector_style", "photo_background"] = "vector_style"
    generated_images: list[GeneratedImageContext] = Field(default_factory=list, max_length=6)
    previous_designs: list[dict[str, Any]] = Field(default_factory=list, max_length=5)


class DesignPalette(BaseModel):
    """Campaign-specific color tokens. Hex values are open-ended, roles are semantic."""

    tokens: dict[str, str] = Field(min_length=10, max_length=32)

    @field_validator("tokens")
    @classmethod
    def validate_tokens(cls, tokens: dict[str, str]) -> dict[str, str]:
        required = {
            "primary", "secondary", "accent", "background", "surface",
            "text", "muted_text", "on_primary", "on_accent", "border",
        }
        if not required.issubset(tokens):
            missing = ", ".join(sorted(required - set(tokens)))
            raise ValueError(f"Palette is missing required semantic tokens: {missing}")
        for name, value in tokens.items():
            if not re.fullmatch(r"[a-z][a-z0-9_]{0,31}", name):
                raise ValueError(f"Invalid palette token name: {name}")
            if not re.fullmatch(r"#[0-9a-fA-F]{6}", value):
                raise ValueError(f"Palette token {name} must be a six-digit hex color")
        return {name: value.upper() for name, value in tokens.items()}


class DesignTypography(BaseModel):
    """Safe font and type scale roles, mapped to renderer-owned font stacks."""

    heading_family: Literal["neutral", "humanist", "editorial", "geometric"] = "neutral"
    body_family: Literal["neutral", "humanist", "editorial", "geometric"] = "neutral"
    scale: Literal["compact", "standard", "expressive"] = "standard"
    heading_weight: Literal["semibold", "bold", "black"] = "bold"
    letter_style: Literal["normal", "tight", "wide"] = "normal"


def _relative_luminance(color: str) -> float:
    channels = [int(color[index:index + 2], 16) / 255 for index in (1, 3, 5)]
    linear = [channel / 12.92 if channel <= 0.04045 else ((channel + 0.055) / 1.055) ** 2.4 for channel in channels]
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]


def contrast_ratio(first: str, second: str) -> float:
    luminances = sorted((_relative_luminance(first), _relative_luminance(second)))
    return (luminances[1] + 0.05) / (luminances[0] + 0.05)


class SlotDesign(BaseModel):
    """Validated, reusable composition choices for one physical/editor slot."""

    slot: str = Field(min_length=1, max_length=40)
    composition: Literal[
        "hero", "editorial", "cards", "split", "timeline", "mosaic",
        "poster", "sequence", "grid", "manifesto",
    ]
    block_order: list[
        Literal[
            "brand",
            "image",
            "eyebrow",
            "preheader",
            "heading",
            "body",
            "key_points",
            "cta",
            "closing",
        ]
    ] = Field(min_length=1, max_length=9)
    density: Literal["airy", "balanced", "compact"] = "balanced"
    image_placement: Literal["top", "bottom", "center", "side", "background", "none"] = "none"
    emphasis: Literal["primary", "supporting", "quiet"] = "supporting"
    alignment: Literal["left", "center", "right"] = "left"
    vertical_alignment: Literal["top", "center", "bottom", "distributed"] = "top"
    content_width: Literal["narrow", "standard", "wide", "full"] = "standard"
    information_style: Literal["plain", "bullets", "tiles", "timeline", "numbered", "inline"] = "plain"
    cta_style: Literal["solid", "outline", "text", "banner"] = "solid"
    surface_style: Literal["open", "rule", "tint", "frame", "panel"] = "open"
    background_style: Literal[
        "solid",
        "split_top_bottom",
        "wave_bottom",
        "wave_top",
        "framed_band",
        "diagonal_prism",
        "ribbon_header",
        "editorial_gradient",
        "tech_grid",
        "swiss_grid",
        "bento_modular",
        "neo_pop",
    ] = "solid"
    decoration: Literal["none", "geometric", "organic", "linework", "editorial"] = "none"
    image_ratio: Literal["auto", "landscape", "wide", "square", "portrait", "tall"] = "auto"
    image_fit: Literal["cover", "contain"] = "cover"
    image_shape: Literal[
        "square", "soft", "circle", "circle_dashed", "arch", "pill", "hexagon", "cut"
    ] = "soft"
    image_focus_x: int = Field(default=50, ge=0, le=100)
    image_focus_y: int = Field(default=50, ge=0, le=100)
    background_token: str = "surface"
    text_token: str = "text"
    accent_token: str = "accent"

    @field_validator("block_order")
    @classmethod
    def require_unique_blocks(cls, blocks: list[str]) -> list[str]:
        if len(blocks) != len(set(blocks)):
            raise ValueError("A design block can appear only once per slot")
        return blocks


class DesignImageQuery(BaseModel):
    slot: str = Field(min_length=1, max_length=40)
    query: str = Field(min_length=3, max_length=120)
    orientation: Literal["portrait", "landscape", "square"] = "landscape"
    aspect_ratio: Literal["wide", "landscape", "square", "portrait", "tall"] = "landscape"


class DesignPlan(BaseModel):
    """Small, validated design vocabulary used by the deterministic renderer."""

    layout_variant: Literal["editorial", "cards", "hero", "split", "timeline"]
    theme_variant: str = Field(min_length=2, max_length=80)
    style_id: str | None = Field(default=None, max_length=64)
    visual_motif: Literal["campus", "learning", "technology", "community", "geometric"]
    design_summary: str = Field(min_length=8, max_length=500)
    slot_order: list[str] = Field(min_length=1, max_length=8)
    palette: DesignPalette
    typography: DesignTypography = Field(default_factory=DesignTypography)
    spacing: Literal["compact", "balanced", "generous"] = "balanced"
    shape_language: Literal["angular", "soft", "organic", "editorial", "minimal"] = "soft"
    decorative_language: Literal["none", "geometric", "organic", "linework", "editorial"] = "none"
    spread_style: Literal[
        "auto",
        "organic_wave",
        "diagonal_ribbon",
        "horizontal_band",
        "playful_circle",
        "tech_grid",
        "editorial_clean",
    ] = "auto"
    art_direction: str = Field(default="", max_length=240)
    image_query: str | None = Field(default=None, max_length=120)
    image_queries: list[DesignImageQuery] = Field(default_factory=list, max_length=4)
    slot_designs: list[SlotDesign] = Field(default_factory=list, max_length=8)
    warnings: list[str] = Field(default_factory=list, max_length=10)

    @model_validator(mode="after")
    def validate_slot_palette_usage(self) -> "DesignPlan":
        tokens = self.palette.tokens
        image_slots = [item.slot for item in self.image_queries]
        if len(image_slots) != len(set(image_slots)):
            raise ValueError("Only one image query is allowed for each slot")
        if any(slot not in self.slot_order for slot in image_slots):
            raise ValueError("Image queries must reference a required slot")
        for slot in self.slot_designs:
            for name in (slot.background_token, slot.text_token, slot.accent_token):
                if name not in tokens:
                    raise ValueError(f"Slot {slot.slot} references unknown palette token {name}")
            if contrast_ratio(tokens[slot.background_token], tokens[slot.text_token]) < 4.5:
                raise ValueError(
                    f"Slot {slot.slot} text/background palette pair does not meet 4.5:1 contrast"
                )
        required_pairs = (
            ("text", "background"),
            ("text", "surface"),
            ("muted_text", "background"),
            ("on_primary", "primary"),
            ("on_accent", "accent"),
        )
        for foreground, background in required_pairs:
            if contrast_ratio(tokens[foreground], tokens[background]) < 4.5:
                raise ValueError(
                    f"Palette pair {foreground}/{background} does not meet 4.5:1 contrast"
                )
        return self


class VisualReviewRequest(BaseModel):
    format: Literal["email", "brochure", "leaflet"]
    content_summary: str = Field(max_length=2400)
    design_summary: str = Field(max_length=500)
    design_notes: str | None = Field(default=None, max_length=1200)
    attempt: int = Field(ge=1, le=3)


class VisualReviewResult(BaseModel):
    score: int = Field(ge=1, le=10)
    passed: bool
    issues: list[str] = Field(default_factory=list, max_length=8)
    recommendations: list[str] = Field(default_factory=list, max_length=8)


class DesignGenerationResponse(BaseModel):
    design_id: str
    content_id: str
    format: Literal["email", "brochure", "leaflet"]
    layout_variant: str
    theme_variant: str
    visual_motif: str
    design_summary: str
    preview_url: str
    style_id: str | None = None
    contains_ai_media: bool = False
    warnings: list[str] = Field(default_factory=list)
    provider: str
