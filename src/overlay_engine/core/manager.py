from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
import hashlib
import inspect
import json
from typing import Callable
from pathlib import Path
from overlay_engine.config import EngineConfig
from overlay_engine.core.renderer import TemplateRenderer
from overlay_engine.core.compiler import VideoCompiler
from overlay_engine.utils.registry import TemplateRegistry

@dataclass(frozen=True)
class RenderTask:
    order: int
    template_id: str
    start_ms: int
    end_ms: int
    variables: dict
    position: str
    scale: float
    width: int
    height: int
    fps: int
    output_path: Path

class EngineManager:
    """Manages the full end-to-end rendering and compilation workflow from a JSON composition plan."""
    
    def __init__(self, config: type[EngineConfig] = EngineConfig):
        self.config = config
        self.renderer = TemplateRenderer(config)
        self.compiler = VideoCompiler(config)

    def _emit_progress(self, progress_callback: Callable[[str, dict], None] | None, event: str, **payload):
        if progress_callback:
            progress_callback(event, payload)

    def _build_render_tasks(self, scenes: list[dict], temp_dir: Path, render_profile: dict) -> list[RenderTask]:
        tasks = []
        registry = TemplateRegistry(self.config)
        for idx, scene in enumerate(scenes, 1):
            template_id = scene["template_id"]
            flat_id = template_id.replace("/", "_")
            _theme_id, _sub_template_id, meta = registry._resolve_template(template_id)
            tasks.append(RenderTask(
                order=idx,
                template_id=template_id,
                start_ms=scene["start_ms"],
                end_ms=scene["end_ms"],
                variables=scene.get("variables", {}),
                position=scene.get("position", "center"),
                scale=scene.get("scale", 1.0),
                width=(meta or {}).get("width", 1080),
                height=(meta or {}).get("height", 600),
                fps=render_profile["fps"],
                output_path=temp_dir / f"overlay_{idx}_{flat_id}.webm",
            ))
        return tasks

    def _render_task(self, task: RenderTask, job_dir: Path) -> dict:
        if task.output_path.exists():
            return {
                "order": task.order,
                "file": task.output_path,
                "start_ms": task.start_ms,
                "end_ms": task.end_ms,
                "position": task.position,
                "scale": task.scale,
                "width": task.width,
                "height": task.height,
                "fps": task.fps,
            }
        duration_sec = (task.end_ms - task.start_ms) / 1000.0
        self.renderer.render_scene(
            template_id=task.template_id,
            variables=task.variables,
            output_path=task.output_path,
            duration_sec=duration_sec,
            width=task.width,
            height=task.height,
            fps=task.fps,
            workspace_root=job_dir,
            cleanup=False,
        )
        return {
            "order": task.order,
            "file": task.output_path,
            "start_ms": task.start_ms,
            "end_ms": task.end_ms,
            "position": task.position,
            "scale": task.scale,
            "width": task.width,
            "height": task.height,
            "fps": task.fps,
        }

    def _render_overlays(
        self,
        tasks: list[RenderTask],
        progress_callback: Callable[[str, dict], None] | None,
        job_dir: Path | None = None,
    ) -> list[dict]:
        max_workers = min(len(tasks), self.config.MAX_RENDER_WORKERS)
        self._emit_progress(progress_callback, "render_started", total=len(tasks), workers=max_workers)

        rendered = []
        completed = 0

        with ThreadPoolExecutor(max_workers=max_workers, thread_name_prefix="overlay-render") as executor:
            future_map = {
                executor.submit(self._render_task, task, job_dir or task.output_path.parent): task
                for task in tasks
            }
            for future in as_completed(future_map):
                task = future_map[future]
                overlay = future.result()
                rendered.append(overlay)
                completed += 1
                self._emit_progress(
                    progress_callback,
                    "scene_rendered",
                    order=task.order,
                    template_id=task.template_id,
                    completed=completed,
                    total=len(tasks),
                )

        return sorted(rendered, key=lambda item: item["order"])

    @staticmethod
    def _cleanup_job_dir(job_dir: Path) -> None:
        TemplateRenderer._remove_dir(job_dir)

    def compile_from_plan(
        self,
        plan_path: Path,
        source_video: Path,
        output_video: Path,
        progress_callback: Callable[[str, dict], None] | None = None,
    ) -> Path:
        """Parses the composition plan JSON, renders WebM templates, runs FFmpeg, and cleans up."""
        if not plan_path.exists():
            raise FileNotFoundError(f"Composition plan not found: {plan_path}")
            
        with open(plan_path, "r", encoding="utf-8") as f:
            plan = json.load(f)

        scenes = plan.get("scenes", [])
        if not scenes:
            raise ValueError("No scenes found in the composition plan.")

        jobs_root = self.config.TEMP_DIR / "jobs"
        jobs_root.mkdir(parents=True, exist_ok=True)
        job_key = hashlib.sha1(
            f"{source_video.resolve()}:{json.dumps(scenes, sort_keys=True, ensure_ascii=False)}".encode("utf-8")
        ).hexdigest()[:12]
        job_dir = jobs_root / job_key
        job_dir.mkdir(parents=True, exist_ok=True)
        source_info = self.compiler.get_video_info(source_video)
        render_profile = self.compiler.get_render_profile(source_info)
        tasks = self._build_render_tasks(scenes, job_dir, render_profile)

        rendered_overlays = []
        try:
            render_params = inspect.signature(self._render_overlays).parameters
            if len(render_params) >= 3:
                rendered_overlays = self._render_overlays(tasks, progress_callback, job_dir)
            else:
                rendered_overlays = self._render_overlays(tasks, progress_callback)

            self._emit_progress(progress_callback, "compile_started", total=len(rendered_overlays))
            self.compiler.compile(
                source_video=source_video,
                overlays=rendered_overlays,
                output_video=output_video,
                source_info=source_info,
            )
            self._emit_progress(progress_callback, "compile_completed", output_video=output_video)
            
        finally:
            if output_video.exists():
                self._cleanup_job_dir(job_dir)

        return output_video
