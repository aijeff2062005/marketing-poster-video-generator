"""Single-pass overlay plan runner using LiteLLM."""
import json
import logging
import re
import warnings
from pathlib import Path

from common.env import get_env, get_env_int, get_env_optional
import litellm
from dotenv import load_dotenv

from common.paths import project_path

load_dotenv(project_path(".env"))
load_dotenv(Path(__file__).resolve().parent / ".env", override=False)
warnings.filterwarnings("ignore", message="Pydantic serializer warnings:*", category=UserWarning)
logger = logging.getLogger(__name__)


def _extract_json_text(raw_text: str) -> str:
    text = raw_text.strip()
    if "```json" in text:
        return text.split("```json", 1)[1].split("```", 1)[0].strip()
    if "```" in text:
        return text.split("```", 1)[1].split("```", 1)[0].strip()
    return text


def _json_candidates(raw_text: str) -> list[str]:
    text = _extract_json_text(raw_text).replace("\ufeff", "").strip()
    candidates = [text]
    starts = [index for index in (text.find("["), text.find("{")) if index >= 0]
    if starts:
        start = min(starts)
        end = max(text.rfind("]"), text.rfind("}"))
        if end > start:
            candidates.append(text[start : end + 1].strip())
    return [candidate for i, candidate in enumerate(candidates) if candidate and candidate not in candidates[:i]]


def _normalize_json_text(text: str) -> str:
    text = (
        text.replace("“", '"')
        .replace("”", '"')
        .replace("‘", "'")
        .replace("’", "'")
    )
    return re.sub(r",(\s*[}\]])", r"\1", text)


def _loads_json(raw_text: str) -> object:
    last_error: Exception | None = None
    for candidate in _json_candidates(raw_text):
        for attempt in (candidate, _normalize_json_text(candidate)):
            try:
                return json.loads(attempt)
            except json.JSONDecodeError as exc:
                last_error = exc
    raise last_error or ValueError("LLM response is not valid JSON.")


def _coerce_scene_list(payload: object) -> list[dict]:
    if isinstance(payload, list):
        return payload
    if isinstance(payload, dict):
        for key in ("scenes", "data", "items", "overlays"):
            value = payload.get(key)
            if isinstance(value, list):
                return value
    raise ValueError("LLM response does not contain a valid overlay list.")


def _build_overlay_prompt(
    *,
    subtitle_items: list[dict],
    template_specs: list[dict],
    styles: list[str],
    preferred_template_id: str | None,
) -> str:
    return f"""Hãy tạo kế hoạch overlay cho video quay tour/review cơ sở giáo dục từ phụ đề gốc.

Yêu cầu bắt buộc:
- Chỉ dùng thông tin có trong phụ đề gốc.
- Không bịa tên trường, địa chỉ, học phí, học bổng, kiểm định, quy mô, sức chứa, thiết bị hoặc tiện ích không xuất hiện trong phụ đề.
- Mỗi overlay phải bám đúng thời điểm thông tin đó xuất hiện trong phụ đề.
- Một đoạn phụ đề có thể có nhiều overlay.
- Các overlay dùng chung một subtitle span không được chồng thời gian lên nhau.
- Không bắt buộc các overlay phải nối tiếp sát nhau.
- start_ms và duration_ms phải nằm trong khoảng thời gian của subtitle span nguồn.
- Chỉ chọn template có trong danh sách template cho phép bên dưới.
- variables phải ngắn, rõ, đúng ý nghĩa field của template.
- Nếu không có gì đáng chú ý thì có thể bỏ qua subtitle đó.
- Chỉ được dùng template thuộc các style đã chọn: {", ".join(styles) or "Tất cả"}.
- Nếu có nhiều style, hãy phân bổ đa dạng và tránh lặp liên tiếp cùng một style khi vẫn còn style khác phù hợp.
- Không dùng liên tiếp cùng một template_id cho hai overlay kề nhau nếu còn lựa chọn phù hợp khác.
- Nếu phù hợp, ưu tiên template này: {preferred_template_id or "Không có"}.

Mỗi item đầu ra phải có đúng các field:
- template_id
- source_subtitle_ids
- start_ms
- duration_ms
- position
- scale
- variables

Position hợp lệ:
- center
- center-card
- top-center
- bottom-center
- top-left
- top-right
- bottom-left
- bottom-right

Scale nên trong khoảng 1 đến 1.2. 

Phụ đề gốc:
{json.dumps(subtitle_items, ensure_ascii=False, indent=2)}

Template được phép dùng:
{json.dumps(template_specs, ensure_ascii=False, indent=2)}

Trả về duy nhất một JSON array, ví dụ:
[
  {{
    "template_id": "minimalist/two-lines-text",
    "source_subtitle_ids": [3],
    "start_ms": 8200,
    "duration_ms": 3400,
    "position": "bottom-center",
    "scale": 1.0,
    "variables": {{
      "line1": "PHÒNG THÍ NGHIỆM",
      "line2": "THIẾT BỊ HIỆN ĐẠI"
    }}
  }}
]"""


def _json_retry_prompt(prompt: str) -> str:
    return (
        f"{prompt}\n\n"
        "Lưu ý bắt buộc:\n"
        "- Chỉ trả về JSON hợp lệ.\n"
        "- Không dùng ```.\n"
        "- Không thêm giải thích.\n"
        "- Key JSON phải dùng dấu nháy kép.\n"
        "- Không để trailing comma.\n"
    )


async def _chat_once(prompt: str) -> str:
    timeout_sec = float(get_env_int("VIDEO_OVERLAY_LLM_TIMEOUT_SEC"))
    response = await litellm.acompletion(
        model=f"openai/{get_env('VIDEO_OVERLAY_LLM_MODEL_NAME')}",
        api_key=get_env_optional("VIDEO_LLM_API_KEY") or "",
        api_base=get_env("VIDEO_LLM_BASE_URL"),
        timeout=timeout_sec,
        messages=[{"role": "user", "content": prompt}],
    )
    return response.choices[0].message.content or ""


async def _chat_json(prompt: str) -> object:
    raw_text = await _chat_once(prompt)
    try:
        return _loads_json(raw_text)
    except json.JSONDecodeError:
        logger.warning("overlay_plan: invalid_json_from_llm retrying_once")
        raw_text = await _chat_once(_json_retry_prompt(prompt))
        return _loads_json(raw_text)


async def run_agent(
    srt_path: str,
    output_plan_path: str,
    style: str = None,
    preferred_template_id: str | None = None,
    campus_context: dict | None = None,
) -> dict:
    """Generate an overlay composition plan with a single LLM call."""
    from overlay_engine.utils.overlay_plan import (
        tool_analyze_subtitle,
        tool_validate_and_save_composition_plan,
    )

    del campus_context
    logger.info(
        "overlay_plan: start srt=%s output=%s style=%s preferred_template_id=%s",
        srt_path,
        output_plan_path,
        style,
        preferred_template_id,
    )

    analysis_data = tool_analyze_subtitle(srt_path, style, preferred_template_id)
    if analysis_data.get("status") != "success":
        raise ValueError(f"Failed to analyze subtitle: {analysis_data.get('message')}")
    logger.info(
        "overlay_plan: subtitle analyzed items=%s templates=%s",
        len(analysis_data["subtitle_items"]),
        len(analysis_data["template_specs"]),
    )

    prompt = _build_overlay_prompt(
        subtitle_items=analysis_data["subtitle_items"],
        template_specs=analysis_data["template_specs"],
        styles=analysis_data.get("available_styles") or [],
        preferred_template_id=preferred_template_id,
    )
    logger.info("overlay_plan: sending single LLM request")
    llm_data = await _chat_json(prompt)
    scenes_payload = _coerce_scene_list(llm_data)
    logger.info("overlay_plan: received LLM response scenes=%s", len(scenes_payload))

    save_result = tool_validate_and_save_composition_plan(
        scenes_payload,
        output_plan_path,
        analysis_data["subtitle_items"],
    )
    if save_result.get("status") != "success":
        raise ValueError(
            f"Failed to save composition plan: {save_result.get('errors') or save_result.get('message')}"
        )
    logger.info(
        "overlay_plan: saved composition plan output=%s total_scenes=%s",
        save_result.get("output_path"),
        save_result.get("total_scenes"),
    )
    return save_result
