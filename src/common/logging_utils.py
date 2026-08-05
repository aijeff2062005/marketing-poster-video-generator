import logging
import os
import re
from datetime import datetime, timezone
from pathlib import Path

from common.paths import runtime_dir

_CONFIGURED = False
_RUN_LOG_PATH: Path | None = None
_RESERVED = set(logging.makeLogRecord({}).__dict__.keys())
_SENSITIVE_QUERY_RE = re.compile(
    r"([?&](?:api_key|signature)=)[^&\s\"]+",
    re.IGNORECASE,
)


class SensitiveQueryFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = _SENSITIVE_QUERY_RE.sub(r"\1[REDACTED]", record.msg)
        if isinstance(record.args, tuple):
            record.args = tuple(
                _SENSITIVE_QUERY_RE.sub(r"\1[REDACTED]", value)
                if isinstance(value, str)
                else value
                for value in record.args
            )
        elif isinstance(record.args, dict):
            record.args = {
                key: (
                    _SENSITIVE_QUERY_RE.sub(r"\1[REDACTED]", value)
                    if isinstance(value, str)
                    else value
                )
                for key, value in record.args.items()
            }
        return True


class StructuredFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        timestamp = datetime.fromtimestamp(record.created, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        parts = [timestamp, record.levelname, record.name]

        event = getattr(record, "event", None)
        fields: list[str] = []
        if event:
            fields.append(f"event={event}")

        for key, value in sorted(record.__dict__.items()):
            if key in _RESERVED or key in {"event"}:
                continue
            if value is None:
                continue
            fields.append(f"{key}={self._stringify(value)}")

        message = record.getMessage().strip()
        if message and message != event:
            fields.append(f"msg={self._stringify(message)}")
        if record.exc_info:
            fields.append(f"exception={self._stringify(self.formatException(record.exc_info))}")

        if fields:
            parts.append(" ".join(fields))
        return " | ".join(parts)

    @staticmethod
    def _stringify(value: object) -> str:
        text = str(value).replace("\n", "\\n")
        if any(ch.isspace() for ch in text) or "|" in text or "=" in text:
            return '"' + text.replace('"', '\\"') + '"'
        return text


def configure_logging() -> Path:
    global _CONFIGURED, _RUN_LOG_PATH
    if _CONFIGURED and _RUN_LOG_PATH is not None:
        return _RUN_LOG_PATH

    log_dir = runtime_dir() / "logs"
    log_dir.mkdir(parents=True, exist_ok=True)
    _RUN_LOG_PATH = log_dir / f"server-{datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')}-{os.getpid()}.log"

    formatter = StructuredFormatter()
    file_handler = logging.FileHandler(_RUN_LOG_PATH, encoding="utf-8")
    file_handler.setFormatter(formatter)
    file_handler.addFilter(SensitiveQueryFilter())

    root_logger = logging.getLogger()
    root_logger.handlers.clear()
    root_logger.setLevel(logging.INFO)
    root_logger.addHandler(file_handler)

    for logger_name in ("uvicorn", "uvicorn.error", "uvicorn.access", "fastapi"):
        logger = logging.getLogger(logger_name)
        logger.handlers.clear()
        logger.addHandler(file_handler)
        logger.propagate = False
        logger.setLevel(logging.INFO)

    _CONFIGURED = True
    return _RUN_LOG_PATH


def log_event(logger: logging.Logger, level: int, event: str, **fields) -> None:
    logger.log(level, event, extra={"event": event, **fields})
