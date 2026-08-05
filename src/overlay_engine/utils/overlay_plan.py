import json
from pathlib import Path

from overlay_engine.utils.llm_parser import SubtitleAggregator
from overlay_engine.utils.registry import TemplateRegistry

registry = TemplateRegistry()
aggregator = SubtitleAggregator()

MAX_OVERLAY_DURATION_MS = 3000
MIN_OVERLAY_SCALE = 0.75
MAX_OVERLAY_SCALE = 1.5

FIELD_ALIASES = {
    "id": "template_id",
    "templateId": "template_id",
    "template": "template_id",
    "subtitleIds": "source_subtitle_ids",
    "sourceSubtitleIds": "source_subtitle_ids",
    "startSubtitleId": "start_subtitle_id",
    "endSubtitleId": "end_subtitle_id",
    "start": "start_ms",
    "startMs": "start_ms",
    "duration": "duration_ms",
    "durationMs": "duration_ms",
    "dur_ms": "duration_ms",
    "pos": "position",
    "vars": "variables",
}

VALID_POSITIONS = (
    "center",
    "center-card",
    "top-center",
    "bottom-center",
    "top-left",
    "top-right",
    "bottom-left",
    "bottom-right",
)


def _normalize_styles(style: str | list[str] | None) -> list[str]:
    if isinstance(style, str):
        try:
            style = json.loads(style)
        except json.JSONDecodeError:
            style = [part.strip() for part in style.split(",") if part.strip()]
    if isinstance(style, list):
        return [item for item in style if isinstance(item, str) and item in registry.catalog]
    return [style] if isinstance(style, str) and style in registry.catalog else []

def _clamp_int(value, default: int, min_value: int, max_value: int) -> int:
    try:
        parsed = int(float(value))
    except (TypeError, ValueError):
        return default
    return max(min_value, min(max_value, parsed))


def _clamp_float(value, default: float, min_value: float, max_value: float) -> float:
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return default
    return max(min_value, min(max_value, parsed))


def _normalize_text_value(value):
    if isinstance(value, list):
        return [_normalize_text_value(item) for item in value]
    if isinstance(value, dict):
        return {key: _normalize_text_value(item) for key, item in value.items()}
    return value


def _normalize_source_subtitle_ids(scene: dict, subtitle_lookup: dict[int, dict]) -> list[int]:
    subtitle_ids = scene.get("source_subtitle_ids")
    if subtitle_ids is None and scene.get("start_subtitle_id") is not None and scene.get("end_subtitle_id") is not None:
        start_id = _clamp_int(scene.get("start_subtitle_id"), -1, -1, 10_000_000)
        end_id = _clamp_int(scene.get("end_subtitle_id"), -1, -1, 10_000_000)
        if start_id > end_id:
            start_id, end_id = end_id, start_id
        subtitle_ids = [subtitle_id for subtitle_id in subtitle_lookup if start_id <= subtitle_id <= end_id]
    if isinstance(subtitle_ids, int):
        subtitle_ids = [subtitle_ids]
    normalized = sorted(
        {
            _clamp_int(subtitle_id, -1, -1, 10_000_000)
            for subtitle_id in (subtitle_ids or [])
            if _clamp_int(subtitle_id, -1, -1, 10_000_000) in subtitle_lookup
        }
    )
    return normalized


def _build_template_specs(styles: list[str], preferred_template_id: str | None) -> list[dict]:
    theme_ids = styles or sorted(registry.catalog.keys())

    specs: list[dict] = []
    for theme_id in theme_ids:
        for template_key, meta in sorted(registry.catalog.get(theme_id, {}).items()):
            template_id = f"{theme_id}/{template_key}"
            specs.append(
                {
                    "template_id": template_id,
                    "theme": theme_id,
                    "name": meta.get("name", template_key),
                    "variables": meta.get("variables", {}),
                    "default_duration_ms": int(float(meta.get("defaultDuration", 3)) * 1000),
                    "guidance": " ".join(meta.get("readme", "").strip().splitlines()[:3]).strip(),
                    "preferred": template_id == preferred_template_id,
                }
            )
    specs.sort(key=lambda item: (not item["preferred"], item["template_id"]))
    return specs


def _repair_scene(scene: dict, index: int, subtitle_lookup: dict[int, dict]) -> tuple[dict, list[str]]:
    for alias, canonical in FIELD_ALIASES.items():
        if alias in scene and canonical not in scene:
            scene[canonical] = scene.pop(alias)

    template_id = str(scene.get("template_id") or "").strip()
    if not template_id:
        return scene, [f"Scene {index}: missing 'template_id'."]

    _, _, meta = registry._resolve_template(template_id)
    if not meta:
        return scene, [f"Scene {index}: template '{template_id}' does not exist."]

    source_subtitle_ids = _normalize_source_subtitle_ids(scene, subtitle_lookup)
    if not source_subtitle_ids:
        return scene, [f"Scene {index} ({template_id}): missing valid 'source_subtitle_ids'."]

    span_start_ms = min(subtitle_lookup[subtitle_id]["start_ms"] for subtitle_id in source_subtitle_ids)
    span_end_ms = max(subtitle_lookup[subtitle_id]["end_ms"] for subtitle_id in source_subtitle_ids)
    if span_start_ms >= span_end_ms:
        return scene, [f"Scene {index} ({template_id}): invalid subtitle span."]

    start_ms = _clamp_int(scene.get("start_ms"), span_start_ms, span_start_ms, span_end_ms - 1)
    max_duration_ms = min(span_end_ms - start_ms, MAX_OVERLAY_DURATION_MS)
    default_duration_ms = min(int(float(meta.get("defaultDuration", 3)) * 1000), max_duration_ms)
    duration_ms = _clamp_int(scene.get("duration_ms"), default_duration_ms, 200, max_duration_ms)
    if duration_ms <= 0:
        return scene, [f"Scene {index} ({template_id}): duration is empty."]

    position = str(scene.get("position") or "center").strip()
    if position not in VALID_POSITIONS:
        position = "center"

    variables = {key: "" for key in meta.get("variables", {})}
    raw_variables = scene.get("variables")
    if isinstance(raw_variables, dict):
        variables.update(raw_variables)

    end_ms = start_ms + duration_ms
    if end_ms > span_end_ms:
        end_ms = span_end_ms
        duration_ms = end_ms - start_ms
    if duration_ms <= 0:
        return scene, [f"Scene {index} ({template_id}): resolved duration is empty."]

    return {
        "template_id": template_id,
        "start_ms": start_ms,
        "end_ms": end_ms,
        "duration_ms": duration_ms,
        "variables": _normalize_text_value(variables),
        "position": position,
        "scale": _clamp_float(scene.get("scale"), 1.0, MIN_OVERLAY_SCALE, MAX_OVERLAY_SCALE),
        "duration_sec": round(duration_ms / 1000, 3),
        "source_subtitle_ids": source_subtitle_ids,
        "start_subtitle_id": source_subtitle_ids[0],
        "end_subtitle_id": source_subtitle_ids[-1],
    }, []


def _overlap(a: dict, b: dict) -> bool:
    return a["start_ms"] < b["end_ms"] and b["start_ms"] < a["end_ms"]


def _resolve_overlaps(scenes: list[dict], subtitle_lookup: dict[int, dict]) -> list[dict]:
    resolved: list[dict] = []
    for scene in sorted(scenes, key=lambda item: (item["start_ms"], item["end_ms"], item["template_id"])):
        repaired = dict(scene)
        shared_previous = [
            other
            for other in resolved
            if set(other["source_subtitle_ids"]).intersection(repaired["source_subtitle_ids"]) and _overlap(other, repaired)
        ]
        if shared_previous:
            repaired["start_ms"] = max(other["end_ms"] for other in shared_previous)
            span_end_ms = max(
                subtitle_lookup[subtitle_id]["end_ms"] for subtitle_id in repaired["source_subtitle_ids"]
            )
            repaired["end_ms"] = min(repaired["start_ms"] + repaired["duration_ms"], span_end_ms)
            repaired["duration_ms"] = repaired["end_ms"] - repaired["start_ms"]
            repaired["duration_sec"] = round(repaired["duration_ms"] / 1000, 3)
        if repaired["duration_ms"] > 0 and repaired["start_ms"] < repaired["end_ms"]:
            resolved.append(repaired)
    return resolved


def tool_analyze_subtitle(srt_path: str, style: str | list[str] | None = None, preferred_template_id: str | None = None) -> dict:
    try:
        subtitle_items = aggregator.get_subtitle_items(srt_path)
        styles = _normalize_styles(style)
        return {
            "status": "success",
            "subtitle_items": subtitle_items,
            "available_styles": styles,
            "template_specs": _build_template_specs(styles, preferred_template_id),
        }
    except Exception as exc:
        return {"status": "error", "message": str(exc)}


def tool_validate_and_save_composition_plan(
    raw_scenes: object,
    output_path: str,
    subtitle_items: list[dict],
) -> dict:
    if not isinstance(raw_scenes, list) or not raw_scenes:
        return {"status": "error", "message": "scenes must be a non-empty list."}

    subtitle_lookup = {item["id"]: item for item in subtitle_items}
    repaired: list[dict] = []
    errors: list[str] = []
    for index, scene in enumerate(raw_scenes):
        if not isinstance(scene, dict):
            errors.append(f"Scene {index}: item must be an object.")
            continue
        fixed, scene_errors = _repair_scene(dict(scene), index, subtitle_lookup)
        errors.extend(scene_errors)
        if not scene_errors:
            repaired.append(fixed)

    if errors:
        return {"status": "invalid", "errors": errors, "repaired_count": len(repaired)}

    plan = {
        "generated_by": "video-overlay-agent-single-pass",
        "total_scenes": len(repaired),
        "scenes": _resolve_overlaps(repaired, subtitle_lookup),
    }
    plan["total_scenes"] = len(plan["scenes"])

    try:
        out = Path(output_path)
        out.parent.mkdir(parents=True, exist_ok=True)
        with out.open("w", encoding="utf-8") as handle:
            json.dump(plan, handle, ensure_ascii=False, indent=2)
        return {"status": "success", "output_path": str(out.resolve()), "total_scenes": len(plan["scenes"])}
    except Exception as exc:
        return {"status": "error", "message": str(exc)}
