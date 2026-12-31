from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import logging
import math
import os
import shutil
import struct
import subprocess
import time
import wave
from pathlib import Path
from typing import Any

from common.logging_utils import log_event
from common.paths import runtime_dir
from director_engine.agent import DirectorAgent
from director_engine.models import SUPPORTED_THEMES, StoryboardScene, VideoStoryboard
from overlay_engine.core.renderer import TemplateRenderer
from poster_engine.ai_client import PosterImageClient, ReferenceImage, normalize_png
from scene_pipeline.motion_compiler import _probe_duration, render_image_ken_burns, stitch_scene_clips

logger = logging.getLogger("edu_media.prompt_to_video")


CACHE_SCHEMA_VERSION = "v2"


def _scene_cache_path(key_payload: dict[str, Any]) -> Path:
    cache_dir = runtime_dir() / ".cache" / "scenes"
    cache_dir.mkdir(parents=True, exist_ok=True)
    enriched = {
        "schema": CACHE_SCHEMA_VERSION,
        "hyperframes_bin": os.getenv("HYPERFRAMES_BIN") or "default",
        **key_payload,
    }
    digest = hashlib.sha256(
        json.dumps(enriched, sort_keys=True, ensure_ascii=False).encode("utf-8")
    ).hexdigest()
    return cache_dir / f"{digest}.mp4"


def _tts_cache_path(text: str, *, atempo: float = 1.15, pad_dur: float = 0.35) -> Path:
    cache_dir = runtime_dir() / ".cache" / "tts"
    cache_dir.mkdir(parents=True, exist_ok=True)
    ref_path_str = os.getenv("TTS_REFERENCE_AUDIO_PATH") or ""
    ref_sig = ref_path_str
    if ref_path_str and Path(ref_path_str).is_file():
        st = Path(ref_path_str).stat()
        ref_sig = f"{Path(ref_path_str).name}:{st.st_size}:{int(st.st_mtime)}"
    key_payload = {
        "schema": CACHE_SCHEMA_VERSION,
        "audio_fx": "v8_strip_omnivoice_leading_pop",
        "text": text.strip(),
        "tts_base_url": (os.getenv("TTS_BASE_URL") or "").rstrip("/"),
        "ref_audio": ref_sig,
        "ref_text": (os.getenv("TTS_REFERENCE_TEXT") or "").strip(),
        "atempo": atempo,
        "pad_dur": pad_dur,
    }
    digest = hashlib.sha256(
        json.dumps(key_payload, sort_keys=True, ensure_ascii=False).encode("utf-8")
    ).hexdigest()
    return cache_dir / f"{digest}.wav"


def _allocate_continuous_durations(scenes: list[StoryboardScene], total_audio_sec: float) -> list[float]:
    """Split a single continuous audio duration across scenes by spoken syllable + punctuation weights."""
    weights: list[float] = []
    for sc in scenes:
        text = sc.narration.strip()
        words = max(1, len(text.split()))
        pauses = text.count(".") * 1.4 + text.count("?") * 1.4 + text.count("!") * 1.4 + text.count(",") * 0.6
        weights.append(words + pauses)
    total_w = sum(weights) or 1.0
    return [max(1.5, round(total_audio_sec * (w / total_w), 2)) for w in weights]


def _scene_pause_sec(idx: int, total_scenes: int) -> float:
    """Return natural marketing pause duration after a scene."""
    if idx == 0:
        return float(os.getenv("TTS_HOOK_PAUSE_SEC") or "0.28")
    if idx >= total_scenes - 1:
        return float(os.getenv("TTS_OUTRO_PAUSE_SEC") or "0.20")
    return float(os.getenv("TTS_SCENE_PAUSE_SEC") or "0.22")


def _detect_leading_artifact_cut_sec(wav_path: Path, *, win_ms: int = 20, max_scan_sec: float = 1.8) -> float:
    """Detect OmniVoice's short leading pop/filler ('à/ực') followed by silence before real speech."""
    try:
        with wave.open(str(wav_path), "rb") as w:
            sr = w.getframerate()
            ch = w.getnchannels()
            sw = w.getsampwidth()
            n_frames = min(w.getnframes(), int(sr * max_scan_sec))
            if sr <= 0 or n_frames <= 0 or sw != 2:
                return 0.0
            raw = w.readframes(n_frames)
    except Exception:
        return 0.0

    total_samples = len(raw) // 2
    if total_samples < ch:
        return 0.0
    samples = struct.unpack(f"<{total_samples}h", raw)[::ch]
    step = max(1, int(sr * win_ms / 1000))
    win_sec = step / float(sr)

    dbs: list[float] = []
    for i in range(0, len(samples), step):
        seg = samples[i : i + step]
        if not seg:
            break
        sq = sum(s * s for s in seg)
        if sq <= 0:
            dbs.append(-99.0)
        else:
            rms = math.sqrt(sq / len(seg))
            dbs.append(20.0 * math.log10(rms / 32768.0))

    n_win = len(dbs)
    # 1. First active burst (artifact pop/filler) starts within 0..0.35s above -38 dB
    burst_start = None
    max_burst_start_idx = int(0.35 / win_sec)
    for i in range(min(n_win, max_burst_start_idx + 1)):
        if dbs[i] >= -38.0:
            burst_start = i
            break
    if burst_start is None:
        return 0.0

    # 2. Burst must end before 0.60s and last <= 0.50s (drop below -42 dB)
    burst_end = None
    for i in range(burst_start + 1, n_win):
        if dbs[i] < -42.0:
            burst_end = i
            break
    if burst_end is None:
        return 0.0
    if (burst_end - burst_start) * win_sec > 0.50 or burst_end * win_sec > 0.60:
        return 0.0

    # 3. Followed by continuous silence >= 0.10s below -42 dB, then real speech >= -35 dB
    speech_start = None
    for i in range(burst_end, n_win):
        if dbs[i] >= -35.0:
            speech_start = i
            break
    if speech_start is None:
        return 0.0
    silence_dur = (speech_start - burst_end) * win_sec
    if silence_dur < 0.10:
        return 0.0

    # Cut right before real speech starts, keeping a 0.02s safety buffer (and well past the pop).
    cut_sec = max((burst_end * win_sec) + 0.04, (speech_start * win_sec) - 0.02)
    return round(cut_sec, 3)


def _synthesize_scene_audio(
    text: str,
    out_wav: Path,
    estimated_sec: float,
    work_dir: Path,
    *,
    atempo: float | None = None,
    pad_dur: float | None = None,
) -> float:
    """Synthesize TTS (cached by SHA-256 of narration + voice settings) and return exact duration."""
    from scene_pipeline.tts_normalizer import normalize_tts_text

    spoken_text = normalize_tts_text(text)
    eff_atempo = atempo if atempo is not None else float(os.getenv("TTS_ATEMPO") or "1.0")
    eff_pad = pad_dur if pad_dur is not None else float(os.getenv("TTS_PAD_DUR") or "0.0")
    cached_wav = _tts_cache_path(spoken_text, atempo=eff_atempo, pad_dur=eff_pad)
    if cached_wav.is_file() and cached_wav.stat().st_size > 0:
        shutil.copy2(cached_wav, out_wav)
        return _probe_duration(out_wav)

    raw_audio = work_dir / f"{out_wav.stem}_raw.wav"
    synthesized = False
    try:
        from scene_pipeline.voice_generator import VoiceGenerator

        vg = VoiceGenerator(work_dir)
        vg._synthesize_via_http(spoken_text, raw_audio, estimated_sec)
        synthesized = raw_audio.exists() and raw_audio.stat().st_size > 0
    except Exception as exc:
        log_event(logger, logging.WARNING, "project_tts_fallback_gtts", error=exc)

    if not synthesized:
        from gtts import gTTS

        raw_audio = work_dir / f"{out_wav.stem}_raw.mp3"
        gTTS(text=text, lang="vi").save(str(raw_audio))

    trim_start = _detect_leading_artifact_cut_sec(raw_audio) if synthesized else 0.0
    filters: list[str] = []
    if trim_start > 0.02:
        log_event(logger, logging.INFO, "tts_leading_artifact_trimmed", file=out_wav.name, trim_start_sec=trim_start)
        filters.extend([
            f"atrim=start={trim_start:.3f}",
            "asetpts=PTS-STARTPTS",
        ])
    filters.extend([
        "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-45dB",
        "highpass=f=80",
        "treble=g=2.0:f=4000",
        "acompressor=threshold=-18dB:ratio=3:attack=5:release=60:makeup=2dB",
        f"atempo={eff_atempo:.2f}",
        "afade=t=in:st=0:d=0.025",
        "areverse",
        "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-50dB",
        "afade=t=in:st=0:d=0.06",
        "areverse",
    ])
    if eff_pad > 0:
        filters.append(f"apad=pad_dur={eff_pad:.2f}")

    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(raw_audio),
            "-filter:a",
            ",".join(filters),
            "-ar",
            "44100",
            "-ac",
            "2",
            str(out_wav),
        ],
        check=True,
        capture_output=True,
    )
    shutil.copy2(out_wav, cached_wav)
    return _probe_duration(out_wav)


def _scene_template_variables(scene: StoryboardScene, storyboard: VideoStoryboard, index: int) -> dict[str, Any]:
    palette = SUPPORTED_THEMES.get(storyboard.theme, SUPPORTED_THEMES["dark-pink"])
    is_dark = scene.bg_variant == "dark"
    variables: dict[str, Any] = {
        "title": scene.title,
        "highlights": "|".join(scene.highlights),
        "bg_color": palette["dark_bg"] if is_dark else palette["light_bg"],
        "text_color": palette["dark_text"] if is_dark else palette["light_text"],
        "accent_color": palette["accent"],
        "scene_index": index,
        "total_scenes": len(storyboard.scenes),
    }
    if scene.step_number is not None:
        variables["step_number"] = str(scene.step_number)

    data = scene.data or {}
    for key in ("badge", "label", "quote", "footer", "source_label", "banner"):
        if key in data:
            variables[key] = str(data[key])
    for list_key in ("items", "pills", "nodes", "bars"):
        if list_key in data:
            raw_val = data[list_key]
            variables[list_key] = "|".join(str(x) for x in raw_val) if isinstance(raw_val, list) else str(raw_val)
    return variables


def _load_brand_references() -> list[ReferenceImage]:
    """Load optional brand reference images (logo/uniform) for AI scene image generation."""
    raw_env = (os.getenv("BRAND_REFERENCE_IMAGES") or "").strip()
    candidates: list[Path] = []
    if raw_env:
        for item in raw_env.split(","):
            p = Path(item.strip())
            if p.is_file():
                candidates.append(p)
    else:
        brand_dirs = (
            Path("/app/assets/brand"),
            Path(__file__).resolve().parents[2] / "assets" / "brand",
        )
        for fname in ("gdu_logo_blue_vertical.png", "gdu_uniform_navy_polo.jpg"):
            for bdir in brand_dirs:
                cand = bdir / fname
                if cand.is_file():
                    candidates.append(cand)
                    break
    refs: list[ReferenceImage] = []
    for p in candidates[:2]:
        ext = p.suffix.lower()
        ctype = "image/jpeg" if ext in {".jpg", ".jpeg"} else "image/png"
        refs.append(ReferenceImage(content_type=ctype, data=p.read_bytes()))
    return refs


def _render_single_scene(
    *,
    idx: int,
    scene: StoryboardScene,
    storyboard: VideoStoryboard,
    actual_sec: float,
    html_code: str | None,
    scenes_dir: Path,
    render_w: int,
    render_h: int,
    render_fps: int,
    transition_sec: float,
    template_renderer: TemplateRenderer,
    image_client: PosterImageClient | None,
) -> dict[str, Any]:
    duration_sec = round(actual_sec + (transition_sec if idx < len(storyboard.scenes) - 1 else 0.0), 2)
    clip_path = scenes_dir / f"scene_{scene.scene_id:02d}.mp4"

    if scene.kind == "image_motion":
        img_prompt = scene.image_prompt or f"{storyboard.style_bible}, {scene.title}"
        cache_file = _scene_cache_path(
            {
                "kind": "image_motion",
                "prompt": img_prompt,
                "motion": scene.motion_type,
                "dur": duration_sec,
                "w": render_w,
                "h": render_h,
                "fps": render_fps,
            }
        )
        if cache_file.is_file() and cache_file.stat().st_size > 0:
            shutil.copy2(cache_file, clip_path)
            return {
                "idx": idx,
                "clip": clip_path,
                "kind": "image",
                "actual_sec": actual_sec,
                "html_code": None,
                "cache_hit": True,
                "image_sec": 0.0,
                "kb_sec": 0.0,
                "html_sec": 0.0,
            }

        client = image_client or PosterImageClient()
        brand_refs = _load_brand_references()
        safe_img_prompt = (
            f"{img_prompt}. "
            "BRAND SAFETY: If any university logo, emblem, badge, or uniform appears, "
            "it MUST strictly match the provided reference logo; NEVER invent or draw any other school's logo or random text."
            if brand_refs
            else f"{img_prompt}. Plain modern smart-casual clothing with NO third-party logos, NO random school emblems, NO text."
        )
        t_img = time.perf_counter()
        raw_img = client.generate(
            prompt=safe_img_prompt,
            references=brand_refs,
            aspect_ratio=storyboard.aspect_ratio,
            image_size="1K",
        )
        img_path = scenes_dir / f"scene_{scene.scene_id:02d}.png"
        img_path.write_bytes(normalize_png(raw_img, render_w, render_h))
        img_elapsed = time.perf_counter() - t_img

        badge_text = str((scene.data or {}).get("badge") or "").strip() or None
        caption_text = str((scene.data or {}).get("caption") or scene.title or "").strip() or None
        t_kb = time.perf_counter()
        render_image_ken_burns(
            img_path,
            duration_sec=duration_sec,
            output_path=clip_path,
            motion_type=scene.motion_type,
            width=render_w,
            height=render_h,
            fps=render_fps,
            badge=badge_text,
            caption=caption_text,
        )
        kb_elapsed = time.perf_counter() - t_kb
        shutil.copy2(clip_path, cache_file)
        return {
            "idx": idx,
            "clip": clip_path,
            "kind": "image",
            "actual_sec": actual_sec,
            "html_code": None,
            "cache_hit": False,
            "image_sec": img_elapsed,
            "kb_sec": kb_elapsed,
            "html_sec": 0.0,
        }

    effective_html = html_code if html_code is not None else scene.html_code
    cache_payload: dict[str, Any] = {
        "kind": "html",
        "dur": duration_sec,
        "w": render_w,
        "h": render_h,
        "fps": render_fps,
    }
    if effective_html:
        cache_payload["html"] = effective_html
    else:
        cache_payload["layout"] = scene.layout_type
        cache_payload["vars"] = _scene_template_variables(scene, storyboard, idx)

    cache_file = _scene_cache_path(cache_payload)
    if cache_file.is_file() and cache_file.stat().st_size > 0:
        shutil.copy2(cache_file, clip_path)
        return {
            "idx": idx,
            "clip": clip_path,
            "kind": "html",
            "actual_sec": actual_sec,
            "html_code": effective_html,
            "cache_hit": True,
            "image_sec": 0.0,
            "kb_sec": 0.0,
            "html_sec": 0.0,
        }

    t_hr = time.perf_counter()
    if effective_html:
        template_renderer.render_html_scene(
            html_content=effective_html,
            output_path=clip_path,
            duration_sec=duration_sec,
            width=render_w,
            height=render_h,
            fps=render_fps,
            workspace_root=scenes_dir,
        )
    else:
        template_renderer.render_scene(
            template_id=f"motion-infographic/{scene.layout_type}",
            variables=_scene_template_variables(scene, storyboard, idx),
            output_path=clip_path,
            duration_sec=duration_sec,
            width=render_w,
            height=render_h,
            fps=render_fps,
            workspace_root=scenes_dir,
        )
    shutil.copy2(clip_path, cache_file)
    return {
        "idx": idx,
        "clip": clip_path,
        "kind": "html",
        "actual_sec": actual_sec,
        "html_code": effective_html,
        "cache_hit": False,
        "image_sec": 0.0,
        "kb_sec": 0.0,
        "html_sec": time.perf_counter() - t_hr,
    }


def render_from_storyboard(
    storyboard: VideoStoryboard,
    output_dir: str | Path,
    *,
    quality: str = "final",
    tts_mode: str = "per_scene",
    bgm_path: str | Path | None = None,
    renderer: TemplateRenderer | None = None,
    image_client: PosterImageClient | None = None,
) -> dict[str, Any]:
    """Render an already-approved/edited VideoStoryboard into a final MP4 with Audio-First TTS & SHA-256 scene cache.

    tts_mode="continuous": 1 single TTS call for the whole script (natural flow, zero gaps between scenes).
    tts_mode="per_scene": separate TTS call per scene (legacy mode, higher scene cache hit rate on 1-scene edits).
    """
    t_total = time.perf_counter()
    is_preview = (quality or "final").strip().lower() == "preview"
    is_landscape = storyboard.aspect_ratio == "16:9"
    if is_landscape:
        render_w, render_h, render_fps = (1280, 720, 24) if is_preview else (1920, 1080, 30)
    else:
        render_w, render_h, render_fps = (720, 1280, 24) if is_preview else (1080, 1920, 30)

    out_dir = Path(output_dir).resolve()
    scenes_dir = out_dir / "scenes"
    audio_dir = out_dir / "audio"
    scenes_dir.mkdir(parents=True, exist_ok=True)
    audio_dir.mkdir(parents=True, exist_ok=True)
    template_renderer = renderer or TemplateRenderer()
    transition_sec = 0.3

    t_tts = time.perf_counter()
    full_audio_path = audio_dir / "voiceover_full.wav"
    if tts_mode == "continuous":
        full_text = " ".join(sc.narration.strip() for sc in storyboard.scenes if sc.narration.strip())
        total_audio_sec = _synthesize_scene_audio(
            full_text,
            full_audio_path,
            storyboard.total_duration_sec,
            audio_dir,
            atempo=float(os.getenv("TTS_ATEMPO") or "1.06"),
            pad_dur=0.25,
        )
        allocated = _allocate_continuous_durations(storyboard.scenes, total_audio_sec)
        updated_scenes = [
            sc.model_copy(update={"actual_sec": allocated[idx]})
            for idx, sc in enumerate(storyboard.scenes)
        ]
    else:
        audio_paths: list[Path] = []
        updated_scenes = []
        for idx, scene in enumerate(storyboard.scenes):
            wav_path = audio_dir / f"scene_{scene.scene_id:02d}.wav"
            pause_sec = _scene_pause_sec(idx, len(storyboard.scenes))
            actual_sec = _synthesize_scene_audio(
                scene.narration, wav_path, scene.estimated_sec, audio_dir, pad_dur=pause_sec
            )
            audio_paths.append(wav_path)
            updated_scenes.append(scene.model_copy(update={"actual_sec": round(actual_sec, 2)}))
        concat_txt = audio_dir / "concat.txt"
        concat_txt.write_text("\n".join(f"file '{p.as_posix()}'" for p in audio_paths), encoding="utf-8")
        subprocess.run(
            ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_txt), "-c", "copy", str(full_audio_path)],
            check=True,
            capture_output=True,
        )
    tts_sec = round(time.perf_counter() - t_tts, 2)
    storyboard = storyboard.model_copy(update={"scenes": updated_scenes})
    storyboard_path = out_dir / "storyboard.json"
    storyboard_path.write_text(storyboard.model_dump_json(indent=2), encoding="utf-8")

    t_render_wall = time.perf_counter()
    configured_workers = max(1, int(os.getenv("PROMPT_VIDEO_RENDER_WORKERS") or "2"))
    max_workers = min(configured_workers, max(1, len(storyboard.scenes)))
    with ThreadPoolExecutor(max_workers=max_workers) as pool:
        futures = [
            pool.submit(
                _render_single_scene,
                idx=idx,
                scene=sc,
                storyboard=storyboard,
                actual_sec=float(sc.actual_sec or sc.estimated_sec),
                html_code=sc.html_code,
                scenes_dir=scenes_dir,
                render_w=render_w,
                render_h=render_h,
                render_fps=render_fps,
                transition_sec=transition_sec,
                template_renderer=template_renderer,
                image_client=image_client,
            )
            for idx, sc in enumerate(storyboard.scenes)
        ]
        scene_results = sorted((f.result() for f in futures), key=lambda r: r["idx"])
    render_wall_sec = round(time.perf_counter() - t_render_wall, 2)

    t_stitch = time.perf_counter()
    final_video_path = out_dir / "final_video.mp4"
    stitch_scene_clips(
        clip_paths=[r["clip"] for r in scene_results],
        audio_path=full_audio_path,
        output_path=final_video_path,
        bgm_path=bgm_path,
        width=render_w,
        height=render_h,
        fps=render_fps,
    )
    ffmpeg_stitch_sec = round(time.perf_counter() - t_stitch, 2)

    timings = {
        "quality": "preview" if is_preview else "final",
        "tts_mode": tts_mode,
        "resolution": f"{render_w}x{render_h}@{render_fps}fps",
        "tts_sec": tts_sec,
        "render_parallel_wall_sec": render_wall_sec,
        "cache_hits": sum(1 for r in scene_results if r.get("cache_hit")),
        "ffmpeg_stitch_sec": ffmpeg_stitch_sec,
        "total_wall_sec": round(time.perf_counter() - t_total, 2),
    }
    log_event(logger, logging.INFO, "prompt_to_video_completed", output=str(final_video_path), **timings)
    return {
        "storyboard_path": str(storyboard_path),
        "storyboard": json.loads(storyboard.model_dump_json()),
        "scene_clips": [str(r["clip"]) for r in scene_results],
        "video_path": str(final_video_path),
        "timings": timings,
    }


def run_prompt_to_video(
    prompt: str,
    output_dir: str | Path,
    *,
    theme: str = "auto",
    target_duration_sec: int = 35,
    allow_image_scenes: bool = True,
    creative_mode: str = "dynamic_html",
    quality: str = "final",
    tts_mode: str = "per_scene",
    aspect_ratio: str = "9:16",
    bgm_path: str | Path | None = None,
    director: DirectorAgent | None = None,
    renderer: TemplateRenderer | None = None,
    image_client: PosterImageClient | None = None,
    skip_mp4_render: bool = False,
) -> dict[str, Any]:
    """Generate a 9:16 or 16:9 marketing video with overlapped Pipelining (TTS + LLM HTML + Render) and SHA-256 scene cache."""
    t_total = time.perf_counter()
    director_agent = director or DirectorAgent()
    storyboard = director_agent.plan_storyboard(
        prompt,
        theme=theme,
        target_duration_sec=target_duration_sec,
        allow_image_scenes=allow_image_scenes,
        creative_mode="template",
        aspect_ratio=aspect_ratio,
    )
    llm_storyboard_sec = getattr(director_agent, "last_timings", {}).get("llm_storyboard_sec", 0.0)

    is_preview = (quality or "final").strip().lower() == "preview"
    is_landscape = storyboard.aspect_ratio == "16:9"
    if is_landscape:
        render_w, render_h, render_fps = (1280, 720, 24) if is_preview else (1920, 1080, 30)
    else:
        render_w, render_h, render_fps = (720, 1280, 24) if is_preview else (1080, 1920, 30)
    out_dir = Path(output_dir).resolve()
    scenes_dir = out_dir / "scenes"
    audio_dir = out_dir / "audio"
    scenes_dir.mkdir(parents=True, exist_ok=True)
    audio_dir.mkdir(parents=True, exist_ok=True)
    template_renderer = renderer or TemplateRenderer()
    transition_sec = 0.3

    t_pipe = time.perf_counter()
    configured_workers = max(1, int(os.getenv("PROMPT_VIDEO_RENDER_WORKERS") or "2"))
    render_pool = ThreadPoolExecutor(max_workers=min(configured_workers, max(1, len(storyboard.scenes))))
    prep_pool = ThreadPoolExecutor(max_workers=max(16, len(storyboard.scenes) * 3))
    scene_trace: dict[int, dict[str, Any]] = {
        idx: {"scene_id": sc.scene_id, "kind": sc.kind} for idx, sc in enumerate(storyboard.scenes)
    }

    def _rel() -> float:
        return round(time.perf_counter() - t_total, 2)

    full_audio_path = audio_dir / "voiceover_full.wav"

    def _tts_continuous() -> list[float]:
        t_s = _rel()
        full_text = " ".join(sc.narration.strip() for sc in storyboard.scenes if sc.narration.strip())
        total_sec = _synthesize_scene_audio(
            full_text,
            full_audio_path,
            storyboard.total_duration_sec,
            audio_dir,
            atempo=float(os.getenv("TTS_ATEMPO") or "1.0"),
            pad_dur=0.0,
        )
        t_e = _rel()
        durs = _allocate_continuous_durations(storyboard.scenes, total_sec)
        for i in range(len(storyboard.scenes)):
            scene_trace[i]["tts_start"] = t_s
            scene_trace[i]["tts_end"] = t_e
        return durs

    def _tts_one(idx: int, scene: StoryboardScene) -> tuple[int, Path, float]:
        scene_trace[idx]["tts_start"] = _rel()
        wav = audio_dir / f"scene_{scene.scene_id:02d}.wav"
        pause_sec = _scene_pause_sec(idx, len(storyboard.scenes))
        dur = _synthesize_scene_audio(scene.narration, wav, scene.estimated_sec, audio_dir, pad_dur=pause_sec)
        scene_trace[idx]["tts_end"] = _rel()
        return scene.scene_id, wav, round(dur, 2)

    def _html_one(idx: int, scene: StoryboardScene) -> str:
        scene_trace[idx]["html_start"] = _rel()
        code = director_agent.generate_scene_html(scene, storyboard, idx)
        scene_trace[idx]["html_end"] = _rel()
        return code

    def _render_traced(idx: int, sc: StoryboardScene, actual_sec: float, html_code: str | None) -> dict[str, Any]:
        scene_trace[idx]["render_start"] = _rel()
        res = _render_single_scene(
            idx=idx,
            scene=sc,
            storyboard=storyboard,
            actual_sec=actual_sec,
            html_code=html_code,
            scenes_dir=scenes_dir,
            render_w=render_w,
            render_h=render_h,
            render_fps=render_fps,
            transition_sec=transition_sec,
            template_renderer=template_renderer,
            image_client=image_client,
        )
        scene_trace[idx]["render_end"] = _rel()
        return res

    audio_paths: list[Path] = []
    try:
        continuous_fut = prep_pool.submit(_tts_continuous) if tts_mode == "continuous" else None
        tts_futs = {} if tts_mode == "continuous" else {idx: prep_pool.submit(_tts_one, idx, sc) for idx, sc in enumerate(storyboard.scenes)}
        html_futs = {}
        if creative_mode == "dynamic_html":
            for idx, sc in enumerate(storyboard.scenes):
                if sc.kind == "infographic":
                    html_futs[idx] = prep_pool.submit(_html_one, idx, sc)

        def _prepare_image_only(idx: int, sc: StoryboardScene) -> None:
            img_prompt = sc.image_prompt or f"{storyboard.style_bible}, {sc.title}"
            client = image_client or PosterImageClient()
            brand_refs = _load_brand_references()
            safe_img_prompt = (
                f"{img_prompt}. "
                "BRAND SAFETY: If any university logo, emblem, badge, or uniform appears, "
                "it MUST strictly match the provided reference logo; NEVER invent or draw any other school's logo or random text."
                if brand_refs
                else f"{img_prompt}. Plain modern smart-casual clothing with NO third-party logos, NO random school emblems, NO text."
            )
            raw_img = client.generate(
                prompt=safe_img_prompt,
                references=brand_refs,
                aspect_ratio=storyboard.aspect_ratio,
                image_size="1K",
            )
            img_path = scenes_dir / f"scene_{sc.scene_id:02d}.png"
            img_path.write_bytes(normalize_png(raw_img, render_w, render_h))

        def _dispatch_scene(idx: int, sc: StoryboardScene):
            if continuous_fut is not None:
                actual_sec = continuous_fut.result()[idx]
            else:
                _sid, _wav, actual_sec = tts_futs[idx].result()
            html_code = html_futs[idx].result() if idx in html_futs else None
            if skip_mp4_render:
                if sc.kind == "image_motion":
                    _prepare_image_only(idx, sc)
                return {
                    "idx": idx,
                    "clip": None,
                    "kind": "image" if sc.kind == "image_motion" else "html",
                    "actual_sec": actual_sec,
                    "html_code": html_code,
                    "cache_hit": False,
                }
            scene_trace[idx]["render_queued"] = _rel()
            return render_pool.submit(_render_traced, idx, sc, actual_sec, html_code)

        dispatch_futs = [prep_pool.submit(_dispatch_scene, idx, sc) for idx, sc in enumerate(storyboard.scenes)]
        if skip_mp4_render:
            scene_results = sorted((df.result() for df in dispatch_futs), key=lambda r: r["idx"])
        else:
            render_futs = [df.result() for df in dispatch_futs]
            scene_results = sorted((rf.result() for rf in render_futs), key=lambda r: r["idx"])
        if tts_mode != "continuous":
            audio_paths = [tts_futs[idx].result()[1] for idx in range(len(storyboard.scenes))]
    finally:
        prep_pool.shutdown(wait=True)
        render_pool.shutdown(wait=True)

    pipelined_wall_sec = round(time.perf_counter() - t_pipe, 2)
    updated_scenes = [
        sc.model_copy(update={"actual_sec": scene_results[idx]["actual_sec"], "html_code": scene_results[idx]["html_code"]})
        for idx, sc in enumerate(storyboard.scenes)
    ]
    storyboard = storyboard.model_copy(update={"creative_mode": creative_mode, "scenes": updated_scenes})
    storyboard_path = out_dir / "storyboard.json"
    storyboard_path.write_text(storyboard.model_dump_json(indent=2), encoding="utf-8")

    if skip_mp4_render:
        timings = {
            "quality": "html_player",
            "tts_mode": tts_mode,
            "resolution": f"{render_w}x{render_h}@60fps-live",
            "llm_storyboard_sec": llm_storyboard_sec,
            "pipelined_tts_html_wall_sec": pipelined_wall_sec,
            "ffmpeg_stitch_sec": 0.0,
            "cache_hits": 0,
            "scenes": len(scene_results),
            "total_wall_sec": round(time.perf_counter() - t_total, 2),
            "scene_timeline": [scene_trace[i] for i in range(len(storyboard.scenes))],
        }
        log_event(logger, logging.INFO, "lecture_html_player_completed", output=str(storyboard_path), **timings)
        return {
            "storyboard_path": str(storyboard_path),
            "storyboard": json.loads(storyboard.model_dump_json()),
            "scene_clips": [],
            "video_path": None,
            "output_format": "html_player",
            "timings": timings,
        }

    t_stitch = time.perf_counter()
    if tts_mode != "continuous":
        concat_txt = audio_dir / "concat.txt"
        concat_txt.write_text("\n".join(f"file '{p.as_posix()}'" for p in audio_paths), encoding="utf-8")
        subprocess.run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_txt), "-c", "copy", str(full_audio_path)], check=True, capture_output=True)

    final_video_path = out_dir / "final_video.mp4"
    stitch_scene_clips(
        clip_paths=[r["clip"] for r in scene_results],
        audio_path=full_audio_path,
        output_path=final_video_path,
        bgm_path=bgm_path,
        width=render_w,
        height=render_h,
        fps=render_fps,
    )
    ffmpeg_stitch_sec = round(time.perf_counter() - t_stitch, 2)

    timings = {
        "quality": "preview" if is_preview else "final",
        "tts_mode": tts_mode,
        "resolution": f"{render_w}x{render_h}@{render_fps}fps",
        "llm_storyboard_sec": llm_storyboard_sec,
        "pipelined_tts_html_render_wall_sec": pipelined_wall_sec,
        "ffmpeg_stitch_sec": ffmpeg_stitch_sec,
        "cache_hits": sum(1 for r in scene_results if r.get("cache_hit")),
        "scenes": len(scene_results),
        "total_wall_sec": round(time.perf_counter() - t_total, 2),
        "scene_timeline": [scene_trace[i] for i in range(len(storyboard.scenes))],
    }
    log_event(logger, logging.INFO, "prompt_to_video_completed", output=str(final_video_path), **timings)
    return {
        "storyboard_path": str(storyboard_path),
        "storyboard": json.loads(storyboard.model_dump_json()),
        "scene_clips": [str(r["clip"]) for r in scene_results],
        "video_path": str(final_video_path),
        "timings": timings,
    }


def synthesize_storyboard_audio(
    storyboard: VideoStoryboard,
    output_dir: str | Path,
    *,
    voice: str | None = None,
    enable_bgm: bool = False,
) -> dict[str, Any]:
    """Synthesize per-scene preview audio (using TTS SHA-256 cache) for quick review/re-generation."""
    t0 = time.perf_counter()
    out_dir = Path(output_dir).resolve()
    audio_dir = out_dir / "audio"
    audio_dir.mkdir(parents=True, exist_ok=True)

    prev_ref = os.environ.get("TTS_REFERENCE_AUDIO_PATH")
    if voice:
        for base in (Path("/app/secrets"), Path("/secrets"), Path("/app/secrets/voice_bank_clean"), Path("/secrets/voice_bank_clean")):
            cand = base / voice
            if cand.is_file():
                os.environ["TTS_REFERENCE_AUDIO_PATH"] = str(cand)
                break

    audio_paths: list[Path] = []
    updated_scenes: list[StoryboardScene] = []
    cache_hits = 0
    preview_wav = audio_dir / "voiceover_preview.wav"
    try:
        eff_atempo = float(os.getenv("TTS_ATEMPO") or "1.06")
        total_scenes = len(storyboard.scenes)

        def _synth_one(idx: int, scene: StoryboardScene) -> tuple[int, Path, float, bool]:
            wav_path = audio_dir / f"scene_{scene.scene_id:02d}.wav"
            pause_sec = _scene_pause_sec(idx, total_scenes)
            cached = _tts_cache_path(scene.narration, atempo=eff_atempo, pad_dur=pause_sec)
            hit = cached.is_file() and cached.stat().st_size > 0
            actual_sec = _synthesize_scene_audio(
                scene.narration, wav_path, scene.estimated_sec, audio_dir, atempo=eff_atempo, pad_dur=pause_sec
            )
            return idx, wav_path, round(actual_sec, 2), hit

        max_workers = max(1, min(int(os.getenv("TTS_MAX_CONCURRENCY") or "6"), total_scenes))
        with ThreadPoolExecutor(max_workers=max_workers) as pool:
            results = sorted(
                (f.result() for f in [pool.submit(_synth_one, i, sc) for i, sc in enumerate(storyboard.scenes)]),
                key=lambda r: r[0],
            )
        for idx, wav_path, actual_sec, hit in results:
            if hit:
                cache_hits += 1
            audio_paths.append(wav_path)
            updated_scenes.append(storyboard.scenes[idx].model_copy(update={"actual_sec": actual_sec}))
    finally:
        if voice:
            if prev_ref is None:
                os.environ.pop("TTS_REFERENCE_AUDIO_PATH", None)
            else:
                os.environ["TTS_REFERENCE_AUDIO_PATH"] = prev_ref

    concat_txt = audio_dir / "concat.txt"
    concat_txt.write_text("\n".join(f"file '{p.as_posix()}'" for p in audio_paths), encoding="utf-8")
    subprocess.run(
        ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_txt), "-c", "copy", str(preview_wav)],
        check=True,
        capture_output=True,
    )

    updated_sb = storyboard.model_copy(update={"scenes": updated_scenes})
    total_dur = round(sum(float(sc.actual_sec or sc.estimated_sec) for sc in updated_scenes), 2)
    return {
        "audio_path": str(preview_wav),
        "storyboard": updated_sb.model_dump(),
        "total_duration_sec": total_dur,
        "tts_sec": round(time.perf_counter() - t0, 2),
        "cache_hits": cache_hits,
    }
