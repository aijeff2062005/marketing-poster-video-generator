import argparse
import asyncio
import time
from pathlib import Path

from dotenv import load_dotenv

from common.paths import project_path
from scene_pipeline.voice_generator import VoiceGenerator


DEFAULT_TEXTS = [
    "Chúng ta bắt đầu chuyến tham quan từ khuôn viên chính.",
    "Trước tiên, hãy quan sát ví dụ đang xuất hiện trên màn hình.",
    "Từ ví dụ đó, chúng ta có thể rút ra quy tắc quan trọng sau đây.",
    "Cuối cùng là khu ký túc xá và không gian sinh hoạt chung.",
]


async def synthesize_samples(generator: VoiceGenerator, texts: list[str], duration: float, output_dir: Path) -> list[str]:
    semaphore = asyncio.Semaphore(generator.tts_parallel_workers)

    async def run(item: tuple[int, str]) -> str:
        idx, text = item
        output_path = output_dir / f"sample_{idx}.wav"
        chunk_started_at = time.perf_counter()
        async with semaphore:
            await asyncio.to_thread(generator._synthesize_via_http, text, output_path, duration)
        print({"file": output_path.name, "elapsed_sec": round(time.perf_counter() - chunk_started_at, 2)})
        return output_path.name

    return list(await asyncio.gather(*(run(item) for item in enumerate(texts, start=1))))


def main() -> None:
    load_dotenv(project_path(".env"))
    parser = argparse.ArgumentParser(prog="tts-smoke")
    parser.add_argument("--duration", type=float, default=4.0)
    parser.add_argument("--output-dir", default="tmp/tts_runtime_smoke")
    args = parser.parse_args()

    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    started_at = time.perf_counter()
    try:
        generator = VoiceGenerator(output_dir=output_dir)
        print(
            "runtime config:",
            {
                "tts_base_url": generator.tts_base_url,
                "tts_timeout_sec": generator.tts_request_timeout_sec,
                "tts_parallel_workers": generator.tts_parallel_workers,
                "reference_audio": str(generator.reference_audio_path),
            },
        )
        generated = asyncio.run(synthesize_samples(generator, DEFAULT_TEXTS, args.duration, output_dir))
        elapsed = time.perf_counter() - started_at
        print({"ok": True, "elapsed_sec": round(elapsed, 2), "files": generated, "output_dir": str(output_dir.resolve())})
    except Exception as exc:
        elapsed = time.perf_counter() - started_at
        print({"ok": False, "elapsed_sec": round(elapsed, 2), "error_type": type(exc).__name__, "error": str(exc)})
        raise

if __name__ == "__main__":
    main()
