import json
import subprocess
from pathlib import Path
from overlay_engine.config import EngineConfig

class VideoCompiler:
    """Orchestrates mixing WebM transparent graphic overlay layers onto a source MP4 video using FFmpeg.
    
    Ensures all overlay audio tracks are correctly shifted and mixed with the background audio.
    """
    
    def __init__(self, config: type[EngineConfig] = EngineConfig):
        self.config = config

    @staticmethod
    def _parse_fps(raw_value: str | None) -> float:
        if not raw_value:
            return 30.0
        if "/" in raw_value:
            num, den = raw_value.split("/", 1)
            try:
                den_value = float(den)
                return float(num) / den_value if den_value else 30.0
            except (TypeError, ValueError, ZeroDivisionError):
                return 30.0
        try:
            return float(raw_value)
        except (TypeError, ValueError):
            return 30.0

    @staticmethod
    def _even(value: int) -> int:
        return max(2, value - (value % 2))

    def get_video_info(self, video_path: Path) -> dict:
        """Get width, height, fps, and audio presence of a video using ffprobe."""
        try:
            cmd = [
                "ffprobe",
                "-v", "error",
                "-select_streams", "v:0",
                "-show_entries", "stream=width,height,avg_frame_rate,r_frame_rate",
                "-of", "json",
                str(video_path.resolve())
            ]
            result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True)
            v_data = json.loads(result.stdout)
            stream = v_data["streams"][0]
            width = stream["width"]
            height = stream["height"]
            fps = self._parse_fps(stream.get("avg_frame_rate") or stream.get("r_frame_rate"))

            # Check audio stream
            cmd_a = [
                "ffprobe",
                "-v", "error",
                "-select_streams", "a:0",
                "-show_entries", "stream=codec_type",
                "-of", "json",
                str(video_path.resolve())
            ]
            result_a = subprocess.run(cmd_a, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True)
            a_data = json.loads(result_a.stdout)
            has_audio = len(a_data.get("streams", [])) > 0

            return {"width": width, "height": height, "fps": fps, "has_audio": has_audio}
        except Exception:
            return {"width": 1080, "height": 1920, "fps": 30.0, "has_audio": True}

    def get_render_profile(self, video_info: dict) -> dict:
        width = int(video_info.get("width") or 1080)
        height = int(video_info.get("height") or 1920)
        fps = float(video_info.get("fps") or 30.0)
        max_size = self.config.MAX_RENDER_SIZE

        scale = min(1.0, max_size / max(width, height))
        render_width = self._even(int(width * scale))
        render_height = self._even(int(height * scale))
        render_fps = max(1, min(int(round(fps)), self.config.MAX_RENDER_FPS))
        return {"width": render_width, "height": render_height, "fps": render_fps}

    def has_audio_stream(self, file_path: Path) -> bool:
        """Check if a file has an audio stream."""
        try:
            cmd = [
                "ffprobe",
                "-v", "error",
                "-select_streams", "a",
                "-show_entries", "stream=codec_type",
                "-of", "json",
                str(file_path.resolve())
            ]
            result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True)
            data = json.loads(result.stdout)
            return len(data.get("streams", [])) > 0
        except Exception:
            return False

    def calculate_coordinates(self, position: str, video_w: int = 1920, video_h: int = 1080, overlay_w: int = 1080, overlay_h: int = 600) -> tuple[int, int]:
        """Translates position keywords into precise x, y coordinates."""
        # Horizontal alignments
        center_x = (video_w - overlay_w) // 2
        left_x = int(video_w * 0.05)
        right_x = video_w - overlay_w - int(video_w * 0.05)

        # Vertical alignments
        center_y = (video_h - overlay_h) // 2
        top_y = int(video_h * 0.08)
        bottom_y = video_h - overlay_h - int(video_h * 0.12)

        pos_map = {
            "center": (center_x, center_y),
            "top-left": (left_x, top_y),
            "top-right": (right_x, top_y),
            "bottom-left": (left_x, bottom_y),
            "bottom-right": (right_x, bottom_y),
            "top-center": (center_x, top_y),
            "bottom-center": (center_x, bottom_y),
        }
        
        return pos_map.get(position.lower(), (center_x, center_y))

    def compile(self, source_video: Path, overlays: list[dict], output_video: Path, source_info: dict | None = None) -> Path:
        """Assemble and run the FFmpeg overlay pipeline."""
        if not source_video.exists():
            raise FileNotFoundError(f"Source video not found: {source_video}")

        bg_info = source_info or self.get_video_info(source_video)
        W_bg = bg_info["width"]
        H_bg = bg_info["height"]
        bg_has_audio = bg_info["has_audio"]
        target_fps = overlays[0].get("fps") if overlays else None
        if not target_fps:
            target_fps = self.get_render_profile(bg_info)["fps"]

        cmd = ["ffmpeg", "-y", "-i", str(source_video.resolve())]
        
        # Add input overlays with VP9 decoder setting
        for item in overlays:
            overlay_file = Path(item["file"])
            if not overlay_file.exists():
                raise FileNotFoundError(f"Overlay file not found: {overlay_file}")
            cmd.extend(["-c:v", self.config.OVERLAY_DECODER, "-i", str(overlay_file.resolve())])

        # Construct complex filtergraph
        filter_parts = []
        filter_parts.append(f"[0:v]fps={target_fps},setpts=PTS-STARTPTS[bg_v]")
        current_input = "[bg_v]"
        
        for idx, item in enumerate(overlays):
            start_sec = item["start_ms"] / 1000.0
            pos = item.get("position", "center")
            scale_val = item.get("scale", 1.0)
            
            is_portrait_bg = W_bg < H_bg
            width_scale = 0.90 if is_portrait_bg else 0.60
            width_scale = width_scale * scale_val
            
            overlay_src_w = max(2, int(item.get("width") or 1080))
            overlay_src_h = max(2, int(item.get("height") or 600))
            overlay_w = self._even(int(W_bg * width_scale))
            overlay_h = self._even(int(overlay_w * overlay_src_h / overlay_src_w))
            x, y = self.calculate_coordinates(pos, video_w=W_bg, video_h=H_bg, overlay_w=overlay_w, overlay_h=overlay_h)
            
            scaled_label = f"[scaled_v_{idx}]"
            delayed_label = f"[delayed_v_{idx}]"
            
            filter_parts.append(
                f"[{idx+1}:v]fps={target_fps},scale={overlay_w}:{overlay_h},format=yuva420p,setpts=PTS-STARTPTS{scaled_label}"
            )
            filter_parts.append(f"{scaled_label}setpts=PTS-STARTPTS+{start_sec}/TB{delayed_label}")
            
            next_label = f"[v_mix_{idx}]" if idx < len(overlays) - 1 else "[v_final]"
            filter_parts.append(
                f"{current_input}{delayed_label}overlay=x={x}:y={y}:format=auto:eof_action=pass{next_label}"
            )
            current_input = next_label

        audio_mix_inputs = []
        if bg_has_audio:
            filter_parts.append("[0:a]asetpts=PTS-STARTPTS,volume=1.0[bg_a]")
            audio_mix_inputs.append("[bg_a]")

        if self.config.MIX_OVERLAY_AUDIO:
            for idx, item in enumerate(overlays):
                overlay_file = Path(item["file"])
                if self.has_audio_stream(overlay_file):
                    start_ms = item["start_ms"]
                    delayed_a_label = f"[delayed_a_{idx}]"
                    filter_parts.append(
                        f"[{idx+1}:a]adelay={start_ms}:all=1,volume={self.config.OVERLAY_AUDIO_VOLUME}{delayed_a_label}"
                    )
                    audio_mix_inputs.append(delayed_a_label)

        video_filter_part = ";".join(filter_parts)
        audio_map = []
        
        if len(audio_mix_inputs) > 1:
            mix_label = "[out_a]"
            mix_duration = "first" if bg_has_audio else "longest"
            audio_filter_part = (
                f";{''.join(audio_mix_inputs)}"
                f"amix=inputs={len(audio_mix_inputs)}:duration={mix_duration}:dropout_transition=0:normalize=0{mix_label}"
            )
            filter_string = video_filter_part + audio_filter_part
            audio_map = ["-map", mix_label]
        elif len(audio_mix_inputs) == 1:
            filter_string = video_filter_part
            audio_map = ["-map", audio_mix_inputs[0]]
        else:
            filter_string = video_filter_part
            audio_map = []

        cmd.extend(["-filter_complex", filter_string])
        cmd.extend(["-map", "[v_final]"])
        cmd.extend(audio_map)
        
        cmd.extend([
            "-c:v", self.config.VIDEO_ENCODER,
            "-pix_fmt", "yuv420p",
            "-c:a", self.config.AUDIO_ENCODER,
            str(output_video.resolve())
        ])

        result = subprocess.run(cmd, check=False, capture_output=True, text=True)
        if result.returncode != 0:
            raise RuntimeError(f"FFmpeg compilation failed: {result.stderr or result.stdout}")

        return output_video
