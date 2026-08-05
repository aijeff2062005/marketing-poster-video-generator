from pathlib import Path

from common.env import get_env_optional
from dotenv import load_dotenv

SRC_DIR = Path(__file__).resolve().parents[1]


def _resolve_project_dir() -> Path:
    override = get_env_optional("EDU_MEDIA_PROJECT_DIR")
    if override:
        return Path(override).resolve()

    candidate_roots: list[Path] = []
    candidate_roots.extend(SRC_DIR.parents)
    candidate_roots.extend(Path.cwd().resolve().parents)
    candidate_roots.append(Path.cwd().resolve())
    candidate_roots.append(Path("/app"))

    seen: set[Path] = set()
    for root in candidate_roots:
        resolved = root.resolve()
        if resolved in seen:
            continue
        seen.add(resolved)
        if (resolved / "pyproject.toml").exists():
            return resolved

    return SRC_DIR.parent


PROJECT_DIR = _resolve_project_dir()

load_dotenv(PROJECT_DIR / ".env")


def project_path(*parts: str) -> Path:
    return PROJECT_DIR.joinpath(*parts)


def runtime_dir() -> Path:
    configured = get_env_optional("EDU_MEDIA_RUNTIME_DIR")
    return Path(configured).resolve() if configured else project_path("runtime")


def overlay_assets_dir() -> Path:
    configured = get_env_optional("EDU_MEDIA_ASSETS_DIR")
    return Path(configured).resolve() if configured else project_path("assets", "overlay_templates")
