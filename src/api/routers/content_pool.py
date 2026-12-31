"""Master Data Content Pool CRUD API backed by PostgreSQL."""

from datetime import datetime, timezone
from typing import Any, Literal
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import ContentPoolPost

router = APIRouter(prefix="/v1/content-pool", tags=["Content Pool"])

PlatformLiteral = Literal["fb", "ig", "tt", "yt", "li", "zalo"]
PoolStatusLiteral = Literal["ready", "archived"]


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class ContentPoolCreateRequest(BaseModel):
    org_id: str = "gdu"
    source_content_id: str | None = None
    platform: PlatformLiteral = "fb"
    post_type: str = "feed"
    title: str = Field(min_length=1, max_length=300)
    message: str = Field(min_length=1)
    media_url: str | None = None
    first_comment: str | None = None
    auto_utm: bool = True
    repeat_days: int = Field(default=0, ge=0, le=365)
    zalo_author: str | None = None
    zalo_cover_url: str | None = None
    content_expires_at: str | None = None
    status: PoolStatusLiteral = "ready"
    extra_payload: dict[str, Any] = Field(default_factory=dict)


class ContentPoolUpdateRequest(BaseModel):
    org_id: str | None = None
    source_content_id: str | None = None
    platform: PlatformLiteral | None = None
    post_type: str | None = None
    title: str | None = Field(default=None, min_length=1, max_length=300)
    message: str | None = Field(default=None, min_length=1)
    media_url: str | None = None
    first_comment: str | None = None
    auto_utm: bool | None = None
    repeat_days: int | None = Field(default=None, ge=0, le=365)
    zalo_author: str | None = None
    zalo_cover_url: str | None = None
    content_expires_at: str | None = None
    status: PoolStatusLiteral | None = None
    extra_payload: dict[str, Any] | None = None


class ContentPoolResponse(BaseModel):
    id: str
    org_id: str
    source_content_id: str | None = None
    platform: str
    post_type: str
    title: str
    message: str
    media_url: str | None = None
    first_comment: str | None = None
    auto_utm: bool
    repeat_days: int
    zalo_author: str | None = None
    zalo_cover_url: str | None = None
    content_expires_at: str | None = None
    status: str
    extra_payload: dict[str, Any] = Field(default_factory=dict)
    created_at: str
    updated_at: str


def _to_response(row: ContentPoolPost) -> ContentPoolResponse:
    return ContentPoolResponse(
        id=row.id,
        org_id=row.org_id,
        source_content_id=row.source_content_id,
        platform=row.platform,
        post_type=row.post_type,
        title=row.title,
        message=row.message,
        media_url=row.media_url,
        first_comment=row.first_comment,
        auto_utm=row.auto_utm,
        repeat_days=row.repeat_days,
        zalo_author=row.zalo_author,
        zalo_cover_url=row.zalo_cover_url,
        content_expires_at=row.content_expires_at,
        status=row.status,
        extra_payload=row.extra_payload or {},
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


@router.get("", response_model=list[ContentPoolResponse])
def list_content_pool(
    org_id: str = Query(default="gdu"),
    pool_status: str | None = Query(default="ready", alias="status"),
    platform: PlatformLiteral | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[ContentPoolResponse]:
    stmt = select(ContentPoolPost).where(ContentPoolPost.org_id == org_id)
    if pool_status:
        stmt = stmt.where(ContentPoolPost.status == pool_status)
    if platform:
        stmt = stmt.where(ContentPoolPost.platform == platform)
    stmt = stmt.order_by(ContentPoolPost.updated_at.desc())
    rows = db.execute(stmt).scalars().all()
    return [_to_response(row) for row in rows]


@router.get("/{pool_id}", response_model=ContentPoolResponse)
def get_content_pool_item(
    pool_id: str,
    db: Session = Depends(get_db),
) -> ContentPoolResponse:
    row = db.get(ContentPoolPost, pool_id)
    if not row:
        raise HTTPException(status_code=404, detail="Content pool item not found")
    return _to_response(row)


@router.post("", response_model=ContentPoolResponse, status_code=status.HTTP_201_CREATED)
def create_content_pool_item(
    body: ContentPoolCreateRequest,
    db: Session = Depends(get_db),
) -> ContentPoolResponse:
    now = _now_iso()
    row = ContentPoolPost(
        id=uuid.uuid4().hex[:12],
        org_id=body.org_id,
        source_content_id=body.source_content_id,
        platform=body.platform,
        post_type=body.post_type,
        title=body.title,
        message=body.message,
        media_url=body.media_url,
        first_comment=body.first_comment,
        auto_utm=body.auto_utm,
        repeat_days=body.repeat_days,
        zalo_author=body.zalo_author,
        zalo_cover_url=body.zalo_cover_url,
        content_expires_at=body.content_expires_at,
        status=body.status,
        extra_payload=body.extra_payload,
        created_at=now,
        updated_at=now,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _to_response(row)


@router.put("/{pool_id}", response_model=ContentPoolResponse)
def update_content_pool_item(
    pool_id: str,
    body: ContentPoolUpdateRequest,
    db: Session = Depends(get_db),
) -> ContentPoolResponse:
    row = db.get(ContentPoolPost, pool_id)
    if not row:
        raise HTTPException(status_code=404, detail="Content pool item not found")
    updates = body.model_dump(exclude_unset=True)
    for key, value in updates.items():
        if value is not None or key in {
            "source_content_id",
            "media_url",
            "first_comment",
            "zalo_author",
            "zalo_cover_url",
            "content_expires_at",
        }:
            setattr(row, key, value)
    row.updated_at = _now_iso()
    db.commit()
    db.refresh(row)
    return _to_response(row)


@router.delete("/{pool_id}")
def delete_content_pool_item(
    pool_id: str,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    row = db.get(ContentPoolPost, pool_id)
    if not row:
        raise HTTPException(status_code=404, detail="Content pool item not found")
    db.delete(row)
    db.commit()
    return {"deleted": True, "id": pool_id}
