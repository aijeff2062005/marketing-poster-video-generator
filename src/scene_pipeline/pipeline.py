import json
import logging
import hashlib
import shutil
import subprocess
from pathlib import Path

from dotenv import load_dotenv

from common.logging_utils import log_event
from scene_pipeline.models import VideoScriptManifest
from scene_pipeline.scene_processor import SceneProcessor
from scene_pipeline.script_generator import ScriptGenerator
from scene_pipeline.srt_writer import write_script_segments_srt
from scene_pipeline.vlm_describer import VLMDescriber
from scene_pipeline.voice_generator import VoiceGenerator

# Ensure Unicode characters print correctly on Windows
import sys
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

load_dotenv()

logger = logging.getLogger("edu_media.scene_pipeline")


def _mux_voiceover(video_path: Path, audio_path: Path, output_path: Path) -> None:
    cmd = [
        "ffmpeg",
        "-y",
        "-i", str(video_path),
        "-i", str(audio_path),
        "-map", "0:v:0",
        "-map", "1:a:0",
        "-c:v", "copy",
        "-c:a", "aac",
        "-shortest",
        str(output_path),
    ]
    subprocess.run(cmd, capture_output=True, check=True)


def _prepare_pipeline_paths(video_path: Path, output_dir: str | Path | None) -> dict:
    resolved_output_dir = Path(output_dir).resolve() if output_dir else Path.cwd() / "outputs"
    resolved_output_dir.mkdir(parents=True, exist_ok=True)

    video_name = video_path.stem
    digest = hashlib.sha256()
    with video_path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    cache_key = digest.hexdigest()
    cache_dir = resolved_output_dir / ".cache" / cache_key
    cache_dir.mkdir(parents=True, exist_ok=True)

    return {
        "output_dir": resolved_output_dir,
        "video_name": video_name,
        "cache_dir": cache_dir,
        "scenes_cache_path": cache_dir / "scenes.json",
        "vlm_cache_path": cache_dir / "vlm.json",
        "prompt_debug_path": resolved_output_dir / ".debug" / "scene_llm_prompt.txt",
        "keyframes_dir": resolved_output_dir / "keyframes",
        "final_audio_path": resolved_output_dir / "voiceover.mp3",
        "final_srt_path": resolved_output_dir / "subtitles.srt",
        "final_video_path": resolved_output_dir / "voiceover_video.mp4",
        "script_manifest_path": resolved_output_dir / "script_manifest.json",
    }


def _analyze_video_to_manifest(
    video_path: Path,
    campus_brief: str,
    output_dir: str | Path | None = None,
) -> tuple[VideoScriptManifest, dict]:
    paths = _prepare_pipeline_paths(video_path, output_dir)

    scenes_cache_path = paths["scenes_cache_path"]
    vlm_cache_path = paths["vlm_cache_path"]
    keyframes_dir = paths["keyframes_dir"]
    video_name = paths["video_name"]

    log_event(logger, logging.INFO, "scene_pipeline_started", video=video_name, output_dir=paths["output_dir"])

    scenes = []
    is_scenes_cached = False

    if scenes_cache_path.exists():
        try:
            with open(scenes_cache_path, "r", encoding="utf-8") as f:
                saved_scenes = json.load(f)

            all_exist = True
            for start, end, p05, p50, p90 in saved_scenes:
                if not (Path(p05).exists() and Path(p50).exists() and Path(p90).exists()):
                    all_exist = False
                    break

            if all_exist:
                for start, end, p05, p50, p90 in saved_scenes:
                    scenes.append((start, end, Path(p05), Path(p50), Path(p90)))
                is_scenes_cached = True
                log_event(logger, logging.INFO, "scene_cache_hit", video=video_name, scenes=len(scenes))
        except Exception as exc:
            log_event(logger, logging.WARNING, "scene_cache_load_failed", video=video_name, error=exc)

    if not is_scenes_cached:
        if keyframes_dir.exists():
            shutil.rmtree(keyframes_dir)
        keyframes_dir.mkdir(parents=True, exist_ok=True)

        processor = SceneProcessor(min_scene_duration_sec=2.0)
        scenes = processor.detect_and_extract(video_path, keyframes_dir)

        if not scenes:
            raise RuntimeError("No scenes could be extracted from the video.")

        scenes_to_save = [[start, end, str(p05), str(p50), str(p90)] for start, end, p05, p50, p90 in scenes]
        scenes_cache_path.parent.mkdir(parents=True, exist_ok=True)
        with open(scenes_cache_path, "w", encoding="utf-8") as f:
            json.dump(scenes_to_save, f, ensure_ascii=False, indent=2)
        log_event(logger, logging.INFO, "scene_cache_saved", video=video_name, scenes=len(scenes))

    vlm_cache = {}
    if vlm_cache_path.exists():
        try:
            with open(vlm_cache_path, "r", encoding="utf-8") as f:
                vlm_cache = json.load(f)
            log_event(logger, logging.INFO, "vlm_cache_hit", video=video_name, items=len(vlm_cache))
        except Exception as exc:
            log_event(logger, logging.WARNING, "vlm_cache_load_failed", video=video_name, error=exc)

    describer = VLMDescriber()
    scene_timeline = []
    vlm_cache_updated = False

    log_event(logger, logging.INFO, "vlm_analysis_started", video=video_name, scenes=len(scenes))
    for start_sec, end_sec, kf_5_path, kf_50_path, kf_90_path in scenes:
        cache_key = f"{start_sec:.2f}_{end_sec:.2f}"
        if cache_key in vlm_cache:
            description = vlm_cache[cache_key]
            log_event(
                logger,
                logging.INFO,
                "vlm_scene_cache_hit",
                video=video_name,
                start_s=round(start_sec, 1),
                end_s=round(end_sec, 1),
            )
        else:
            description = describer.describe_scene(kf_5_path, kf_50_path, kf_90_path)
            log_event(
                logger,
                logging.INFO,
                "vlm_scene_analyzed",
                video=video_name,
                start_s=round(start_sec, 1),
                end_s=round(end_sec, 1),
            )
            vlm_cache[cache_key] = description
            vlm_cache_updated = True

        scene_timeline.append((start_sec, end_sec, description))

    if vlm_cache_updated:
        vlm_cache_path.parent.mkdir(parents=True, exist_ok=True)
        with open(vlm_cache_path, "w", encoding="utf-8") as f:
            json.dump(vlm_cache, f, ensure_ascii=False, indent=2)
        log_event(logger, logging.INFO, "vlm_cache_saved", video=video_name, items=len(vlm_cache))

    generator = ScriptGenerator(debug_log_path=paths["prompt_debug_path"])
    script_manifest = generator.generate_script(scene_timeline, campus_brief)
    spoken_segments = sum(1 for segment in script_manifest.segments if segment.voiceover_script.strip())
    log_event(
        logger,
        logging.INFO,
        "script_generated",
        video=video_name,
        segments=len(script_manifest.segments),
        spoken_segments=spoken_segments,
    )

    return script_manifest, paths


def run_draft_pipeline(
    video_path: str | Path,
    campus_brief: str = "Video tham quan khuôn viên, lớp học, phòng thí nghiệm và ký túc xá.",
    output_dir: str | Path | None = None,
) -> dict:
    video_path = Path(video_path).resolve()
    script_manifest, paths = _analyze_video_to_manifest(video_path, campus_brief, output_dir)

    manifest_payload = script_manifest.model_dump(mode="json")
    paths["script_manifest_path"].parent.mkdir(parents=True, exist_ok=True)
    with open(paths["script_manifest_path"], "w", encoding="utf-8") as f:
        json.dump(manifest_payload, f, ensure_ascii=False, indent=2)

    write_script_segments_srt(script_manifest.segments, paths["final_srt_path"])

    log_event(
        logger,
        logging.INFO,
        "draft_pipeline_completed",
        video=video_path.stem,
        script_manifest=paths["script_manifest_path"],
        subtitle=paths["final_srt_path"],
    )

    return {
        "script_manifest_path": paths["script_manifest_path"],
        "subtitle_path": paths["final_srt_path"],
        "output_dir": paths["output_dir"],
        "segments": script_manifest.segments,
    }


def run_voice_render_pipeline(
    video_path: str | Path,
    script_manifest_path: str | Path,
    output_dir: str | Path | None = None,
    changed_cue_ids: set[int] | None = None,
    existing_chunk_bundle_path: str | Path | None = None,
) -> dict:
    video_path = Path(video_path).resolve()
    paths = _prepare_pipeline_paths(video_path, output_dir)

    with Path(script_manifest_path).resolve().open(encoding="utf-8") as f:
        manifest = VideoScriptManifest.model_validate(json.load(f))

    voice_generator = VoiceGenerator(output_dir=paths["output_dir"])
    voice_generator.generate_voice_and_srt(
        segments=manifest.segments,
        final_audio_path=paths["final_audio_path"],
        final_srt_path=paths["final_srt_path"],
        chunk_bundle_path=paths["output_dir"] / "voice_chunks.zip",
        existing_chunk_bundle_path=Path(existing_chunk_bundle_path).resolve() if existing_chunk_bundle_path else None,
        changed_cue_ids=changed_cue_ids,
    )
    _mux_voiceover(video_path, paths["final_audio_path"], paths["final_video_path"])

    log_event(
        logger,
        logging.INFO,
        "voice_render_completed",
        video=video_path.stem,
        audio=paths["final_audio_path"],
        subtitle=paths["final_srt_path"],
        voice_video=paths["final_video_path"],
    )

    return {
        "voiceover_path": paths["final_audio_path"],
        "voice_chunks_path": paths["output_dir"] / "voice_chunks.zip",
        "subtitle_path": paths["final_srt_path"],
        "video_path": paths["final_video_path"],
        "script_manifest_path": paths["script_manifest_path"],
        "output_dir": paths["output_dir"],
        "segments": manifest.segments,
    }


def run_pipeline(
    video_path: str | Path,
    campus_brief: str = "Video tham quan khuôn viên, lớp học, phòng thí nghiệm và ký túc xá.",
    output_dir: str | Path | None = None,
) -> dict:
    video_path = Path(video_path).resolve()
    try:
        draft_result = run_draft_pipeline(video_path, campus_brief, output_dir)
        render_result = run_voice_render_pipeline(
            video_path,
            draft_result["script_manifest_path"],
            draft_result["output_dir"],
        )
        return {
            "voiceover_path": render_result["voiceover_path"],
            "subtitle_path": render_result["subtitle_path"],
            "video_path": render_result["video_path"],
            "output_dir": render_result["output_dir"],
            "segments": render_result["segments"],
            "script_manifest_path": draft_result["script_manifest_path"],
        }

    except Exception as exc:
        log_event(logger, logging.ERROR, "scene_pipeline_failed", video=video_path.stem, error=exc)
        raise


def main():
    if len(sys.argv) < 2:
        log_event(logger, logging.ERROR, "scene_pipeline_usage_error", detail="python pipeline.py <path_to_video> [raw_metadata_text]")
        sys.exit(1)

    video_path = Path(sys.argv[1]).resolve()
    campus_brief = sys.argv[2] if len(sys.argv) >= 3 else "Video tham quan khuôn viên, lớp học, phòng thí nghiệm và ký túc xá."

    try:
        run_pipeline(video_path, campus_brief)
    except Exception:
        sys.exit(1)


if __name__ == "__main__":
    main()
