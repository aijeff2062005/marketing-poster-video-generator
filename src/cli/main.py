import argparse
import asyncio
import json
import sys
from pathlib import Path

from dotenv import load_dotenv
from rich.console import Console
from rich.panel import Panel
from rich.progress import BarColumn, MofNCompleteColumn, Progress, SpinnerColumn, TextColumn, TimeElapsedColumn
from rich.table import Table

from common.env import get_env_optional
from common.paths import project_path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

console = Console()


def _add_scene_parser(subparsers):
    scene = subparsers.add_parser("scene", help="Scene analysis, script, voiceover, and subtitles")
    scene_sub = scene.add_subparsers(dest="action", required=True)
    run = scene_sub.add_parser("run", help="Generate voiceover and subtitles")
    run.add_argument("video", help="Input video path")
    run.add_argument("--metadata", default="Tham quan khuôn viên, lớp học, phòng thí nghiệm và ký túc xá.")
    run.add_argument("--output", default=None, help="Output directory")
    run.set_defaults(handler=_handle_scene_run)


def _add_overlay_parser(subparsers):
    overlay = subparsers.add_parser("overlay", help="Overlay planning and rendering")
    overlay_sub = overlay.add_subparsers(dest="action", required=True)
    run = overlay_sub.add_parser("run", help="Generate plan and compile final video")
    run.add_argument("--srt", required=True, help="Subtitle .srt path")
    run.add_argument("--video", required=True, help="Source video path")
    run.add_argument("--style", default=None, help="Template style/theme to prioritize")
    run.add_argument("--output", default=None, help="Output directory")
    run.set_defaults(handler=_handle_overlay_run)


def _add_full_parser(subparsers):
    full = subparsers.add_parser("full", help="Run scene pipeline and overlay pipeline")
    full_sub = full.add_subparsers(dest="action", required=True)
    run = full_sub.add_parser("run", help="Generate voiceover, subtitles, overlay plan, and final video")
    run.add_argument("video", help="Input video path")
    run.add_argument("--metadata", default="Tham quan khuôn viên, lớp học, phòng thí nghiệm và ký túc xá.")
    run.add_argument("--style", default=None, help="Template style/theme to prioritize")
    run.add_argument("--output", default=None, help="Output directory")
    run.set_defaults(handler=_handle_full_run)


def _add_api_parser(subparsers):
    api = subparsers.add_parser("api", help="Run FastAPI backend")
    api.add_argument("--host", default="localhost")
    api.add_argument("--port", default=8111, type=int)
    api.add_argument("--reload", action="store_true")
    api.set_defaults(handler=_handle_api)


def _add_tts_parser(subparsers):
    tts = subparsers.add_parser("tts", help="Run OmniVoice TTS server")
    tts.add_argument("--host", default="127.0.0.1")
    tts.add_argument("--port", default=4001, type=int)
    tts.set_defaults(handler=_handle_tts)


def _handle_scene_run(args):
    from workflows.scene import run_scene_generation

    result = run_scene_generation(Path(args.video), args.metadata, args.output)
    console.print(f"Voiceover: {result['voiceover_path']}")
    console.print(f"Subtitles: {result['subtitle_path']}")
    console.print(f"Video:     {result['video_path']}")


def _handle_overlay_run(args):
    srt = Path(args.srt).resolve()
    video = Path(args.video).resolve()
    output_dir = Path(args.output).resolve() if args.output else srt.parent
    output_dir.mkdir(parents=True, exist_ok=True)

    plan_path = output_dir / "composition_plan.json"
    output_video = output_dir / "final_video.mp4"

    _validate_overlay_inputs(srt, video)
    _print_overlay_header(srt, video, output_dir, args.style)

    console.rule("[bold cyan]Step 1 - Subtitle Analysis and Planning")
    success = asyncio.run(_run_overlay_agent(srt, plan_path, args.style))

    if not success or not plan_path.exists():
        console.print("[bold red]Error: Agent failed to generate composition_plan.json. Terminating process.[/]")
        sys.exit(1)

    console.rule("[bold blue]Composition plan configured successfully")
    _print_plan_table(plan_path)

    console.rule("[bold cyan]Step 2 - Compile and Output Final Video")
    _compile_overlay_video(plan_path, video, output_video)

    console.rule("[bold green]Pipeline Process Completed")
    console.print(Panel.fit(
        f"[bold green]Pipeline completed successfully![/]\n\n"
        f"[dim]JSON composition plan:[/] {plan_path}\n"
        f"[dim]Output video file:[/]      {output_video}",
        border_style="green",
    ))


def _handle_full_run(args):
    from workflows.full_production import run_full_production_sync

    result = run_full_production_sync(args.video, args.metadata, args.style, args.output)
    console.print(f"Voiceover: {result['voiceover_path']}")
    console.print(f"Subtitles: {result['subtitle_path']}")
    console.print(f"Voice video: {result['voiceover_video_path']}")
    console.print(f"Plan:      {result['plan_path']}")
    console.print(f"Video:     {result['video_path']}")


def _handle_api(args):
    import uvicorn

    uvicorn.run(
        "api.app:app",
        host=args.host,
        port=args.port,
        reload=args.reload,
    )


def _handle_tts(args):
    from tts_service.server import run_server

    run_server(host=args.host, port=args.port)


def _validate_overlay_inputs(srt: Path, video: Path):
    if not srt.exists():
        console.print(f"[bold red]Error:[/] SRT subtitle file not found: {srt}")
        sys.exit(1)
    if not video.exists():
        console.print(f"[bold red]Error:[/] Source video not found: {video}")
        sys.exit(1)
    if not get_env_optional("VIDEO_LLM_BASE_URL"):
        console.print("[bold red]Error:[/] VIDEO_LLM_BASE_URL is not set in .env")
        sys.exit(1)


def _print_overlay_header(srt: Path, video: Path, output_dir: Path, style: str | None):
    console.print(Panel.fit(
        f"[bold cyan]Video Overlay Pipeline[/]\n\n"
        f"[dim]SRT subtitle:[/]      {srt}\n"
        f"[dim]Source video MP4:[/]  {video}\n"
        f"[dim]Output directory:[/]  {output_dir}\n"
        f"[dim]Theme/Style:[/]       {style or 'All (Default)'}",
        border_style="cyan",
    ))


def _print_plan_table(plan_path: Path):
    if not plan_path.exists():
        console.print("[yellow]Warning:[/] Composition plan file not found.")
        return

    with plan_path.open(encoding="utf-8") as f:
        plan = json.load(f)

    scenes = plan.get("scenes", [])
    if not scenes:
        console.print("[yellow]Plan is empty, no scenes found.[/]")
        return

    table = Table(
        title=f"[bold]Composition Plan - {len(scenes)} scenes[/]",
        show_header=True,
        header_style="bold magenta",
        border_style="dim",
        show_lines=True,
    )
    table.add_column("#", style="dim", width=3, justify="right")
    table.add_column("Template ID", style="cyan", min_width=18)
    table.add_column("Start", justify="right", min_width=10)
    table.add_column("End", justify="right", min_width=10)
    table.add_column("Position", min_width=14)
    table.add_column("Variables", min_width=30)

    for i, scene in enumerate(scenes, 1):
        start_s = scene.get("start_ms", 0) / 1000
        end_s = scene.get("end_ms", 0) / 1000
        vars_str = ", ".join(
            f"[bold]{k}[/]=[green]{v}[/]"
            for k, v in scene.get("variables", {}).items()
        )
        table.add_row(
            str(i),
            scene.get("template_id", "?"),
            f"{start_s:.1f}s",
            f"{end_s:.1f}s",
            scene.get("position", "center"),
            vars_str,
        )

    console.print(table)


async def _run_overlay_agent(srt: Path, output_plan: Path, style: str | None) -> bool:
    from overlay_engine.plan.runner import run_agent

    success = False
    with Progress(
        SpinnerColumn(),
        TextColumn("[progress.description]{task.description}"),
        console=console,
        transient=True,
    ) as progress:
        task = progress.add_task("[cyan]Agent is analyzing subtitle and planning overlays...", total=None)
        try:
            progress.update(task, description="[cyan]Running LLM model...")
            save_result = await run_agent(str(srt), str(output_plan), style)
            total = save_result.get("total_scenes", "?")
            progress.update(task, description=f"[green]Successfully planned {total} scenes.")
            success = True

            console.print(Panel(
                f"Composition plan initialized at: {output_plan}\n"
                f"Total scenes: {total}\n\n"
                f"Layout optimization applied successfully.",
                title="[bold green]Agent Response",
                border_style="green",
            ))
        except Exception as exc:
            console.print(f"[bold red]Error running agent:[/] {exc}")
            success = False

    return success


def _compile_overlay_video(plan_path: Path, source_video: Path, output_video: Path):
    from overlay_engine.core.manager import EngineManager

    manager = EngineManager()

    with Progress(
        SpinnerColumn(),
        TextColumn("[progress.description]{task.description}"),
        BarColumn(),
        MofNCompleteColumn(),
        TimeElapsedColumn(),
        console=console,
        transient=True,
    ) as progress:
        task = progress.add_task("[cyan]Preparing compilation...", total=1)
        try:
            with plan_path.open(encoding="utf-8") as f:
                plan = json.load(f)
            scenes_count = len(plan.get("scenes", []))

            def handle_progress(event: str, payload: dict):
                if event == "render_started":
                    progress.update(
                        task,
                        total=payload["total"] + 1,
                        completed=0,
                        description=f"[cyan]Rendering overlays with {payload['workers']} workers...",
                    )
                    return

                if event == "scene_rendered":
                    progress.update(
                        task,
                        completed=payload["completed"],
                        description=f"[cyan]Rendered {payload['completed']}/{payload['total']} overlays...",
                    )
                    console.log(
                        f"[green]Rendered[/] scene {payload['order']}/{payload['total']}: {payload['template_id']}"
                    )
                    return

                if event == "compile_started":
                    progress.update(
                        task,
                        completed=scenes_count,
                        description="[cyan]Compiling final video with FFmpeg...",
                    )
                    console.log("[cyan]All overlay renders completed. Starting FFmpeg compilation.[/]")
                    return

                if event == "compile_completed":
                    progress.update(
                        task,
                        completed=scenes_count + 1,
                        description="[green]Compilation completed.[/]",
                    )
                    console.log(f"[green]Final video ready:[/] {payload['output_video']}")

            manager.compile_from_plan(
                plan_path=plan_path,
                source_video=source_video,
                output_video=output_video,
                progress_callback=handle_progress,
            )
        except Exception as exc:
            console.print(f"\n[bold red]Video compilation error:[/] {exc}")
            sys.exit(1)

    console.print(f"[bold green]Video compilation complete![/] Saved to: [underline]{output_video}[/]")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="edu-media")
    subparsers = parser.add_subparsers(dest="command", required=True)
    _add_scene_parser(subparsers)
    _add_overlay_parser(subparsers)
    _add_full_parser(subparsers)
    _add_api_parser(subparsers)
    _add_tts_parser(subparsers)
    return parser


def main():
    load_dotenv(project_path(".env"))
    parser = build_parser()
    args = parser.parse_args()
    args.handler(args)


if __name__ == "__main__":
    main()
