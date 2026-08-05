import json
import re
from pathlib import Path
from typing import List, Tuple

from common.env import get_env, get_env_optional
import litellm
from pydantic import BaseModel, Field

from scene_pipeline.prompt_builders import (
    PLANNER_SYSTEM_PROMPT,
    WRITER_SYSTEM_PROMPT,
    build_semantic_planner_prompt,
    build_transcript_rewriter_prompt,
    build_transcript_writer_prompt,
)
from scene_pipeline.transcript_validator import validate_segment
from scene_pipeline.models import SceneSegmentScript, VideoScriptManifest
from scene_pipeline.speech_metrics import (
    count_words as _count_words,
    estimated_words as _estimate_word_count,
    scene_needs_voiceover as _scene_needs_voiceover,
    target_chars as _calc_target_chars,
)


class SemanticScenePlanSegment(BaseModel):
    scene_index: int
    scene_type: str = "transition"
    scene_role: str = "detail"
    should_speak: bool = True
    narration_goal: str = "describe_space"
    visual_facts: List[str] = Field(default_factory=list)
    continuity_hint: str = ""


class SemanticScenePlan(BaseModel):
    segments: List[SemanticScenePlanSegment]


class TranscriptDraftSegment(BaseModel):
    scene_index: int
    voiceover_script: str = ""


class TranscriptDraft(BaseModel):
    segments: List[TranscriptDraftSegment]


def _nearest_previous_text(segments: List[SceneSegmentScript], index: int) -> str:
    for prior_index in range(index - 1, -1, -1):
        text = segments[prior_index].voiceover_script.strip()
        if text:
            return text
    return ""


def _nearest_next_text(segments: List[SceneSegmentScript], index: int) -> str:
    for next_index in range(index + 1, len(segments)):
        text = segments[next_index].voiceover_script.strip()
        if text:
            return text
    return ""


def _extract_json_content(raw: str) -> str:
    match = re.search(r"(\{.*})", raw, re.DOTALL)
    return match.group(1) if match else raw


class ScriptGenerator:
    def __init__(self, debug_log_path: Path | None = None):
        self.api_base = get_env("VIDEO_LLM_BASE_URL")
        self.api_key = get_env_optional("VIDEO_LLM_API_KEY") or ""
        self.model_name = get_env("VIDEO_SCRIPT_LLM_MODEL_NAME")
        self.debug_log_path = debug_log_path

    def _log(self, content: str, mode: str = "a") -> None:
        if self.debug_log_path is None:
            return
        try:
            self.debug_log_path.parent.mkdir(parents=True, exist_ok=True)
            with self.debug_log_path.open(mode, encoding="utf-8") as handle:
                handle.write(content)
        except Exception:
            pass

    def _chat_json(self, *, system_prompt: str, user_prompt: str) -> dict:
        response = litellm.completion(
            model=f"openai/{self.model_name}",
            api_base=self.api_base,
            api_key=self.api_key,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        )
        raw = response.choices[0].message.content.strip()
        content = _extract_json_content(raw)
        self._log(
            f"\n=== SYSTEM PROMPT ===\n{system_prompt}\n\n=== USER PROMPT ===\n{user_prompt}\n\n=== RAW RESPONSE ===\n{raw}\n",
            mode="a",
        )
        return json.loads(content)

    def _chat_text(self, prompt: str) -> str:
        response = litellm.completion(
            model=f"openai/{self.model_name}",
            api_base=self.api_base,
            api_key=self.api_key,
            messages=[{"role": "user", "content": prompt}],
            timeout=15.0,
        )
        return response.choices[0].message.content.strip().strip('"\'')

    def _build_timeline_data(self, scene_timeline: List[Tuple[float, float, str]]) -> list[dict]:
        timeline_data: list[dict] = []
        for idx, (start, end, desc) in enumerate(scene_timeline):
            duration = end - start
            target_char_count = _calc_target_chars(duration)
            timeline_data.append(
                {
                    "scene_index": idx,
                    "start": round(start, 2),
                    "end": round(end, 2),
                    "dur": round(duration, 2),
                    "target_char_count": target_char_count,
                    "estimated_word_count": _estimate_word_count(target_char_count),
                    "estimated_seconds_formula": "len(voiceover_script) / 13 * 1.1",
                    "desc": desc,
                }
            )
        return timeline_data

    def _generate_semantic_plan(
        self,
        timeline_data: list[dict],
        metadata_text: str | None,
    ) -> SemanticScenePlan:
        prompt = build_semantic_planner_prompt(timeline_data, metadata_text or "")
        data = self._chat_json(system_prompt=PLANNER_SYSTEM_PROMPT, user_prompt=prompt)
        segments = data.get("segments", [])
        normalized: list[SemanticScenePlanSegment] = []
        segment_map = {
            int(item.get("scene_index", -1)): item
            for item in segments
            if isinstance(item, dict) and str(item.get("scene_index", "")).strip()
        }

        for scene in timeline_data:
            raw = segment_map.get(scene["scene_index"], {})
            if not isinstance(raw, dict):
                raw = {}
            required_scene = _scene_needs_voiceover(scene["scene_index"], len(timeline_data))
            should_speak = bool(raw.get("should_speak", True))
            if required_scene:
                should_speak = True
            normalized.append(
                SemanticScenePlanSegment(
                    scene_index=scene["scene_index"],
                    scene_type=str(raw.get("scene_type") or ("opening" if scene["scene_index"] == 0 else "closing" if scene["scene_index"] == len(timeline_data) - 1 else "transition")),
                    scene_role=str(raw.get("scene_role") or ("hook" if scene["scene_index"] == 0 else "cta" if scene["scene_index"] == len(timeline_data) - 1 else "detail")),
                    should_speak=should_speak,
                    narration_goal=str(raw.get("narration_goal") or ("greeting_and_intro" if scene["scene_index"] == 0 else "closing_cta" if scene["scene_index"] == len(timeline_data) - 1 else "describe_space")),
                    visual_facts=[str(item).strip() for item in raw.get("visual_facts", []) if str(item).strip()],
                    continuity_hint=str(raw.get("continuity_hint") or ""),
                )
            )

        return SemanticScenePlan(segments=normalized)

    def _generate_transcript_draft(
        self,
        timeline_data: list[dict],
        semantic_plan: SemanticScenePlan,
        metadata_text: str | None,
    ) -> TranscriptDraft:
        prompt = build_transcript_writer_prompt(
            timeline_data,
            [segment.model_dump(mode="json") for segment in semantic_plan.segments],
            metadata_text or "",
        )
        data = self._chat_json(system_prompt=WRITER_SYSTEM_PROMPT, user_prompt=prompt)
        segments = data.get("segments", [])
        segment_map = {
            int(item.get("scene_index", -1)): item
            for item in segments
            if isinstance(item, dict) and str(item.get("scene_index", "")).strip()
        }

        normalized: list[TranscriptDraftSegment] = []
        for scene in timeline_data:
            raw = segment_map.get(scene["scene_index"], {})
            text = str(raw.get("voiceover_script") or "").strip() if isinstance(raw, dict) else ""
            normalized.append(
                TranscriptDraftSegment(
                    scene_index=scene["scene_index"],
                    voiceover_script=text,
                )
            )
        return TranscriptDraft(segments=normalized)

    def _rewrite_segment(
        self,
        *,
        segment: SceneSegmentScript,
        scene_index: int,
        total_scenes: int,
        metadata_text: str | None,
        previous_text: str,
        next_text: str,
        issues: list[str],
    ) -> str:
        prompt = build_transcript_rewriter_prompt(
            text=segment.voiceover_script,
            target_chars=segment.target_char_count,
            target_words=segment.estimated_word_count,
            scene_desc=segment.scene_description,
            scene_index=scene_index,
            total_scenes=total_scenes,
            metadata_text=metadata_text,
            previous_text=previous_text,
            next_text=next_text,
            scene_type=segment.scene_type,
            scene_role=segment.scene_role,
            narration_goal=segment.narration_goal,
            visual_facts=segment.visual_facts,
            continuity_hint=segment.continuity_hint,
            issues=issues,
        )

        self._log(
            f"\n--- REWRITE scene {scene_index + 1}/{total_scenes} "
            f"(target: {segment.target_char_count} chars / {segment.estimated_word_count} words, "
            f"actual: {len(segment.voiceover_script)} chars / {_count_words(segment.voiceover_script)} words) ---\n"
            f"Issues:\n" + "\n".join(f"- {issue}" for issue in issues) + "\n"
            f"Input: \"{segment.voiceover_script}\"\n"
        )

        best_result = segment.voiceover_script
        for attempt in range(3):
            try:
                result = self._chat_text(prompt)
                char_count = len(result)
                word_count = _count_words(result)
                self._log(f"  Attempt {attempt + 1}: \"{result}\" ({char_count} chars / {word_count} words)\n")
                if not result and not _scene_needs_voiceover(scene_index, total_scenes):
                    return result
                if result and char_count <= segment.target_char_count and word_count <= segment.estimated_word_count:
                    return result
                if len(result) < len(best_result) or not best_result:
                    best_result = result
            except Exception as exc:
                self._log(f"  Attempt {attempt + 1} failed: {exc}\n")

        return best_result

    def generate_script(
        self,
        scene_timeline: List[Tuple[float, float, str]],
        metadata: str = None,
    ) -> VideoScriptManifest:
        timeline_data = self._build_timeline_data(scene_timeline)
        self._log("", mode="w")

        semantic_plan = self._generate_semantic_plan(timeline_data, metadata)
        transcript_draft = self._generate_transcript_draft(timeline_data, semantic_plan, metadata)

        segments: list[SceneSegmentScript] = []
        semantic_lookup = {segment.scene_index: segment for segment in semantic_plan.segments}
        draft_lookup = {segment.scene_index: segment for segment in transcript_draft.segments}

        for scene in timeline_data:
            idx = scene["scene_index"]
            plan = semantic_lookup[idx]
            draft = draft_lookup[idx]
            segments.append(
                SceneSegmentScript(
                    start_time_sec=scene["start"],
                    end_time_sec=scene["end"],
                    duration_sec=scene["dur"],
                    target_char_count=scene["target_char_count"],
                    estimated_word_count=scene["estimated_word_count"],
                    scene_description=scene["desc"],
                    voiceover_script=draft.voiceover_script if plan.should_speak else "",
                    scene_type=plan.scene_type,
                    scene_role=plan.scene_role,
                    should_speak=plan.should_speak,
                    narration_goal=plan.narration_goal,
                    visual_facts=plan.visual_facts,
                    continuity_hint=plan.continuity_hint,
                )
            )

        manifest = VideoScriptManifest(segments=segments)
        total_segments = len(manifest.segments)

        for index, segment in enumerate(manifest.segments):
            for _ in range(2):
                validation = validate_segment(
                    text=segment.voiceover_script,
                    duration_sec=segment.duration_sec,
                    target_chars=segment.target_char_count,
                    target_words=segment.estimated_word_count,
                    scene_index=index,
                    total_scenes=total_segments,
                    previous_text=_nearest_previous_text(manifest.segments, index),
                    metadata_text=metadata,
                )
                segment.quality_warnings = validation.issues
                if not validation.needs_rewrite:
                    break
                segment.voiceover_script = self._rewrite_segment(
                    segment=segment,
                    scene_index=index,
                    total_scenes=total_segments,
                    metadata_text=metadata,
                    previous_text=_nearest_previous_text(manifest.segments, index),
                    next_text=_nearest_next_text(manifest.segments, index),
                    issues=validation.issues,
                )

        return manifest
