import os
from pathlib import Path


def get_env(name: str) -> str:
    value = os.getenv(name)
    if value is None:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value


def get_env_stripped(name: str) -> str:
    return get_env(name).strip()


def get_env_optional(name: str) -> str | None:
    value = os.getenv(name)
    return value.strip() if value is not None else None


def get_env_int(name: str) -> int:
    raw = get_env_stripped(name)
    try:
        return int(raw)
    except ValueError as exc:
        raise RuntimeError(f"Environment variable {name} must be an integer, got '{raw}'.") from exc


def get_env_bool(name: str) -> bool:
    raw = get_env_stripped(name).lower()
    if raw in {"1", "true", "yes", "on"}:
        return True
    if raw in {"0", "false", "no", "off"}:
        return False
    raise RuntimeError(
        f"Environment variable {name} must be a boolean string "
        f"(1/0, true/false, yes/no, on/off), got '{raw}'."
    )


def get_env_path(name: str) -> Path:
    return Path(get_env_stripped(name)).resolve()
