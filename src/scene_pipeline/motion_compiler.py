from __future__ import annotations

import logging
import subprocess
from pathlib import Path

from common.logging_utils import log_event

logger = logging.getLogger("edu_media.motion_compiler")

DEFAULT_WIDTH = 1080
DEFAULT_HEIGHT = 1920
DEFAULT_FPS = 30


def _zoompan_filter(motion_type: str, frames: int, width: int, height: int, fps: int) -> str:
    safe_frames = max(frames, 1)
    if motion_type == "zoom_out":
        zoom_expr = f"max(1.0,1.18-0.18*on/{safe_frames})"
        x_expr = "iw/2-(iw/zoom/2)"
        y_expr = "ih/2-(ih/zoom/2)"
    elif motion_type == "pan_left":
        zoom_expr = "1.15"
        x_expr = f"(iw-iw/zoom)*(1-on/{safe_frames})"
        y_expr = "ih/2-(ih/zoom/2)"
    elif motion_type == "pan_right":
        zoom_expr = "1.15"
        x_expr = f"(iw-iw/zoom)*(on/{safe_frames})"
        y_expr = "ih/2-(ih/zoom/2)"
    else:
        # Default: zoom_in
        zoom_expr = f"min(1.18,1.0+0.18*on/{safe_frames})"
        x_expr = "iw/2-(iw/zoom/2)"
        y_expr = "ih/2-(ih/zoom/2)"

    return (
        f"scale={width * 2}:{height * 2}:force_original_aspect_ratio=increase,"
        f"crop={width * 2}:{height * 2},"
        f"zoompan=z='{zoom_expr}':x='{x_expr}':y='{y_expr}':d={safe_frames}:s={width}x{height}:fps={fps},"
        f"format=yuv420p"
    )


def _escape_drawtext(text: str) -> str:
    return (
        text.replace("\\", "\\\\")
        .replace(":", "\\:")
        .replace("'", "\\'")
        .replace("%", "\\%")
        .replace("\n", " ")
        .strip()
    )


def _escape_subtitles_path(path: Path) -> str:
    # FFmpeg subtitles filter requires escaping backslashes and colons (e.g. C\:/path/to/file.srt)
    return path.resolve().as_posix().replace(":", "\\:").replace("'", "\\'")


def render_image_ken_burns(
    image_path: str | Path,
    duration_sec: float,
    output_path: str | Path,
    *,
    motion_type: str = "zoom_in",
    width: int = DEFAULT_WIDTH,
    height: int = DEFAULT_HEIGHT,
    fps: int = DEFAULT_FPS,
    badge: str | None = None,
    caption: str | None = None,
) -> Path:
    """Render a static image into a smooth Ken Burns motion MP4 clip with optional badge/caption overlays."""
    src = Path(image_path).resolve()
    dst = Path(output_path).resolve()
    dst.parent.mkdir(parents=True, exist_ok=True)

    clamped_duration = max(float(duration_sec), 0.5)
    frames = max(int(round(clamped_duration * fps)), 1)
    vf = _zoompan_filter(motion_type, frames, width, height, fps)

    overlay_filters: list[str] = []
    if badge and badge.strip():
        safe_badge = _escape_drawtext(badge.upper())
        font_size = max(24, int(round(width * 0.032)))
        overlay_filters.append(
            f"drawtext=text='{safe_badge}':fontcolor=white:fontsize={font_size}:"
            f"box=1:boxcolor=black@0.65:boxborderw=18:x=64:y=110"
        )
    if caption and caption.strip():
        safe_caption = _escape_drawtext(caption)
        font_size = max(28, int(round(width * 0.038)))
        overlay_filters.append(
            f"drawtext=text='{safe_caption}':fontcolor=white:fontsize={font_size}:"
            f"box=1:boxcolor=black@0.65:boxborderw=22:x=(w-text_w)/2:y=h-220"
        )
    if overlay_filters:
        vf = vf.replace(",format=yuv420p", "," + ",".join(overlay_filters) + ",format=yuv420p")

    cmd = [
        "ffmpeg",
        "-y",
        "-loop",
        "1",
        "-i",
        str(src),
        "-vf",
        vf,
        "-t",
        f"{clamped_duration:.3f}",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "20",
        "-pix_fmt",
        "yuv420p",
        "-an",
        str(dst),
    ]
    log_event(
        logger,
        logging.INFO,
        "ken_burns_render_started",
        image=src.name,
        duration_sec=round(clamped_duration, 2),
        motion_type=motion_type,
    )
    subprocess.run(cmd, capture_output=True, check=True)
    return dst


def _probe_duration(media_path: Path) -> float:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(media_path),
    ]
    result = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return max(float(result.stdout.strip() or "0"), 0.1)


def stitch_scene_clips(
    clip_paths: list[str | Path],
    audio_path: str | Path | None,
    output_path: str | Path,
    *,
    transition: str = "fade",
    transition_sec: float = 0.3,
    bgm_path: str | Path | None = None,
    bgm_volume: float = 0.14,
    width: int = DEFAULT_WIDTH,
    height: int = DEFAULT_HEIGHT,
    fps: int = DEFAULT_FPS,
    subtitle_path: str | Path | None = None,
    burn_subtitles: bool = False,
) -> Path:
    """Concatenate scene clips with xfade transitions and mux voiceover + optional BGM."""
    if not clip_paths:
        raise ValueError("clip_paths must not be empty.")

    resolved_clips = [Path(p).resolve() for p in clip_paths]
    dst = Path(output_path).resolve()
    dst.parent.mkdir(parents=True, exist_ok=True)

    cmd: list[str] = ["ffmpeg", "-y"]
    for clip in resolved_clips:
        cmd.extend(["-i", str(clip)])

    audio_idx: int | None = None
    if audio_path:
        audio_idx = len(resolved_clips)
        cmd.extend(["-i", str(Path(audio_path).resolve())])

    bgm_idx: int | None = None
    if bgm_path and Path(bgm_path).exists():
        bgm_idx = len(resolved_clips) + (1 if audio_idx is not None else 0)
        cmd.extend(["-stream_loop", "-1", "-i", str(Path(bgm_path).resolve())])

    filter_parts: list[str] = []
    for idx in range(len(resolved_clips)):
        filter_parts.append(
            f"[{idx}:v]scale={width}:{height}:force_original_aspect_ratio=decrease,"
            f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2:black,"
            f"fps={fps},settb=AVTB,format=yuv420p[v{idx}]"
        )

    if len(resolved_clips) == 1:
        video_label = "[v0]"
    else:
        durations = [_probe_duration(clip) for clip in resolved_clips]
        prev_label = "[v0]"
        offset = max(durations[0] - transition_sec, 0.1)
        for idx in range(1, len(resolved_clips)):
            out_label = f"[vx{idx}]"
            safe_trans = min(transition_sec, max(durations[idx] * 0.4, 0.05))
            filter_parts.append(
                f"{prev_label}[v{idx}]xfade=transition={transition}:duration={safe_trans:.3f}:offset={offset:.3f}{out_label}"
            )
            prev_label = out_label
            offset = max(offset + durations[idx] - safe_trans, 0.1)
        video_label = prev_label

    if burn_subtitles and subtitle_path and Path(subtitle_path).exists():
        escaped_srt = _escape_subtitles_path(Path(subtitle_path))
        filter_parts.append(
            f"{video_label}subtitles='{escaped_srt}':"
            "force_style='FontSize=18,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,Outline=2,Alignment=2,MarginV=120'[vsub]"
        )
        video_label = "[vsub]"

    audio_map: str | None = None
    if audio_idx is not None and bgm_idx is not None:
        filter_parts.append(f"[{bgm_idx}:a]volume={bgm_volume:.2f}[bgm]")
        filter_parts.append(f"[{audio_idx}:a][bgm]amix=inputs=2:duration=first:dropout_transition=2[aout]")
        audio_map = "[aout]"
    elif audio_idx is not None:
        audio_map = f"{audio_idx}:a:0"
    elif bgm_idx is not None:
        filter_parts.append(f"[{bgm_idx}:a]volume={bgm_volume:.2f}[aout]")
        audio_map = "[aout]"

    cmd.extend(["-filter_complex", ";".join(filter_parts), "-map", video_label])
    if audio_map is not None:
        cmd.extend(["-map", audio_map, "-c:a", "aac", "-b:a", "192k", "-shortest"])
    else:
        cmd.append("-an")

    cmd.extend(["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", str(dst)])
    log_event(logger, logging.INFO, "scene_stitch_started", clips=len(resolved_clips), output=dst.name)
    subprocess.run(cmd, capture_output=True, check=True)
    return dst
