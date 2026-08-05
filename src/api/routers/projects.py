import json
from contextlib import suppress
from typing import NamedTuple

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, field_validator

from ..dependencies import get_project_pipeline_service, get_project_service, get_session_store

router = APIRouter(tags=["Video"])


class ByteRange(NamedTuple):
    start: int
    end: int


def _parse_range_header(value: str, size: int) -> ByteRange | None:
    raw = (value or "").strip()
    if not raw.startswith("bytes="):
        return None
    try:
        start_raw, end_raw = raw[6:].split("-", 1)
        if not start_raw:
            suffix = int(end_raw)
            if suffix <= 0:
                return None
            start = max(size - suffix, 0)
            end = size - 1
            return ByteRange(start, end)
        start = int(start_raw)
        end = int(end_raw) if end_raw else size - 1
    except ValueError:
        return None
    if start < 0 or end < start or start >= size:
        return None
    return ByteRange(start, min(end, size - 1))


class RenameProjectRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        from ..services.project_registry import normalize_project_title

        try:
            return normalize_project_title(value)
        except ValueError as exc:
            raise ValueError(str(exc)) from exc


class CreateRunRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    action: str = "initial"

    @field_validator("action")
    @classmethod
    def validate_action(cls, value: str) -> str:
        normalized = (value or "initial").strip().lower()
        if normalized not in {"initial", "continue"}:
            raise ValueError("action must be 'initial' or 'continue'.")
        return normalized


@router.get("/projects")
async def list_projects(
    request: Request,
    limit: int = 20,
    offset: int = 0,
    cursor: str | None = None,
    status: str | None = None,
    mode: str | None = None,
    execution_mode: str | None = None,
    service=Depends(get_project_service),
):
    return service.list_projects(
        request,
        limit=max(1, min(limit, 100)),
        offset=max(0, offset),
        cursor=cursor,
        status=status,
        mode=mode,
        execution_mode=execution_mode,
    )


@router.patch("/projects/{session_id}")
async def rename_project(
    session_id: str,
    payload: RenameProjectRequest,
    service=Depends(get_project_service),
):
    return service.rename_project(
        session_id,
        title=payload.title,
    )


@router.delete("/projects/{session_id}")
async def delete_project(
    session_id: str,
    service=Depends(get_project_service),
):
    return service.delete_project(session_id)


@router.get("/projects/{session_id}", name="get_project_session")
async def get_project_session(request: Request, session_id: str, service=Depends(get_project_service)):
    return service.get_project(request, session_id)


@router.get("/projects/{session_id}/files/{artifact}", name="get_project_artifact")
async def get_project_artifact(
    request: Request,
    session_id: str,
    artifact: str,
    download: bool = False,
    store=Depends(get_session_store),
):
    session = store.load(session_id)
    artifact_key = store.artifact_storage_key(session, artifact)
    if not artifact_key:
        raise HTTPException(status_code=404, detail="Project artifact not found.")
    artifact_meta = ((session.get("artifact_meta") or {}).get(store.artifact_key_name(artifact)) or {})
    stat = store.artifact_storage.stat_object(artifact_key)
    total_size = artifact_meta.get("size_bytes") or stat.size
    byte_range = _parse_range_header(request.headers.get("range", ""), total_size) if total_size is not None else None
    offset = byte_range.start if byte_range else 0
    length = (byte_range.end - byte_range.start + 1) if byte_range else None
    stream = store.artifact_storage.open_file_stream(
        storage_key=artifact_key,
        filename=artifact_meta.get("filename") or (session.get("artifact_files") or {}).get(store.artifact_key_name(artifact)),
        content_type=artifact_meta.get("content_type"),
        size_bytes=total_size,
        offset=offset,
        length=length,
    )

    def iterator():
        try:
            yield from stream.response.stream(1024 * 1024)
        finally:
            with suppress(Exception):
                stream.response.close()
            with suppress(Exception):
                stream.response.release_conn()

    headers = {"accept-ranges": "bytes"}
    if byte_range and stream.size_bytes is not None:
        headers["content-length"] = str(length)
        headers["content-range"] = f"bytes {byte_range.start}-{byte_range.end}/{stream.size_bytes}"
    elif stream.size_bytes is not None:
        headers["content-length"] = str(stream.size_bytes)
    if download:
        headers["content-disposition"] = f'attachment; filename="{stream.filename}"'
    return StreamingResponse(
        iterator(),
        media_type=stream.content_type,
        headers=headers,
        status_code=206 if byte_range else 200,
    )


@router.get("/projects/{session_id}/stream")
async def project_pipeline_stream(request: Request, session_id: str, service=Depends(get_project_pipeline_service)):
    return StreamingResponse(await service.stream(request, session_id), media_type="text/event-stream")


@router.post("/projects/{session_id}/draft")
async def save_project_draft(request: Request, session_id: str, service=Depends(get_project_service)):
    try:
        payload = await request.json()
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=400, detail=f"Invalid JSON body: {exc.msg}.") from exc
    return await service.save_draft(request, session_id, payload)


@router.post("/projects/{session_id}/continue", status_code=202)
async def continue_project_pipeline(request: Request, session_id: str, service=Depends(get_project_service)):
    return await service.continue_project(request, session_id)


@router.post("/projects/{session_id}/runs", status_code=202)
async def create_project_run(
    request: Request,
    session_id: str,
    payload: CreateRunRequest,
    service=Depends(get_project_service),
):
    return await service.create_run(
        request,
        session_id,
        action=payload.action,
    )
