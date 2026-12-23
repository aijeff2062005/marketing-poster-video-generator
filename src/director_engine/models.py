from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

SceneKind = Literal["infographic", "image_motion"]
BgVariant = Literal["dark", "light"]
CreativeMode = Literal["template", "dynamic_html"]
MotionType = Literal["zoom_in", "zoom_out", "pan_left", "pan_right"]
LayoutType = Literal[
    "intro-script-card",
    "checklist-card",
    "compare-grid-2x2",
    "vertical-flowchart",
    "branch-diagram",
    "outro-bars",
    "image-ken-burns",
]

INFOGRAPHIC_LAYOUTS: tuple[str, ...] = (
    "intro-script-card",
    "checklist-card",
    "compare-grid-2x2",
    "vertical-flowchart",
    "branch-diagram",
    "outro-bars",
)

SUPPORTED_THEMES: dict[str, dict[str, str]] = {
    "dark-pink": {
        "dark_bg": "#111116",
        "light_bg": "#FFF0F5",
        "accent": "#FF1F71",
        "dark_text": "#FFFFFF",
        "light_text": "#111116",
    },
    "modern-blue": {
        "dark_bg": "#0B1220",
        "light_bg": "#EFF6FF",
        "accent": "#2563EB",
        "dark_text": "#FFFFFF",
        "light_text": "#0F172A",
    },
    "eco-green": {
        "dark_bg": "#0D1B14",
        "light_bg": "#ECFDF5",
        "accent": "#10B981",
        "dark_text": "#FFFFFF",
        "light_text": "#064E3B",
    },
}


class StoryboardScene(BaseModel):
    scene_id: int = Field(..., ge=1)
    kind: SceneKind = "infographic"
    bg_variant: BgVariant = "dark"
    layout_type: LayoutType = "intro-script-card"
    step_number: int | None = None
    estimated_sec: float = Field(default=5.0, ge=2.0, le=20.0)
    actual_sec: float | None = Field(default=None, ge=0.5)
    narration: str = Field(..., min_length=1)
    title: str = Field(..., min_length=1)
    highlights: list[str] = Field(default_factory=list)
    data: dict[str, Any] = Field(default_factory=dict)
    html_code: str | None = None
    image_prompt: str | None = None
    motion_type: MotionType = "zoom_in"


class ArtDirection(BaseModel):
    visual_style: str = Field(
        default="glassmorphism",
        description="e.g. glassmorphism, neobrutalism, apple-keynote, cyberpunk-neon, editorial-magazine, playful-pastel",
    )
    motion_vibe: str = Field(
        default="snappy-tiktok",
        description="e.g. snappy-tiktok, bouncy-playful, smooth-editorial, kinetic-bold",
    )
    font_family: str = Field(default="Be Vietnam Pro")
    dark_bg: str = Field(default="#111116")
    light_bg: str = Field(default="#FFF0F5")
    accent: str = Field(default="#FF1F71")
    secondary_accent: str = Field(default="#38BDF8")


class VideoStoryboard(BaseModel):
    title: str = Field(..., min_length=1)
    theme: str = Field(default="auto")
    creative_mode: CreativeMode = Field(default="dynamic_html")
    art_direction: ArtDirection = Field(default_factory=ArtDirection)
    aspect_ratio: str = Field(default="9:16")
    style_bible: str = Field(
        default="Clean modern editorial photography, bright natural lighting, vibrant composition"
    )
    scenes: list[StoryboardScene] = Field(..., min_length=1, max_length=12)

    @property
    def total_duration_sec(self) -> float:
        return round(
            sum(
                scene.actual_sec if scene.actual_sec is not None else scene.estimated_sec
                for scene in self.scenes
            ),
            2,
        )
