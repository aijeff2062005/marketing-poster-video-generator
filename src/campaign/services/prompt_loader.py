from functools import lru_cache
import os
from pathlib import Path

PROMPT_DIR = Path(
    os.getenv(
        "CAMPAIGN_PROMPTS_DIR",
        str(Path(__file__).resolve().parents[3] / "assets" / "campaign_prompts"),
    )
)
PROMPT_FILES = {
    "email": "EMAIL_CONTENT_PROMPT.md",
    "brochure": "BROCHURE_CONTENT_PROMPT.md",
    "leaflet": "LEAFLET_CONTENT_PROMPT.md",
    "article": "ARTICLE_CONTENT_PROMPT.md",
    "poster": "POSTER_CONTENT_PROMPT.md",
    "video": "VIDEO_CONTENT_PROMPT.md",
}
ENGAGEMENT_PROMPT_FILES = {
    "sentiment": "SENTIMENT_ANALYSIS_PROMPT.md",
    "comment_reply": "COMMENT_REPLY_PROMPT.md",
}
DESIGN_PROMPT_FILES = {
    "email": "EMAIL_DESIGN_PROMPT.md",
    "brochure": "BROCHURE_DESIGN_PROMPT.md",
    "leaflet": "LEAFLET_DESIGN_PROMPT.md",
}
DESIGN_KNOWLEDGE_FILES = (
    "BRAND_DESIGN_KNOWLEDGE.md",
    "GRAPHIC_DESIGN_KNOWLEDGE.md",
    "EDUCATION_DESIGN_KNOWLEDGE.md",
    "PRINT_AND_EMAIL_RULES.md",
)
FORMAT_DESIGN_KNOWLEDGE_FILES = {
    "email": "EMAIL_MARKETING_DESIGN_KNOWLEDGE.md",
    "brochure": "BROCHURE_DESIGN_KNOWLEDGE.md",
    "leaflet": "LEAFLET_DESIGN_KNOWLEDGE.md",
}
VISUAL_REVIEW_PROMPT_FILE = "VISUAL_QUALITY_REVIEW_PROMPT.md"
IMAGE_BRIEF_PROMPT_FILE = "IMAGE_BRIEF_PROMPT.md"


@lru_cache(maxsize=8)
def load_content_prompt(content_type: str) -> str:
    filename = PROMPT_FILES.get(content_type)
    if filename is None:
        raise ValueError(f"Unsupported content type: {content_type}")
    prompt_path = PROMPT_DIR / filename
    if not prompt_path.is_file():
        raise RuntimeError(f"Prompt file not found: {prompt_path}")
    prompt = prompt_path.read_text(encoding="utf-8").strip()
    if not prompt:
        raise RuntimeError(f"Prompt file is empty: {prompt_path}")
    return prompt


@lru_cache(maxsize=4)
def load_engagement_prompt(task: str) -> str:
    filename = ENGAGEMENT_PROMPT_FILES.get(task)
    if filename is None:
        raise ValueError(f"Unsupported engagement task: {task}")
    prompt_path = PROMPT_DIR / filename
    if not prompt_path.is_file():
        raise RuntimeError(f"Prompt file not found: {prompt_path}")
    prompt = prompt_path.read_text(encoding="utf-8").strip()
    if not prompt:
        raise RuntimeError(f"Prompt file is empty: {prompt_path}")
    return prompt


from campaign.services.style_library import STYLE_LIBRARY_DIR, build_style_reference_block


@lru_cache(maxsize=3)
def _load_base_design_prompt(format: str) -> str:
    filename = DESIGN_PROMPT_FILES.get(format)
    format_knowledge = FORMAT_DESIGN_KNOWLEDGE_FILES.get(format)
    if filename is None or format_knowledge is None:
        raise ValueError(f"Unsupported design format: {format}")
    prompt_paths = [
        *(PROMPT_DIR / name for name in DESIGN_KNOWLEDGE_FILES),
        PROMPT_DIR / format_knowledge,
        PROMPT_DIR / filename,
    ]
    prompts = []
    for prompt_path in prompt_paths:
        if not prompt_path.is_file():
            raise RuntimeError(f"Design knowledge file not found: {prompt_path}")
        prompt = prompt_path.read_text(encoding="utf-8").strip()
        if not prompt:
            raise RuntimeError(f"Design knowledge file is empty: {prompt_path}")
        prompts.append(prompt)
    return "\n\n".join(prompts)


def load_design_prompt(format: str, style_id: str | None = None) -> str:
    base_prompt = _load_base_design_prompt(format)
    if style_id is None and not STYLE_LIBRARY_DIR.is_dir():
        return base_prompt
    style_block = build_style_reference_block(format, style_id)
    if not style_block:
        return base_prompt
    return f"{base_prompt}\n\n{style_block}"


@lru_cache(maxsize=1)
def load_visual_review_prompt() -> str:
    prompt_path = PROMPT_DIR / VISUAL_REVIEW_PROMPT_FILE
    if not prompt_path.is_file():
        raise RuntimeError(f"Visual review prompt not found: {prompt_path}")
    prompt = prompt_path.read_text(encoding="utf-8").strip()
    if not prompt:
        raise RuntimeError(f"Visual review prompt is empty: {prompt_path}")
    return prompt


@lru_cache(maxsize=1)
def load_image_brief_prompt() -> str:
    prompt_path = PROMPT_DIR / IMAGE_BRIEF_PROMPT_FILE
    if not prompt_path.is_file():
        raise RuntimeError(f"Image brief prompt not found: {prompt_path}")
    prompt = prompt_path.read_text(encoding="utf-8").strip()
    if not prompt:
        raise RuntimeError(f"Image brief prompt is empty: {prompt_path}")
    return prompt

