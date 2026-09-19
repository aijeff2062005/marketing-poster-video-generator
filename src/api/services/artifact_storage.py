import hashlib
import mimetypes
import os
import shutil
import threading
import uuid
from dataclasses import dataclass
from pathlib import Path
from contextlib import suppress

from minio.error import S3Error

from ..config import LOCAL_SCRATCH_ROOT, MINIO_BUCKET_NAME
from ..service_clients import get_minio_client

def _sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


@dataclass(frozen=True)
class StoredArtifact:
    storage_backend: str
    storage_key: str
    filename: str
    content_type: str | None
    size_bytes: int
    checksum_sha256: str


@dataclass
class ArtifactStream:
    storage_key: str
    filename: str
    content_type: str
    size_bytes: int | None
    response: object
    offset: int = 0
    length: int | None = None


class MinioArtifactStorage:
    def __init__(self) -> None:
        self.client = get_minio_client()
        self.bucket_name = MINIO_BUCKET_NAME
        self.scratch_root = LOCAL_SCRATCH_ROOT
        self.scratch_root.mkdir(parents=True, exist_ok=True)
        self._materialize_lock = threading.Lock()

    def upload_dir(self, session_id: str, storage_namespace: str) -> Path:
        path = self.project_root(storage_namespace, session_id) / "uploads"
        path.mkdir(parents=True, exist_ok=True)
        return path

    def cache_path(self, storage_namespace: str, session_id: str, artifact: str, filename: str) -> Path:
        path = self.project_root(storage_namespace, session_id) / "cache" / artifact / filename
        path.parent.mkdir(parents=True, exist_ok=True)
        return path

    def stage_dir(self, storage_namespace: str, session_id: str, run_id: str, stage: str) -> Path:
        path = self.project_root(storage_namespace, session_id) / "runtime" / "runs" / run_id / stage
        path.mkdir(parents=True, exist_ok=True)
        return path

    def review_dir(self, storage_namespace: str, session_id: str) -> Path:
        path = self.project_root(storage_namespace, session_id) / "runtime" / "review"
        path.mkdir(parents=True, exist_ok=True)
        return path

    def project_root(self, storage_namespace: str, session_id: str) -> Path:
        path = self.scratch_root / "namespaces" / storage_namespace / "projects" / session_id
        path.mkdir(parents=True, exist_ok=True)
        return path

    def store_file(
        self,
        *,
        storage_namespace: str,
        session_id: str,
        artifact: str,
        source_path: Path,
        content_type: str | None = None,
        run_id: str | None = None,
        stage: str | None = None,
    ) -> StoredArtifact:
        resolved = source_path.resolve()
        if not resolved.exists():
            raise FileNotFoundError(f"Artifact source file not found: {resolved}")
        checksum = _sha256_file(resolved)
        storage_key = self._object_key(storage_namespace, session_id, artifact, resolved.name)
        self.client.fput_object(
            self.bucket_name,
            storage_key,
            str(resolved),
            content_type=content_type or "application/octet-stream",
        )
        stat = resolved.stat()
        return StoredArtifact(
            storage_backend="minio",
            storage_key=storage_key,
            filename=resolved.name,
            content_type=content_type,
            size_bytes=stat.st_size,
            checksum_sha256=checksum,
        )

    def materialize_file(
        self,
        *,
        storage_namespace: str,
        session_id: str,
        artifact: str,
        storage_key: str,
        filename: str | None = None,
        target_dir: Path | None = None,
    ) -> Path | None:
        if not storage_key:
            return None
        cache_name = self._materialized_name(artifact, filename)
        if target_dir is None:
            target = self.cache_path(storage_namespace, session_id, artifact, cache_name)
        else:
            target_dir.mkdir(parents=True, exist_ok=True)
            target = target_dir / cache_name
        with self._materialize_lock:
            try:
                stat = self.stat_object(storage_key)
            except S3Error as exc:
                if exc.code in {"NoSuchKey", "NoSuchObject"}:
                    return None
                raise
            if target.exists():
                local_stat = target.stat()
                remote_mtime = stat.last_modified.timestamp() if getattr(stat, "last_modified", None) else None
                if (
                    local_stat.st_size == getattr(stat, "size", local_stat.st_size)
                    and remote_mtime is not None
                    and abs(local_stat.st_mtime - remote_mtime) < 1
                ):
                    return target
                target.unlink(missing_ok=True)
            tmp_target = target.with_name(f"{target.name}.tmp.{uuid.uuid4().hex}")
            target.parent.mkdir(parents=True, exist_ok=True)
            response = self.client.get_object(self.bucket_name, storage_key)
            try:
                with tmp_target.open("wb") as handle:
                    for chunk in response.stream(1024 * 1024):
                        handle.write(chunk)
            finally:
                response.close()
                response.release_conn()
            tmp_target.replace(target)
            remote_mtime = stat.last_modified.timestamp() if getattr(stat, "last_modified", None) else None
            if remote_mtime is not None:
                os.utime(target, (remote_mtime, remote_mtime))
        return target if target.exists() else None

    def open_file_stream(
        self,
        *,
        storage_key: str,
        filename: str | None = None,
        content_type: str | None = None,
        size_bytes: int | None = None,
        offset: int = 0,
        length: int | None = None,
    ) -> ArtifactStream:
        stat = self.stat_object(storage_key)
        effective_size = size_bytes if size_bytes is not None else stat.size
        response = self.client.get_object(self.bucket_name, storage_key, offset=offset, length=length)
        guessed_type = content_type or mimetypes.guess_type(filename or storage_key)[0] or "application/octet-stream"
        return ArtifactStream(
            storage_key=storage_key,
            filename=filename or Path(storage_key).name,
            content_type=guessed_type,
            size_bytes=effective_size,
            response=response,
            offset=offset,
            length=length,
        )

    def object_exists(self, storage_key: str) -> bool:
        if not storage_key:
            return False
        try:
            self.stat_object(storage_key)
            return True
        except S3Error as exc:
            if exc.code in {"NoSuchKey", "NoSuchObject"}:
                return False
            raise

    def stat_object(self, storage_key: str):
        return self.client.stat_object(self.bucket_name, storage_key)

    def delete_project(self, storage_namespace: str, session_id: str) -> None:
        for prefix in ("private", "public", "tmp"):
            self._delete_prefix(f"{prefix}/namespaces/{storage_namespace}/projects/{session_id}/")
        self.cleanup_path(self.scratch_root / "namespaces" / storage_namespace / "projects" / session_id)

    def clear_tmp_project(self, storage_namespace: str, session_id: str) -> None:
        root = self.project_root(storage_namespace, session_id)
        for name in ("runtime", "outputs"):
            self.cleanup_path(root / name)

    @staticmethod
    def _materialized_name(artifact: str, filename: str | None) -> str:
        return f"{artifact}{Path(filename or artifact).suffix}"

    @staticmethod
    def _object_key(storage_namespace: str, session_id: str, artifact: str, filename: str) -> str:
        prefix = "public" if artifact in {"final-video", "poster-image", "course-thumbnail-image"} else "private" if artifact in {"source-video", "subtitle", "script-manifest", "plan", "course-thumbnail-template"} or artifact.startswith("poster-reference-") else "tmp"
        return f"{prefix}/namespaces/{storage_namespace}/projects/{session_id}/artifacts/{artifact}{Path(filename).suffix}"

    def cleanup_path(self, path: Path | None) -> None:
        if path is None:
            return
        resolved = path.resolve()
        if not resolved.exists():
            return
        if resolved.is_dir():
            if self._is_within_scratch(resolved):
                shutil.rmtree(resolved, ignore_errors=True)
            return
        if self._is_within_scratch(resolved):
            resolved.unlink(missing_ok=True)
            self._prune_empty_parents(resolved.parent)

    def _prune_empty_parents(self, path: Path) -> None:
        root = self.scratch_root.resolve()
        current = path.resolve()
        while current != root and self._is_within_scratch(current):
            try:
                current.rmdir()
            except OSError:
                return
            current = current.parent

    def _is_within_scratch(self, path: Path) -> bool:
        return path.resolve().is_relative_to(self.scratch_root.resolve())

    def _delete_prefix(self, prefix: str) -> None:
        for item in self.client.list_objects(self.bucket_name, prefix=prefix, recursive=True):
            with suppress(Exception):
                self.client.remove_object(self.bucket_name, item.object_name)
