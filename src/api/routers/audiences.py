"""Audiences CRUD API supporting dynamic Smart CRM rules and static external lists."""

from datetime import datetime, timezone
from typing import Any, Literal
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..campaign_models import (
    AudienceMemberModel,
    AudienceModel,
    CampaignAdModel,
    CampaignCastModel,
    LeadModel,
)
from ..database import get_db

router = APIRouter(prefix="/v1/audiences", tags=["Audiences"])

AudienceSourceLiteral = Literal["Smart CRM", "Nhập ngoài"]
ChannelLiteral = Literal["email", "zalo", "sms"]
CastKindLiteral = Literal["qc", "dv"]


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class AudienceMemberCreateRequest(BaseModel):
    lead_id: str | None = None
    name: str = Field(min_length=1, max_length=300)
    phone: str | None = None
    email: str | None = None
    mkt_consent: bool = True
    dnc: bool = False


class AudienceMemberResponse(BaseModel):
    id: str
    aud_id: str
    lead_id: str | None = None
    name: str
    phone: str | None = None
    email: str | None = None
    mkt_consent: bool
    dnc: bool
    source_type: Literal["member", "crm"] = "member"


class AudienceCreateRequest(BaseModel):
    org_id: str = "gdu"
    name: str = Field(min_length=1, max_length=300)
    description: str = ""
    source: AudienceSourceLiteral = "Smart CRM"
    rule: dict[str, Any] | None = None
    members: list[AudienceMemberCreateRequest] = Field(default_factory=list)


class AudienceUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=300)
    description: str | None = None
    rule: dict[str, Any] | None = None


class AudienceResponse(BaseModel):
    id: str
    org_id: str
    name: str
    description: str
    source: str
    rule: dict[str, Any] | None = None
    total_count: int = 0
    email_count: int = 0
    phone_count: int = 0
    mkt_consent_count: int = 0
    in_use_campaigns_count: int = 0
    created_at: str
    updated_at: str


class AudienceDetailResponse(AudienceResponse):
    members: list[AudienceMemberResponse] = Field(default_factory=list)


class AudienceReachResponse(BaseModel):
    aud_id: str
    ch: str
    kind: str
    total: int
    deliverable: int
    excluded: dict[str, int]


def _require_audience(db: Session, aud_id: str) -> AudienceModel:
    aud = db.get(AudienceModel, aud_id)
    if not aud:
        raise HTTPException(status_code=404, detail="Audience not found")
    return aud


def _resolve_audience_people(db: Session, aud: AudienceModel) -> list[AudienceMemberResponse]:
    static_rows = (
        db.execute(
            select(AudienceMemberModel)
            .where(AudienceMemberModel.aud_id == aud.id)
            .order_by(AudienceMemberModel.created_at.asc())
        )
        .scalars()
        .all()
    )
    resolved: list[AudienceMemberResponse] = [
        AudienceMemberResponse(
            id=m.id,
            aud_id=m.aud_id,
            lead_id=m.lead_id,
            name=m.name,
            phone=m.phone,
            email=m.email,
            mkt_consent=m.mkt_consent,
            dnc=m.dnc,
            source_type="member",
        )
        for m in static_rows
    ]

    if aud.source == "Smart CRM":
        seen_lead_ids = {m.lead_id for m in static_rows if m.lead_id}
        stmt = select(LeadModel).where(LeadModel.org_id == aud.org_id)
        rule = aud.rule or {}
        progs = rule.get("progs") or []
        provs = rule.get("provs") or []
        stages = rule.get("stages") or []
        if progs:
            stmt = stmt.where(LeadModel.program.in_(progs))
        if provs:
            stmt = stmt.where(LeadModel.province.in_(provs))
        if stages:
            stmt = stmt.where(LeadModel.crm_stage.in_(stages))
        stmt = stmt.order_by(LeadModel.created_at.desc())
        lead_rows = db.execute(stmt).scalars().all()
        for ld in lead_rows:
            if ld.id in seen_lead_ids:
                continue
            seen_lead_ids.add(ld.id)
            resolved.append(
                AudienceMemberResponse(
                    id=ld.id,
                    aud_id=aud.id,
                    lead_id=ld.id,
                    name=ld.name,
                    phone=ld.phone or None,
                    email=ld.email,
                    mkt_consent=ld.consent_mkt,
                    dnc=False,
                    source_type="crm",
                )
            )
    return resolved


def _count_in_use_campaigns(db: Session, aud_id: str) -> int:
    ad_camps = set(
        db.execute(select(CampaignAdModel.camp_id).where(CampaignAdModel.aud_id == aud_id)).scalars().all()
    )
    cast_camps = set(
        db.execute(select(CampaignCastModel.camp_id).where(CampaignCastModel.aud_id == aud_id)).scalars().all()
    )
    return len(ad_camps | cast_camps)


def _to_response(db: Session, aud: AudienceModel, people: list[AudienceMemberResponse] | None = None) -> AudienceResponse:
    rows = people if people is not None else _resolve_audience_people(db, aud)
    return AudienceResponse(
        id=aud.id,
        org_id=aud.org_id,
        name=aud.name,
        description=aud.description,
        source=aud.source,
        rule=aud.rule,
        total_count=len(rows),
        email_count=sum(1 for p in rows if (p.email or "").strip()),
        phone_count=sum(1 for p in rows if (p.phone or "").strip()),
        mkt_consent_count=sum(1 for p in rows if p.mkt_consent and not p.dnc),
        in_use_campaigns_count=_count_in_use_campaigns(db, aud.id),
        created_at=aud.created_at,
        updated_at=aud.updated_at,
    )


def _compute_reach(
    people: list[AudienceMemberResponse],
    ch: ChannelLiteral,
    kind: CastKindLiteral,
) -> tuple[int, dict[str, int]]:
    deliverable = 0
    no_consent = 0
    no_channel = 0
    dnc = 0
    for p in people:
        if kind == "qc" and p.dnc:
            dnc += 1
            continue
        if kind == "qc" and not p.mkt_consent:
            no_consent += 1
            continue
        has_ch = bool((p.email or "").strip()) if ch == "email" else bool((p.phone or "").strip())
        if not has_ch:
            no_channel += 1
            continue
        deliverable += 1
    return deliverable, {"no_consent": no_consent, "no_channel": no_channel, "dnc": dnc}


@router.get("", response_model=list[AudienceResponse])
def list_audiences(
    org_id: str = Query(default="gdu"),
    source: AudienceSourceLiteral | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[AudienceResponse]:
    stmt = select(AudienceModel).where(AudienceModel.org_id == org_id)
    if source:
        stmt = stmt.where(AudienceModel.source == source)
    if q and q.strip():
        stmt = stmt.where(AudienceModel.name.ilike(f"%{q.strip()}%"))
    stmt = stmt.order_by(AudienceModel.updated_at.desc())
    rows = db.execute(stmt).scalars().all()
    return [_to_response(db, r) for r in rows]


@router.post("", response_model=AudienceDetailResponse, status_code=status.HTTP_201_CREATED)
def create_audience(
    payload: AudienceCreateRequest,
    db: Session = Depends(get_db),
) -> AudienceDetailResponse:
    now = _now_iso()
    aud = AudienceModel(
        id=f"aud_{uuid.uuid4().hex[:10]}",
        org_id=payload.org_id,
        name=payload.name.strip(),
        description=payload.description.strip(),
        source=payload.source,
        rule=payload.rule,
        created_at=now,
        updated_at=now,
    )
    db.add(aud)
    db.flush()

    for m in payload.members:
        db.add(
            AudienceMemberModel(
                id=f"am_{uuid.uuid4().hex[:10]}",
                aud_id=aud.id,
                lead_id=m.lead_id,
                name=m.name.strip(),
                phone=m.phone.strip() if m.phone else None,
                email=m.email.strip() if m.email else None,
                mkt_consent=m.mkt_consent,
                dnc=m.dnc,
                created_at=now,
            )
        )

    db.commit()
    db.refresh(aud)
    people = _resolve_audience_people(db, aud)
    base = _to_response(db, aud, people)
    return AudienceDetailResponse(**base.model_dump(), members=people)


@router.get("/{aud_id}", response_model=AudienceDetailResponse)
def get_audience(aud_id: str, db: Session = Depends(get_db)) -> AudienceDetailResponse:
    aud = _require_audience(db, aud_id)
    people = _resolve_audience_people(db, aud)
    base = _to_response(db, aud, people)
    return AudienceDetailResponse(**base.model_dump(), members=people)


@router.patch("/{aud_id}", response_model=AudienceResponse)
def update_audience(
    aud_id: str,
    payload: AudienceUpdateRequest,
    db: Session = Depends(get_db),
) -> AudienceResponse:
    aud = _require_audience(db, aud_id)
    for key, value in payload.model_dump(exclude_unset=True).items():
        if isinstance(value, str):
            value = value.strip()
        setattr(aud, key, value)
    aud.updated_at = _now_iso()
    db.commit()
    db.refresh(aud)
    return _to_response(db, aud)


@router.post("/{aud_id}/duplicate", response_model=AudienceDetailResponse, status_code=status.HTTP_201_CREATED)
def duplicate_audience(aud_id: str, db: Session = Depends(get_db)) -> AudienceDetailResponse:
    orig = _require_audience(db, aud_id)
    now = _now_iso()
    clone = AudienceModel(
        id=f"aud_{uuid.uuid4().hex[:10]}",
        org_id=orig.org_id,
        name=f"{orig.name} (bản sao)",
        description=orig.description,
        source=orig.source,
        rule=dict(orig.rule) if orig.rule is not None else None,
        created_at=now,
        updated_at=now,
    )
    db.add(clone)
    db.flush()

    orig_members = (
        db.execute(select(AudienceMemberModel).where(AudienceMemberModel.aud_id == orig.id))
        .scalars()
        .all()
    )
    for m in orig_members:
        db.add(
            AudienceMemberModel(
                id=f"am_{uuid.uuid4().hex[:10]}",
                aud_id=clone.id,
                lead_id=m.lead_id,
                name=m.name,
                phone=m.phone,
                email=m.email,
                mkt_consent=m.mkt_consent,
                dnc=m.dnc,
                created_at=now,
            )
        )

    db.commit()
    db.refresh(clone)
    people = _resolve_audience_people(db, clone)
    base = _to_response(db, clone, people)
    return AudienceDetailResponse(**base.model_dump(), members=people)


@router.delete("/{aud_id}")
def delete_audience(aud_id: str, db: Session = Depends(get_db)) -> dict[str, bool | str]:
    aud = _require_audience(db, aud_id)
    db.delete(aud)
    db.commit()
    return {"deleted": True, "id": aud_id}


@router.post("/{aud_id}/members", response_model=list[AudienceMemberResponse], status_code=status.HTTP_201_CREATED)
def add_audience_members(
    aud_id: str,
    payload: AudienceMemberCreateRequest | list[AudienceMemberCreateRequest],
    db: Session = Depends(get_db),
) -> list[AudienceMemberResponse]:
    aud = _require_audience(db, aud_id)
    items = payload if isinstance(payload, list) else [payload]
    now = _now_iso()
    created: list[AudienceMemberModel] = []
    for m in items:
        row = AudienceMemberModel(
            id=f"am_{uuid.uuid4().hex[:10]}",
            aud_id=aud.id,
            lead_id=m.lead_id,
            name=m.name.strip(),
            phone=m.phone.strip() if m.phone else None,
            email=m.email.strip() if m.email else None,
            mkt_consent=m.mkt_consent,
            dnc=m.dnc,
            created_at=now,
        )
        db.add(row)
        created.append(row)
    aud.updated_at = now
    db.commit()
    return [
        AudienceMemberResponse(
            id=r.id,
            aud_id=r.aud_id,
            lead_id=r.lead_id,
            name=r.name,
            phone=r.phone,
            email=r.email,
            mkt_consent=r.mkt_consent,
            dnc=r.dnc,
            source_type="member",
        )
        for r in created
    ]


@router.delete("/{aud_id}/members/{member_id}")
def remove_audience_member(
    aud_id: str,
    member_id: str,
    db: Session = Depends(get_db),
) -> dict[str, bool | str]:
    row = db.get(AudienceMemberModel, member_id)
    if not row or row.aud_id != aud_id:
        raise HTTPException(status_code=404, detail="Audience member not found")
    db.delete(row)
    db.commit()
    return {"deleted": True, "id": member_id}


@router.get("/{aud_id}/preview-reach", response_model=AudienceReachResponse)
def preview_audience_reach(
    aud_id: str,
    ch: ChannelLiteral = Query(default="email"),
    kind: CastKindLiteral = Query(default="qc"),
    db: Session = Depends(get_db),
) -> AudienceReachResponse:
    aud = _require_audience(db, aud_id)
    people = _resolve_audience_people(db, aud)
    deliverable, excluded = _compute_reach(people, ch, kind)
    return AudienceReachResponse(
        aud_id=aud.id,
        ch=ch,
        kind=kind,
        total=len(people),
        deliverable=deliverable,
        excluded=excluded,
    )
