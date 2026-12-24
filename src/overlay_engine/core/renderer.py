import json
import os
import shutil
import subprocess
import tempfile
import time
from pathlib import Path
from overlay_engine.config import EngineConfig

class TemplateRenderer:
    """Orchestrates template injection and rendering via HyperFrames.
    
    Delegates compilation and execution directly to render-config.js to handle
    audio mixing and formats natively.
    """
    
    def __init__(self, config: type[EngineConfig] = EngineConfig):
        self.config = config

    def _create_workspace(self, workspace_root: Path | None = None) -> Path:
        workspace_root = workspace_root or (self.config.TEMP_DIR / "render_workspaces")
        workspace_root.mkdir(parents=True, exist_ok=True)
        return Path(tempfile.mkdtemp(prefix="render_", dir=workspace_root))

    @staticmethod
    def _remove_dir(path: Path, retries: int = 5, delay_sec: float = 0.5) -> None:
        for attempt in range(retries):
            if not path.exists():
                return
            try:
                assets_link = path / "assets"
                if assets_link.is_symlink():
                    assets_link.unlink()
                shutil.rmtree(path)
                return
            except OSError:
                if attempt == retries - 1:
                    raise
                time.sleep(delay_sec)

    def _prepare_workspace(self, workspace: Path):
        assets_src = self.config.ASSETS_REPO / "assets"
        assets_dst = workspace / "assets"
        try:
            os.symlink(assets_src, assets_dst, target_is_directory=True)
        except OSError:
            shutil.copytree(assets_src, assets_dst)

        for filename in ("hyperframes.json", "meta.json", "package.json"):
            src = self.config.ASSETS_REPO / filename
            if src.exists():
                shutil.copy2(src, workspace / filename)

    @staticmethod
    def _format_process_error(result: subprocess.CompletedProcess, workspace: Path) -> str:
        output = "\n".join(
            part.strip()
            for part in (result.stdout, result.stderr)
            if part and part.strip()
        )
        return (
            f"Rendering process exited with code {result.returncode}.\n"
            f"Workspace: {workspace}\n"
            f"{output or 'No process output captured.'}"
        )

    def render_scene(
        self,
        template_id: str,
        variables: dict,
        output_path: Path,
        duration_sec: float,
        width: int | None = None,
        height: int | None = None,
        fps: int | None = None,
        *,
        workspace_root: Path | None = None,
        cleanup: bool = True,
    ) -> Path:
        """Prepares template variables and runs the render-config.js workflow."""
        from overlay_engine.utils.registry import TemplateRegistry
        registry = TemplateRegistry(self.config)
        theme_id, sub_temp_id, meta = registry._resolve_template(template_id)
        if not meta:
            raise FileNotFoundError(f"Template '{template_id}' not found in registry.")

        template_html_path = self.config.ASSETS_REPO / meta["templatePath"]
        if not template_html_path.exists():
            raise FileNotFoundError(f"Static template HTML not found: {template_html_path}")

        output_path.parent.mkdir(parents=True, exist_ok=True)

        workspace = self._create_workspace(workspace_root)
        keep_workspace = False
        try:
            self._prepare_workspace(workspace)

            config_path = workspace / "scene.json"
            temp_config = {
                "name": f"Temp Scene {template_id}",
                "templatePath": str(template_html_path.resolve()).replace("\\", "/"),
                "width": width or meta.get("width", 1080),
                "height": height or meta.get("height", 600),
                "fps": fps or self.config.MAX_RENDER_FPS,
                "hasBackground": meta.get("hasBackground", False),
                "format": meta.get("format", "webm"),
                "duration": duration_sec,
                "variables": variables,
                "sound": meta.get("sound", {}),
                "output": str(output_path.resolve()).replace("\\", "/"),
                "noBrowserGpu": self.config.NO_BROWSER_GPU,
            }

            with open(config_path, "w", encoding="utf-8") as f:
                json.dump(temp_config, f, ensure_ascii=False, indent=2)

            try:
                result = subprocess.run(
                    ["node", str((self.config.ASSETS_REPO / "render-config.js").resolve()), config_path.name],
                    cwd=str(workspace),
                    check=False,
                    capture_output=True,
                    text=True,
                    timeout=self.config.RENDER_TIMEOUT_SEC,
                )
            except subprocess.TimeoutExpired as exc:
                if output_path.exists():
                    output_path.unlink()
                keep_workspace = self.config.KEEP_FAILED_RENDER_WORKSPACE or (
                    os.getenv("EDU_MEDIA_KEEP_RENDER_WORKSPACE") or "false"
                ).lower() in {"1", "true", "yes", "on"}
                raise RuntimeError(f"Rendering timed out after {self.config.RENDER_TIMEOUT_SEC}s.") from exc

            if result.returncode != 0:
                if output_path.exists():
                    output_path.unlink()
                keep_workspace = self.config.KEEP_FAILED_RENDER_WORKSPACE or (
                    os.getenv("EDU_MEDIA_KEEP_RENDER_WORKSPACE") or "false"
                ).lower() in {"1", "true", "yes", "on"}
                raise RuntimeError(self._format_process_error(result, workspace))

        finally:
            if cleanup and not keep_workspace:
                self._remove_dir(workspace)

        return output_path

    def render_html_scene(
        self,
        html_content: str,
        output_path: Path,
        duration_sec: float,
        width: int = 1080,
        height: int = 1920,
        fps: int = 30,
        *,
        workspace_root: Path | None = None,
        cleanup: bool = True,
    ) -> Path:
        """Render a dynamically generated HTML/CSS/SVG/GSAP scene via HyperFrames."""
        output_path.parent.mkdir(parents=True, exist_ok=True)
        workspace = self._create_workspace(workspace_root)
        keep_workspace = False
        try:
            self._prepare_workspace(workspace)
            final_html = html_content
            import re as _re
            dur_match = _re.search(r'data-duration="(\d+(?:\.\d+)?)"', final_html)
            if dur_match:
                orig_dur = float(dur_match.group(1))
                final_html = _re.sub(
                    r'data-duration="\d+(?:\.\d+)?"',
                    f'data-duration="{duration_sec:.2f}"',
                    final_html,
                    count=1,
                )
                if orig_dur > 0.5 and duration_sec > 0.5 and abs(orig_dur - duration_sec) > 0.15:
                    time_scale = orig_dur / duration_sec
                    scale_script = (
                        f"<script>(function(){{if(window.gsap&&gsap.globalTimeline)"
                        f"{{gsap.globalTimeline.timeScale({time_scale:.6f});}}}})();</script>"
                    )
                    final_html = (
                        final_html.replace("</body>", f"{scale_script}</body>", 1)
                        if "</body>" in final_html
                        else final_html + scale_script
                    )
            w_match = _re.search(r'data-width="(\d+)"', final_html)
            h_match = _re.search(r'data-height="(\d+)"', final_html)
            base_w = int(w_match.group(1)) if w_match else (1920 if width > height else 1080)
            base_h = int(h_match.group(1)) if h_match else (1080 if width > height else 1920)
            if width != base_w or height != base_h:
                scale = min(width / float(base_w), height / float(base_h))
                final_html = _re.sub(r'data-width="\d+"', f'data-width="{width}"', final_html, count=1)
                final_html = _re.sub(r'data-height="\d+"', f'data-height="{height}"', final_html, count=1)
                scale_css = (
                    f"<style>"
                    f"html,body{{width:{width}px!important;height:{height}px!important;margin:0!important;padding:0!important;overflow:hidden!important;display:block!important;}}"
                    f"#root{{width:{base_w}px!important;height:{base_h}px!important;transform:scale({scale:.6f})!important;transform-origin:top left!important;}}"
                    f"</style>"
                )
                final_html = final_html.replace("</head>", f"{scale_css}</head>", 1) if "</head>" in final_html else scale_css + final_html
            dynamic_html_path = workspace / "dynamic_scene.html"
            dynamic_html_path.write_text(final_html, encoding="utf-8")

            config_path = workspace / "scene.json"
            temp_config = {
                "name": "Dynamic HTML Scene",
                "templatePath": str(dynamic_html_path.resolve()).replace("\\", "/"),
                "width": width,
                "height": height,
                "fps": fps,
                "hasBackground": True,
                "format": "mp4",
                "duration": duration_sec,
                "variables": {},
                "sound": {},
                "output": str(output_path.resolve()).replace("\\", "/"),
                "noBrowserGpu": self.config.NO_BROWSER_GPU,
            }
            config_path.write_text(json.dumps(temp_config, ensure_ascii=False, indent=2), encoding="utf-8")

            result = subprocess.run(
                ["node", str((self.config.ASSETS_REPO / "render-config.js").resolve()), config_path.name],
                cwd=str(workspace),
                check=False,
                capture_output=True,
                text=True,
                timeout=self.config.RENDER_TIMEOUT_SEC,
            )
            if result.returncode != 0:
                if output_path.exists():
                    output_path.unlink()
                keep_workspace = self.config.KEEP_FAILED_RENDER_WORKSPACE or (
                    os.getenv("EDU_MEDIA_KEEP_RENDER_WORKSPACE") or "false"
                ).lower() in {"1", "true", "yes", "on"}
                raise RuntimeError(self._format_process_error(result, workspace))
        finally:
            if cleanup and not keep_workspace:
                self._remove_dir(workspace)

        return output_path

    def render_from_config(self, config_path: Path) -> Path:
        """Loads a JSON config file and renders the composition overlay immediately."""
        if not config_path.exists():
            raise FileNotFoundError(f"Config file not found: {config_path}")
            
        with open(config_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        template_path_str = data.get("templatePath", "")
        parts = Path(template_path_str).parts
        if "compositions" in parts:
            idx = parts.index("compositions")
            if idx + 2 < len(parts):
                template_id = f"{parts[idx+1]}/{parts[idx+2]}"
            else:
                template_id = parts[-2]
        else:
            template_id = Path(template_path_str).parent.name

        variables = data.get("variables", {})
        
        output_str = data.get("output", "output.webm")
        output_path = Path(output_str)
        if not output_path.is_absolute():
            output_path = (self.config.ASSETS_REPO / output_path).resolve()

        duration = float(data.get("duration", 5.0))
        
        return self.render_scene(template_id, variables, output_path, duration)
