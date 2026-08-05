from pydantic import BaseModel, Field


class SceneSegmentScript(BaseModel):
    start_time_sec: float
    duration_sec: float
    end_time_sec: float
    target_char_count: int
    estimated_word_count: int
    scene_description: str
    voiceover_script: str
    scene_type: str | None = None
    scene_role: str | None = None
    should_speak: bool | None = None
    narration_goal: str | None = None
    visual_facts: list[str] = Field(default_factory=list)
    continuity_hint: str | None = None
    quality_warnings: list[str] = Field(default_factory=list)


class VideoScriptManifest(BaseModel):
    segments: list[SceneSegmentScript]
