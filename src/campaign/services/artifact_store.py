import json
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from campaign.core.config import settings


class ArtifactNotFoundError(LookupError):
    pass


class ArtifactStore:
    """Persistent SQLite store for generated content and template drafts."""

    _initialized_paths: set[str] = set()

    def __init__(self, database_path: str | None = None) -> None:
        self.database_path = database_path or settings.artifact_db_path
        self.init_db()

    def _resolved_path(self) -> Path:
        return Path(self.database_path).resolve()

    def init_db(self) -> None:
        """Create schema and enable WAL mode once per database file path."""
        path = self._resolved_path()
        key = str(path)
        if key in self._initialized_paths and path.exists():
            return
        path.parent.mkdir(parents=True, exist_ok=True)
        connection = sqlite3.connect(path, timeout=10)
        try:
            connection.execute("PRAGMA journal_mode = WAL")
            connection.execute("PRAGMA busy_timeout = 10000")
            connection.execute("PRAGMA foreign_keys = ON")
            connection.executescript(
                """
                CREATE TABLE IF NOT EXISTS content_generations (
                    content_id TEXT PRIMARY KEY,
                    format TEXT NOT NULL,
                    content_json TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS design_drafts (
                    design_id TEXT PRIMARY KEY,
                    content_id TEXT NOT NULL REFERENCES content_generations(content_id),
                    format TEXT NOT NULL,
                    plan_json TEXT NOT NULL,
                    html TEXT NOT NULL,
                    preview_token TEXT NOT NULL,
                    provider TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_design_drafts_content_id
                    ON design_drafts(content_id);
                """
            )
            connection.commit()
            self._initialized_paths.add(key)
        finally:
            connection.close()

    @contextmanager
    def _connection(self):
        self.init_db()
        path = self._resolved_path()
        connection = sqlite3.connect(path, timeout=10)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA busy_timeout = 10000")
        connection.execute("PRAGMA foreign_keys = ON")
        try:
            yield connection
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    @staticmethod
    def _now() -> str:
        return datetime.now(timezone.utc).isoformat()

    def save_content(
        self, content_id: str, format: str, content: dict[str, Any]
    ) -> None:
        with self._connection() as connection:
            connection.execute(
                "INSERT INTO content_generations VALUES (?, ?, ?, ?)",
                (
                    content_id,
                    format,
                    json.dumps(content, ensure_ascii=False),
                    self._now(),
                ),
            )

    def get_content(self, content_id: str) -> tuple[str, dict[str, Any]]:
        with self._connection() as connection:
            row = connection.execute(
                "SELECT format, content_json FROM content_generations WHERE content_id = ?",
                (content_id,),
            ).fetchone()
        if row is None:
            raise ArtifactNotFoundError("Content generation ID was not found")
        return row["format"], json.loads(row["content_json"])

    def save_design(
        self,
        *,
        design_id: str,
        content_id: str,
        format: str,
        plan: dict[str, Any],
        html: str,
        provider: str,
        preview_token: str | None = None,
    ) -> str:
        preview_token = preview_token or secrets.token_urlsafe(24)
        with self._connection() as connection:
            connection.execute(
                "INSERT INTO design_drafts VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    design_id,
                    content_id,
                    format,
                    json.dumps(plan, ensure_ascii=False),
                    html,
                    preview_token,
                    provider,
                    self._now(),
                ),
            )
        return preview_token

    def list_recent_designs(
        self,
        content_id: str,
        format: str,
        limit: int = 5,
    ) -> list[dict[str, Any]]:
        """Return recent parsed plan dicts for the same content_id and format."""
        safe_limit = max(1, min(int(limit), 20))
        with self._connection() as connection:
            rows = connection.execute(
                """SELECT plan_json
                   FROM design_drafts
                   WHERE content_id = ? AND format = ?
                   ORDER BY created_at DESC, rowid DESC
                   LIMIT ?""",
                (content_id, format, safe_limit),
            ).fetchall()
        plans: list[dict[str, Any]] = []
        for row in rows:
            try:
                parsed = json.loads(row["plan_json"])
            except (TypeError, ValueError):
                continue
            if isinstance(parsed, dict):
                plans.append(parsed)
        return plans

    def list_recent_designs_by_format(
        self,
        format: str,
        limit: int = 5,
    ) -> list[dict[str, Any]]:
        """Return recent parsed plan dicts for the given format across all content_ids."""
        safe_limit = max(1, min(int(limit), 20))
        with self._connection() as connection:
            rows = connection.execute(
                """SELECT plan_json
                   FROM design_drafts
                   WHERE format = ?
                   ORDER BY created_at DESC, rowid DESC
                   LIMIT ?""",
                (format, safe_limit),
            ).fetchall()
        plans: list[dict[str, Any]] = []
        for row in rows:
            try:
                parsed = json.loads(row["plan_json"])
            except (TypeError, ValueError):
                continue
            if isinstance(parsed, dict):
                plans.append(parsed)
        return plans

    def get_design(self, design_id: str, preview_token: str) -> dict[str, Any]:
        with self._connection() as connection:
            row = connection.execute(
                """SELECT format, html, preview_token
                   FROM design_drafts WHERE design_id = ?""",
                (design_id,),
            ).fetchone()
        if row is None or not secrets.compare_digest(
            row["preview_token"], preview_token
        ):
            raise ArtifactNotFoundError("Design preview was not found")
        return {"format": row["format"], "html": row["html"]}

    def get_design_for_pdf(self, design_id: str) -> dict[str, Any]:
        with self._connection() as connection:
            row = connection.execute(
                "SELECT format, html FROM design_drafts WHERE design_id = ?",
                (design_id,),
            ).fetchone()
        if row is None:
            raise ArtifactNotFoundError("Design draft was not found")
        return {"format": row["format"], "html": row["html"]}

    def cleanup_expired(self, max_age_days: int = 30) -> int:
        """Delete design drafts and orphaned content older than max_age_days."""
        cutoff = (datetime.now(timezone.utc) - timedelta(days=max_age_days)).isoformat()
        with self._connection() as connection:
            cursor = connection.execute(
                "DELETE FROM design_drafts WHERE created_at < ?",
                (cutoff,),
            )
            deleted = cursor.rowcount
            cursor = connection.execute(
                """DELETE FROM content_generations
                   WHERE created_at < ?
                     AND content_id NOT IN (SELECT content_id FROM design_drafts)""",
                (cutoff,),
            )
            deleted += cursor.rowcount
        return deleted
