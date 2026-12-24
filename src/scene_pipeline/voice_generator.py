import json
import subprocess
import urllib.error
import urllib.request
import uuid
from concurrent.futures import Future, ThreadPoolExecutor
from pathlib import Path
import shutil
import zipfile
from typing import List

from common.env import get_env, get_env_optional
from scene_pipeline.models import SceneSegmentScript
from scene_pipeline.srt_writer import iter_spoken_spans, write_script_segments_srt


class VoiceGenerator:
    """Converts script segments into synchronized voiceover audio and SRT subtitle files."""

    def __init__(self, output_dir: Path):
        self.output_dir = output_dir
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.temp_dir = self.output_dir / "temp_chunks"
        self.temp_dir.mkdir(parents=True, exist_ok=True)
        self.tts_base_url = get_env("TTS_BASE_URL")
        self.tts_request_timeout_sec = float(get_env_optional("TTS_REQUEST_TIMEOUT_SEC") or "60")
        self.taskiq_slots = self._taskiq_slots()
        self.tts_max_concurrency = max(1, int(get_env_optional("TTS_MAX_CONCURRENCY") or str(self.taskiq_slots)))
        self.tts_parallel_workers = self._resolve_tts_parallel_workers()
        reference_audio = get_env("TTS_REFERENCE_AUDIO_PATH")
        self.reference_audio_path = Path(reference_audio).resolve()
        reference_text = get_env_optional("TTS_REFERENCE_TEXT") or ""
        if not self.reference_audio_path.exists():
            raise FileNotFoundError(f"TTS reference audio not found: {self.reference_audio_path}")
        self.reference_text = reference_text

    @staticmethod
    def _taskiq_slots() -> int:
        workers = max(1, int(get_env_optional("TASKIQ_WORKERS") or "1"))
        async_tasks = max(1, int(get_env_optional("TASKIQ_MAX_ASYNC_TASKS") or "1"))
        return workers * async_tasks

    def _resolve_tts_parallel_workers(self) -> int:
        override = get_env_optional("TTS_PARALLEL_WORKERS")
        if override:
            return min(self.tts_max_concurrency, max(1, int(override)))
        return max(1, self.tts_max_concurrency // self.taskiq_slots)

    def _iter_segment_spans(self, segments: List[SceneSegmentScript]):
        yield from iter_spoken_spans(segments)

    def write_srt(self, segments: List[SceneSegmentScript], final_srt_path: Path) -> None:
        """Write an SRT file from script segments without invoking TTS."""
        write_script_segments_srt(segments, final_srt_path)

    def generate_voice_and_srt(
        self,
        segments: List[SceneSegmentScript],
        final_audio_path: Path,
        final_srt_path: Path,
        chunk_bundle_path: Path | None = None,
        existing_chunk_bundle_path: Path | None = None,
        changed_cue_ids: set[int] | None = None,
    ):
        """Generates audio, aligns timeline using FFmpeg, and writes SRT subtitles."""
        spoken_spans = list(self._iter_segment_spans(segments))
        raw_jobs: dict[int, Future[Path]] = {}
        bundle_dir = self.temp_dir / "chunks"
        reusable_chunks = self._extract_chunk_bundle(existing_chunk_bundle_path) if existing_chunk_bundle_path else {}
        changed_cue_ids = set(changed_cue_ids or ())
        bundle_dir.mkdir(parents=True, exist_ok=True)

        with ThreadPoolExecutor(max_workers=self.tts_parallel_workers) as executor:
            for cue_id, segment, text, span_end_sec, _ in spoken_spans:
                aligned_chunk_path = bundle_dir / self._chunk_filename(cue_id)
                target_duration = span_end_sec - segment.start_time_sec
                reusable_chunk = reusable_chunks.get(cue_id)
                if reusable_chunk and cue_id not in changed_cue_ids:
                    shutil.copy2(reusable_chunk, aligned_chunk_path)
                    continue
                if not text:
                    self._write_silence_chunk(aligned_chunk_path, target_duration)
                    continue
                raw_jobs[cue_id] = executor.submit(self._synthesize_raw_chunk, cue_id, text, target_duration)

            for cue_id, segment, text, span_end_sec, _ in spoken_spans:
                aligned_chunk_path = bundle_dir / self._chunk_filename(cue_id)
                if aligned_chunk_path.exists():
                    continue
                target_duration = span_end_sec - segment.start_time_sec
                raw_chunk_path = raw_jobs[cue_id].result()

                cmd = [
                    "ffmpeg", "-y", "-i", str(raw_chunk_path),
                    "-filter_complex", f"[0:a]apad=whole_dur={target_duration:.3f}[a]",
                    "-map", "[a]",
                    "-t", f"{target_duration:.3f}",
                    str(aligned_chunk_path)
                ]
                subprocess.run(cmd, capture_output=True, check=True)

                if raw_chunk_path.exists():
                    raw_chunk_path.unlink()
        chunk_files = [bundle_dir / self._chunk_filename(cue_id) for cue_id, *_ in spoken_spans]

        # Concatenate aligned audio segments
        concat_list_path = self.temp_dir / "concat_list.txt"
        with open(concat_list_path, "w", encoding="utf-8") as f:
            for chunk in chunk_files:
                f.write(f"file '{chunk.resolve().as_posix()}'\n")

        concat_cmd = [
            "ffmpeg", "-y", "-f", "concat", "-safe", "0",
            "-i", str(concat_list_path), "-c", "copy", str(final_audio_path)
        ]
        subprocess.run(concat_cmd, capture_output=True, check=True)

        self.write_srt(segments, final_srt_path)
        if chunk_bundle_path is not None:
            self._write_chunk_bundle(bundle_dir, chunk_bundle_path)

        # Perform cleanup
        if concat_list_path.exists():
            concat_list_path.unlink()
        if bundle_dir.exists():
            shutil.rmtree(bundle_dir, ignore_errors=True)

        if self.temp_dir.exists() and not any(self.temp_dir.iterdir()):
            self.temp_dir.rmdir()

    def _synthesize_raw_chunk(self, idx: int, text: str, duration: float) -> Path:
        raw_chunk_path = self.temp_dir / f"raw_{idx}.wav"
        self._synthesize_via_http(text, raw_chunk_path, duration)
        return raw_chunk_path

    def _build_multipart_request(
        self,
        fields: dict[str, str],
        file_field: tuple[str, bytes, str] | None,
    ) -> tuple[bytes, str]:
        boundary = f"----videostudio{uuid.uuid4().hex}"
        parts: list[bytes] = []

        for name, value in fields.items():
            parts.append(f"--{boundary}\r\n".encode("utf-8"))
            parts.append(f'Content-Disposition: form-data; name="{name}"\r\n\r\n'.encode("utf-8"))
            parts.append(value.encode("utf-8"))
            parts.append(b"\r\n")

        if file_field is not None:
            filename, file_bytes, content_type = file_field
            parts.append(f"--{boundary}\r\n".encode("utf-8"))
            parts.append(
                f'Content-Disposition: form-data; name="reference_audio"; filename="{filename}"\r\n'.encode("utf-8")
            )
            parts.append(f"Content-Type: {content_type}\r\n\r\n".encode("utf-8"))
            parts.append(file_bytes)
            parts.append(b"\r\n")
        parts.append(f"--{boundary}--\r\n".encode("utf-8"))

        return b"".join(parts), boundary

    def _synthesize_via_http(self, text: str, output_path: Path, duration: float):
        endpoint = self.tts_base_url.rstrip("/") + "/v1/audio/speech"
        payload_fields = {
            "mode": "clone",
            "target_text": text,
            "language": "vi",
            "duration": f"{max(duration, 0.1):.3f}",
            "speed": "1",
            "instruct": "male, young adult",
            "reference_text": self.reference_text,
        }

        body, boundary = self._build_multipart_request(
            payload_fields,
            (
                self.reference_audio_path.name,
                self.reference_audio_path.read_bytes(),
                "audio/wav",
            ),
        )
        request = urllib.request.Request(
            endpoint,
            data=body,
            headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
            method="POST",
        )

        try:
            with urllib.request.urlopen(request, timeout=self.tts_request_timeout_sec) as response:
                output_path.write_bytes(response.read())
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                self._synthesize_via_gradio(text, output_path, duration)
            else:
                raise

    def _upload_gradio_reference(self) -> str:
        cached = getattr(self, "_gradio_ref_path", None)
        if cached:
            return cached
        boundary = f"----EduMediaGradio{uuid.uuid4().hex}"
        file_bytes = self.reference_audio_path.read_bytes()
        body = (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="files"; filename="{self.reference_audio_path.name}"\r\n'
            f"Content-Type: audio/wav\r\n\r\n"
        ).encode("utf-8") + file_bytes + f"\r\n--{boundary}--\r\n".encode("utf-8")
        req = urllib.request.Request(
            self.tts_base_url.rstrip("/") + "/gradio_api/upload",
            data=body,
            headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=self.tts_request_timeout_sec) as resp:
            uploaded = json.loads(resp.read().decode("utf-8"))
        if not uploaded or not isinstance(uploaded, list):
            raise RuntimeError(f"Unexpected Gradio upload response: {uploaded}")
        self._gradio_ref_path = uploaded[0]
        return self._gradio_ref_path

    def _synthesize_via_gradio(self, text: str, output_path: Path, duration: float) -> None:
        base = self.tts_base_url.rstrip("/")
        ref_path = self._upload_gradio_reference()
        payload = {
            "data": [
                text,
                "Auto",
                {"path": ref_path, "meta": {"_type": "gradio.FileData"}},
                self.reference_text,
                "",
                32,
                2.0,
                True,
                float(get_env_optional("TTS_SPEED") or "0.90"),
                None,
                True,
                True,
            ]
        }
        call_req = urllib.request.Request(
            f"{base}/gradio_api/call/_clone_fn",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(call_req, timeout=self.tts_request_timeout_sec) as resp:
            event_id = json.loads(resp.read().decode("utf-8"))["event_id"]

        sse_req = urllib.request.Request(f"{base}/gradio_api/call/_clone_fn/{event_id}", method="GET")
        result_data = None
        current_event = None
        with urllib.request.urlopen(sse_req, timeout=self.tts_request_timeout_sec) as resp:
            for raw_line in resp:
                line = raw_line.decode("utf-8", errors="replace").strip()
                if line.startswith("event:"):
                    current_event = line.split(":", 1)[1].strip()
                elif line.startswith("data:") and current_event == "complete":
                    result_data = json.loads(line.split(":", 1)[1].strip())
                    break
                elif line.startswith("data:") and current_event == "error":
                    raise RuntimeError(f"OmniVoice Gradio error: {line}")

        if not result_data or not isinstance(result_data, list):
            raise RuntimeError("OmniVoice Gradio did not return audio data.")
        audio_info = result_data[0]
        audio_url = audio_info.get("url") if isinstance(audio_info, dict) else None
        if not audio_url and isinstance(audio_info, dict) and audio_info.get("path"):
            audio_url = f"{base}/gradio_api/file={audio_info['path']}"
        if not audio_url:
            raise RuntimeError(f"OmniVoice Gradio returned invalid audio object: {audio_info}")

        with urllib.request.urlopen(audio_url, timeout=self.tts_request_timeout_sec) as resp:
            output_path.write_bytes(resp.read())

    @staticmethod
    def _chunk_filename(cue_id: int) -> str:
        return f"chunk_{cue_id:04d}.mp3"

    def _write_silence_chunk(self, output_path: Path, duration: float) -> None:
        cmd = [
            "ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono",
            "-t", f"{duration:.3f}",
            str(output_path),
        ]
        subprocess.run(cmd, capture_output=True, check=True)

    def _extract_chunk_bundle(self, bundle_path: Path) -> dict[int, Path]:
        if not bundle_path.exists():
            return {}
        extracted_dir = self.temp_dir / "existing_chunks"
        if extracted_dir.exists():
            shutil.rmtree(extracted_dir, ignore_errors=True)
        extracted_dir.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(bundle_path) as archive:
            archive.extractall(extracted_dir)
        chunks: dict[int, Path] = {}
        for chunk_path in extracted_dir.glob("chunk_*.mp3"):
            try:
                cue_id = int(chunk_path.stem.split("_", 1)[1])
            except (IndexError, ValueError):
                continue
            chunks[cue_id] = chunk_path
        return chunks

    def _write_chunk_bundle(self, chunks_dir: Path, bundle_path: Path) -> None:
        bundle_path.parent.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(bundle_path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            for chunk_path in sorted(chunks_dir.glob("chunk_*.mp3")):
                archive.write(chunk_path, arcname=chunk_path.name)
