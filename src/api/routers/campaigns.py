"""Campaigns CRUD API with nested Ads, Casts, and Lead Points sub-resources."""

from datetime import datetime, timezone
from typing import Any, Literal
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..campaign_models import (
    CampaignAdModel,
    CampaignCastModel,
    CampaignModel,
    LeadModel,
    LeadPointModel,
    MasterPlanModel,
)
from ..database import get_db

router = APIRouter(prefix="/v1/campaigns", tags=["Campaigns"])

CampaignKindLiteral = Literal["social", "ads", "cast", "lead"]
AdStatusLiteral = Literal["on", "pause", "auto", "review"]
AdTargetLiteral = Literal["sim", "area", "aud"]
CastChannelLiteral = Literal["email", "zalo", "sms"]
CastKindLiteral = Literal["qc", "dv"]
CastStatusLiteral = Literal["scheduled", "sent", "review"]
LeadPointTypeLiteral = Literal["qr", "web", "landing"]


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _require_campaign(db: Session, camp_id: str) -> CampaignModel:
    camp = db.get(CampaignModel, camp_id)
    if not camp:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return camp


# ===== Campaign schemas & helpers =====


class CampaignCreateRequest(BaseModel):
    org_id: str = "gdu"
    plan_id: str
    kind: CampaignKindLiteral = "social"
    name: str = Field(min_length=1, max_length=300)
    description: str = ""
    topic: str = "Tuyển sinh"
    audience_label: str = "Học sinh lớp 12"
    from_date: str = Field(min_length=1)
    to_date: str = Field(min_length=1)
    target: int = Field(default=0, ge=0)
    budget_vnd: int = Field(default=0, ge=0)
    is_active: bool = True
    owner_name: str = "Nguyễn Thu Hà"
    channels: list[str] = Field(default_factory=list)


class CampaignUpdateRequest(BaseModel):
    plan_id: str | None = None
    kind: CampaignKindLiteral | None = None
    name: str | None = Field(default=None, min_length=1, max_length=300)
    description: str | None = None
    topic: str | None = None
    audience_label: str | None = None
    from_date: str | None = None
    to_date: str | None = None
    target: int | None = Field(default=None, ge=0)
    budget_vnd: int | None = Field(default=None, ge=0)
    is_active: bool | None = None
    owner_name: str | None = None
    channels: list[str] | None = None


class CampaignResponse(BaseModel):
    id: str
    org_id: str
    plan_id: str
    kind: str
    name: str
    description: str
    topic: str
    audience_label: str
    from_date: str
    to_date: str
    target: int
    budget_vnd: int
    is_active: bool
    owner_name: str
    channels: list[str] = Field(default_factory=list)
    leads_count: int = 0
    spent_vnd: int = 0
    created_at: str
    updated_at: str


def _compute_campaign_aggs(db: Session, camp_ids: list[str]) -> dict[str, dict[str, int]]:
    if not camp_ids:
        return {}
    result = {cid: {"leads_count": 0, "spent_vnd": 0} for cid in camp_ids}

    lead_rows = db.execute(
        select(LeadModel.camp_id, func.count(LeadModel.id))
        .where(LeadModel.camp_id.in_(camp_ids))
        .group_by(LeadModel.camp_id)
    ).all()
    for cid, cnt in lead_rows:
        if cid in result:
            result[cid]["leads_count"] = int(cnt or 0)

    spend_rows = db.execute(
        select(CampaignAdModel.camp_id, func.coalesce(func.sum(CampaignAdModel.spend_vnd), 0))
        .where(CampaignAdModel.camp_id.in_(camp_ids))
        .group_by(CampaignAdModel.camp_id)
    ).all()
    for cid, spent in spend_rows:
        if cid in result:
            result[cid]["spent_vnd"] = int(spent or 0)

    return result


def _campaign_resp(row: CampaignModel, agg: dict[str, int]) -> CampaignResponse:
    return CampaignResponse(
        id=row.id,
        org_id=row.org_id,
        plan_id=row.plan_id,
        kind=row.kind,
        name=row.name,
        description=row.description,
        topic=row.topic,
        audience_label=row.audience_label,
        from_date=row.from_date,
        to_date=row.to_date,
        target=row.target,
        budget_vnd=row.budget_vnd,
        is_active=row.is_active,
        owner_name=row.owner_name,
        channels=row.channels or [],
        leads_count=agg["leads_count"],
        spent_vnd=agg["spent_vnd"],
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


# ===== Campaign routes =====


@router.get("", response_model=list[CampaignResponse])
def list_campaigns(
    org_id: str = Query(default="gdu"),
    plan_id: str | None = Query(default=None),
    kind: CampaignKindLiteral | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[CampaignResponse]:
    stmt = select(CampaignModel).where(CampaignModel.org_id == org_id)
    if plan_id:
        stmt = stmt.where(CampaignModel.plan_id == plan_id)
    if kind:
        stmt = stmt.where(CampaignModel.kind == kind)
    if is_active is not None:
        stmt = stmt.where(CampaignModel.is_active == is_active)
    if q and q.strip():
        stmt = stmt.where(CampaignModel.name.ilike(f"%{q.strip()}%"))
    stmt = stmt.order_by(CampaignModel.updated_at.desc())
    rows = db.execute(stmt).scalars().all()
    aggs = _compute_campaign_aggs(db, [r.id for r in rows])
    return [_campaign_resp(r, aggs[r.id]) for r in rows]


@router.post("", response_model=CampaignResponse, status_code=status.HTTP_201_CREATED)
def create_campaign(payload: CampaignCreateRequest, db: Session = Depends(get_db)) -> CampaignResponse:
    if not db.get(MasterPlanModel, payload.plan_id):
        raise HTTPException(status_code=404, detail="Parent Master Plan not found")
    now = _now_iso()
    row = CampaignModel(
        id=f"c_{uuid.uuid4().hex[:10]}",
        org_id=payload.org_id,
        plan_id=payload.plan_id,
        kind=payload.kind,
        name=payload.name.strip(),
        description=payload.description.strip(),
        topic=payload.topic.strip(),
        audience_label=payload.audience_label.strip(),
        from_date=payload.from_date,
        to_date=payload.to_date,
        target=payload.target,
        budget_vnd=payload.budget_vnd,
        is_active=payload.is_active,
        owner_name=payload.owner_name.strip() or "Nguyễn Thu Hà",
        channels=payload.channels,
        created_at=now,
        updated_at=now,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _campaign_resp(row, {"leads_count": 0, "spent_vnd": 0})


@router.get("/{camp_id}", response_model=CampaignResponse)
def get_campaign(camp_id: str, db: Session = Depends(get_db)) -> CampaignResponse:
    row = _require_campaign(db, camp_id)
    aggs = _compute_campaign_aggs(db, [row.id])
    return _campaign_resp(row, aggs[row.id])


@router.patch("/{camp_id}", response_model=CampaignResponse)
def update_campaign(
    camp_id: str,
    payload: CampaignUpdateRequest,
    db: Session = Depends(get_db),
) -> CampaignResponse:
    row = _require_campaign(db, camp_id)
    updates = payload.model_dump(exclude_unset=True)
    if "plan_id" in updates and not db.get(MasterPlanModel, updates["plan_id"]):
        raise HTTPException(status_code=404, detail="Parent Master Plan not found")
    for key, value in updates.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(row, key, value)
    row.updated_at = _now_iso()
    db.commit()
    db.refresh(row)
    aggs = _compute_campaign_aggs(db, [row.id])
    return _campaign_resp(row, aggs[row.id])


@router.post("/{camp_id}/toggle", response_model=CampaignResponse)
def toggle_campaign(camp_id: str, db: Session = Depends(get_db)) -> CampaignResponse:
    row = _require_campaign(db, camp_id)
    row.is_active = not row.is_active
    row.updated_at = _now_iso()
    db.commit()
    db.refresh(row)
    aggs = _compute_campaign_aggs(db, [row.id])
    return _campaign_resp(row, aggs[row.id])


@router.delete("/{camp_id}")
def delete_campaign(camp_id: str, db: Session = Depends(get_db)) -> dict[str, bool | str]:
    row = _require_campaign(db, camp_id)
    db.delete(row)
    db.commit()
    return {"deleted": True, "id": camp_id}


# ===== Sub-resource: Ads =====


class CampaignAdCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=300)
    ch: str = "fb"
    content_id: str | None = None
    aud_id: str | None = None
    target_type: AdTargetLiteral | None = None
    area: str | None = None
    daily_budget_vnd: int = Field(default=0, ge=0)
    spend_vnd: int = Field(default=0, ge=0)
    impressions: int = Field(default=0, ge=0)
    clicks: int = Field(default=0, ge=0)
    leads_count: int = Field(default=0, ge=0)
    max_cpl_vnd: int = Field(default=0, ge=0)
    auto_stop: bool = True
    from_date: str = Field(min_length=1)
    to_date: str = Field(min_length=1)
    status: AdStatusLiteral = "on"


class CampaignAdUpdateRequest(BaseModel):
    name: str | None = None
    ch: str | None = None
    content_id: str | None = None
    aud_id: str | None = None
    target_type: AdTargetLiteral | None = None
    area: str | None = None
    daily_budget_vnd: int | None = Field(default=None, ge=0)
    spend_vnd: int | None = Field(default=None, ge=0)
    impressions: int | None = Field(default=None, ge=0)
    clicks: int | None = Field(default=None, ge=0)
    leads_count: int | None = Field(default=None, ge=0)
    max_cpl_vnd: int | None = Field(default=None, ge=0)
    auto_stop: bool | None = None
    from_date: str | None = None
    to_date: str | None = None
    status: AdStatusLiteral | None = None


class CampaignAdResponse(BaseModel):
    id: str
    camp_id: str
    name: str
    ch: str
    content_id: str | None = None
    aud_id: str | None = None
    target_type: str | None = None
    area: str | None = None
    daily_budget_vnd: int
    spend_vnd: int
    impressions: int
    clicks: int
    leads_count: int
    max_cpl_vnd: int
    auto_stop: bool
    from_date: str
    to_date: str
    status: str
    created_at: str
    updated_at: str


def _ad_resp(row: CampaignAdModel) -> CampaignAdResponse:
    return CampaignAdResponse(
        id=row.id,
        camp_id=row.camp_id,
        name=row.name,
        ch=row.ch,
        content_id=row.content_id,
        aud_id=row.aud_id,
        target_type=row.target_type,
        area=row.area,
        daily_budget_vnd=row.daily_budget_vnd,
        spend_vnd=row.spend_vnd,
        impressions=row.impressions,
        clicks=row.clicks,
        leads_count=row.leads_count,
        max_cpl_vnd=row.max_cpl_vnd,
        auto_stop=row.auto_stop,
        from_date=row.from_date,
        to_date=row.to_date,
        status=row.status,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


@router.get("/{camp_id}/ads", response_model=list[CampaignAdResponse])
def list_campaign_ads(camp_id: str, db: Session = Depends(get_db)) -> list[CampaignAdResponse]:
    _require_campaign(db, camp_id)
    rows = (
        db.execute(
            select(CampaignAdModel)
            .where(CampaignAdModel.camp_id == camp_id)
            .order_by(CampaignAdModel.created_at.desc())
        )
        .scalars()
        .all()
    )
    return [_ad_resp(r) for r in rows]


@router.post("/{camp_id}/ads", response_model=CampaignAdResponse, status_code=status.HTTP_201_CREATED)
def create_campaign_ad(
    camp_id: str,
    payload: CampaignAdCreateRequest,
    db: Session = Depends(get_db),
) -> CampaignAdResponse:
    _require_campaign(db, camp_id)
    now = _now_iso()
    row = CampaignAdModel(
        id=f"ad_{uuid.uuid4().hex[:10]}",
        camp_id=camp_id,
        **payload.model_dump(),
        created_at=now,
        updated_at=now,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _ad_resp(row)


@router.patch("/{camp_id}/ads/{ad_id}", response_model=CampaignAdResponse)
def update_campaign_ad(
    camp_id: str,
    ad_id: str,
    payload: CampaignAdUpdateRequest,
    db: Session = Depends(get_db),
) -> CampaignAdResponse:
    row = db.get(CampaignAdModel, ad_id)
    if not row or row.camp_id != camp_id:
        raise HTTPException(status_code=404, detail="Ad not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(row, key, value)
    row.updated_at = _now_iso()
    db.commit()
    db.refresh(row)
    return _ad_resp(row)


@router.post("/{camp_id}/ads/{ad_id}/toggle", response_model=CampaignAdResponse)
def toggle_campaign_ad(camp_id: str, ad_id: str, db: Session = Depends(get_db)) -> CampaignAdResponse:
    row = db.get(CampaignAdModel, ad_id)
    if not row or row.camp_id != camp_id:
        raise HTTPException(status_code=404, detail="Ad not found")
    row.status = "pause" if row.status == "on" else "on"
    row.updated_at = _now_iso()
    db.commit()
    db.refresh(row)
    return _ad_resp(row)


@router.delete("/{camp_id}/ads/{ad_id}")
def delete_campaign_ad(camp_id: str, ad_id: str, db: Session = Depends(get_db)) -> dict[str, bool | str]:
    row = db.get(CampaignAdModel, ad_id)
    if not row or row.camp_id != camp_id:
        raise HTTPException(status_code=404, detail="Ad not found")
    db.delete(row)
    db.commit()
    return {"deleted": True, "id": ad_id}


# ===== Sub-resource: Casts (Direct Marketing) =====


class CampaignCastCreateRequest(BaseModel):
    aud_id: str | None = None
    content_id: str | None = None
    remote_broadcast_id: str | None = None
    ch: CastChannelLiteral = "email"
    kind: CastKindLiteral = "qc"
    name: str = Field(min_length=1, max_length=300)
    subject: str | None = None
    subject_b: str | None = None
    body_text: str | None = None
    attachments: list[dict[str, Any]] = Field(default_factory=list)
    scheduled_at: str = Field(min_length=1)
    status: CastStatusLiteral = "scheduled"
    sent_count: int = Field(default=0, ge=0)
    open_count: int = Field(default=0, ge=0)
    reply_count: int = Field(default=0, ge=0)
    failed_count: int = Field(default=0, ge=0)


class CampaignCastUpdateRequest(BaseModel):
    aud_id: str | None = None
    content_id: str | None = None
    remote_broadcast_id: str | None = None
    ch: CastChannelLiteral | None = None
    kind: CastKindLiteral | None = None
    name: str | None = None
    subject: str | None = None
    subject_b: str | None = None
    body_text: str | None = None
    attachments: list[dict[str, Any]] | None = None
    scheduled_at: str | None = None
    status: CastStatusLiteral | None = None
    sent_count: int | None = Field(default=None, ge=0)
    open_count: int | None = Field(default=None, ge=0)
    reply_count: int | None = Field(default=None, ge=0)
    failed_count: int | None = Field(default=None, ge=0)


class CampaignCastResponse(BaseModel):
    id: str
    camp_id: str
    aud_id: str | None = None
    content_id: str | None = None
    remote_broadcast_id: str | None = None
    ch: str
    kind: str
    name: str
    subject: str | None = None
    subject_b: str | None = None
    body_text: str | None = None
    attachments: list[dict[str, Any]] = Field(default_factory=list)
    scheduled_at: str
    status: str
    sent_count: int
    open_count: int
    reply_count: int
    failed_count: int
    created_at: str
    updated_at: str


def _cast_resp(row: CampaignCastModel) -> CampaignCastResponse:
    return CampaignCastResponse(
        id=row.id,
        camp_id=row.camp_id,
        aud_id=row.aud_id,
        content_id=row.content_id,
        remote_broadcast_id=row.remote_broadcast_id,
        ch=row.ch,
        kind=row.kind,
        name=row.name,
        subject=row.subject,
        subject_b=row.subject_b,
        body_text=row.body_text,
        attachments=row.attachments or [],
        scheduled_at=row.scheduled_at,
        status=row.status,
        sent_count=row.sent_count,
        open_count=row.open_count,
        reply_count=row.reply_count,
        failed_count=row.failed_count,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


@router.get("/{camp_id}/casts", response_model=list[CampaignCastResponse])
def list_campaign_casts(camp_id: str, db: Session = Depends(get_db)) -> list[CampaignCastResponse]:
    _require_campaign(db, camp_id)
    rows = (
        db.execute(
            select(CampaignCastModel)
            .where(CampaignCastModel.camp_id == camp_id)
            .order_by(CampaignCastModel.created_at.desc())
        )
        .scalars()
        .all()
    )
    return [_cast_resp(r) for r in rows]


@router.post("/{camp_id}/casts", response_model=CampaignCastResponse, status_code=status.HTTP_201_CREATED)
def create_campaign_cast(
    camp_id: str,
    payload: CampaignCastCreateRequest,
    db: Session = Depends(get_db),
) -> CampaignCastResponse:
    _require_campaign(db, camp_id)
    now = _now_iso()
    row = CampaignCastModel(
        id=f"cast_{uuid.uuid4().hex[:10]}",
        camp_id=camp_id,
        **payload.model_dump(),
        created_at=now,
        updated_at=now,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _cast_resp(row)


@router.patch("/{camp_id}/casts/{cast_id}", response_model=CampaignCastResponse)
def update_campaign_cast(
    camp_id: str,
    cast_id: str,
    payload: CampaignCastUpdateRequest,
    db: Session = Depends(get_db),
) -> CampaignCastResponse:
    row = db.get(CampaignCastModel, cast_id)
    if not row or row.camp_id != camp_id:
        raise HTTPException(status_code=404, detail="Cast not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(row, key, value)
    row.updated_at = _now_iso()
    db.commit()
    db.refresh(row)
    return _cast_resp(row)


@router.delete("/{camp_id}/casts/{cast_id}")
def delete_campaign_cast(camp_id: str, cast_id: str, db: Session = Depends(get_db)) -> dict[str, bool | str]:
    row = db.get(CampaignCastModel, cast_id)
    if not row or row.camp_id != camp_id:
        raise HTTPException(status_code=404, detail="Cast not found")
    db.delete(row)
    db.commit()
    return {"deleted": True, "id": cast_id}


# ===== Sub-resource: Lead Points (QR / Web / Landing) =====


class LeadPointCreateRequest(BaseModel):
    type: LeadPointTypeLiteral = "qr"
    name: str = Field(min_length=1, max_length=300)
    school_id: str | None = None
    school_name: str | None = None
    utm_url: str = ""
    views_count: int = Field(default=0, ge=0)
    leads_count: int = Field(default=0, ge=0)


class LeadPointResponse(BaseModel):
    id: str
    camp_id: str
    type: str
    name: str
    school_id: str | None = None
    school_name: str | None = None
    utm_url: str
    views_count: int
    leads_count: int
    created_at: str
    updated_at: str


def _pt_resp(row: LeadPointModel) -> LeadPointResponse:
    return LeadPointResponse(
        id=row.id,
        camp_id=row.camp_id,
        type=row.type,
        name=row.name,
        school_id=row.school_id,
        school_name=row.school_name,
        utm_url=row.utm_url,
        views_count=row.views_count,
        leads_count=row.leads_count,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


@router.get("/{camp_id}/lead-points", response_model=list[LeadPointResponse])
def list_lead_points(camp_id: str, db: Session = Depends(get_db)) -> list[LeadPointResponse]:
    _require_campaign(db, camp_id)
    rows = (
        db.execute(
            select(LeadPointModel)
            .where(LeadPointModel.camp_id == camp_id)
            .order_by(LeadPointModel.created_at.desc())
        )
        .scalars()
        .all()
    )
    return [_pt_resp(r) for r in rows]


@router.post("/{camp_id}/lead-points", response_model=list[LeadPointResponse], status_code=status.HTTP_201_CREATED)
def create_lead_points(
    camp_id: str,
    payload: LeadPointCreateRequest | list[LeadPointCreateRequest],
    db: Session = Depends(get_db),
) -> list[LeadPointResponse]:
    _require_campaign(db, camp_id)
    items = payload if isinstance(payload, list) else [payload]
    now = _now_iso()
    created: list[LeadPointModel] = []
    for item in items:
        row = LeadPointModel(
            id=f"pt_{uuid.uuid4().hex[:10]}",
            camp_id=camp_id,
            **item.model_dump(),
            created_at=now,
            updated_at=now,
        )
        db.add(row)
        created.append(row)
    db.commit()
    for row in created:
        db.refresh(row)
    return [_pt_resp(r) for r in created]


@router.post("/{camp_id}/lead-points/{pt_id}/increment", response_model=LeadPointResponse)
def increment_lead_point(
    camp_id: str,
    pt_id: str,
    views: int = Query(default=1, ge=0),
    leads: int = Query(default=1, ge=0),
    db: Session = Depends(get_db),
) -> LeadPointResponse:
    row = db.get(LeadPointModel, pt_id)
    if not row or row.camp_id != camp_id:
        raise HTTPException(status_code=404, detail="Lead point not found")
    row.views_count += views
    row.leads_count += leads
    row.updated_at = _now_iso()
    db.commit()
    db.refresh(row)
    return _pt_resp(row)


@router.delete("/{camp_id}/lead-points/{pt_id}")
def delete_lead_point(camp_id: str, pt_id: str, db: Session = Depends(get_db)) -> dict[str, bool | str]:
    row = db.get(LeadPointModel, pt_id)
    if not row or row.camp_id != camp_id:
        raise HTTPException(status_code=404, detail="Lead point not found")
    db.delete(row)
    db.commit()
    return {"deleted": True, "id": pt_id}
