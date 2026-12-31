"""Leads CRUD API with phone deduplication, CSV import, CRM push, merge, and sentiment feedback."""

import csv
from datetime import datetime, timezone
import io
import re
from typing import Literal
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..campaign_models import LeadFeedbackModel, LeadModel, LeadSocialAccountModel
from ..database import get_db

router = APIRouter(prefix="/v1/leads", tags=["Leads"])

SentimentLiteral = Literal["pos", "neu", "neg"]

_POS_WORDS = [
    "thích",
    "tuyệt",
    "quan tâm",
    "đăng ký",
    "cảm ơn",
    "hay",
    "rất tốt",
    "ok",
    "học bổng",
    "tư vấn",
    "đồng ý",
]
_NEG_WORDS = [
    "đắt",
    "cao quá",
    "không thích",
    "phiền",
    "hủy",
    "tệ",
    "chậm",
    "spam",
    "không quan tâm",
    "lỗi",
]


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _normalize_phone(phone: str | None) -> str:
    return re.sub(r"\D", "", phone or "")


def _detect_sentiment(text: str) -> tuple[SentimentLiteral, list[str]]:
    low = (text or "").lower()
    pos_hits = [w for w in _POS_WORDS if w in low]
    neg_hits = [w for w in _NEG_WORDS if w in low]
    if len(neg_hits) > len(pos_hits):
        return "neg", neg_hits
    if len(pos_hits) > len(neg_hits):
        return "pos", pos_hits
    return "neu", []


def _find_duplicate_lead(db: Session, lead: LeadModel) -> LeadModel | None:
    if not lead.phone_normalized:
        return None
    stmt = (
        select(LeadModel)
        .where(
            LeadModel.org_id == lead.org_id,
            LeadModel.phone_normalized == lead.phone_normalized,
            LeadModel.id != lead.id,
        )
        .order_by(LeadModel.created_at.asc())
        .limit(1)
    )
    return db.execute(stmt).scalar_one_or_none()


def _why_not_crm(db: Session, lead: LeadModel) -> tuple[str, str | None]:
    if not lead.phone_normalized:
        return "Thiếu số điện thoại", None
    if not lead.consent_consult:
        return "Chưa có đồng ý", None
    dup = _find_duplicate_lead(db, lead)
    if dup:
        return "Trùng số điện thoại", dup.id
    return "", None


class LeadSocialAccountInput(BaseModel):
    platform: str
    account_name: str
    via: str = "Bình luận"
    post_title: str | None = None


class LeadSocialAccountResponse(LeadSocialAccountInput):
    id: str
    created_at: str


class LeadFeedbackCreateRequest(BaseModel):
    via: str = "Điện thoại"
    platform: str | None = None
    text: str = Field(min_length=1, max_length=1000)


class LeadFeedbackUpdateRequest(BaseModel):
    sentiment: SentimentLiteral


class LeadFeedbackResponse(BaseModel):
    id: str
    via: str
    platform: str | None = None
    text: str
    sentiment: str
    sentiment_edited: bool
    keywords: list[str] = Field(default_factory=list)
    created_at: str


class LeadCreateRequest(BaseModel):
    org_id: str = "gdu"
    camp_id: str | None = None
    lead_point_id: str | None = None
    source: str = "Form"
    from_ch: str | None = None
    from_title: str | None = None
    name: str = Field(min_length=1, max_length=300)
    phone: str = ""
    email: str | None = None
    province: str | None = None
    program: str = ""
    consent_consult: bool = True
    consent_mkt: bool = False
    crm_synced: bool = False
    crm_external_id: str | None = None
    crm_stage: str = "Mới"
    social_accounts: list[LeadSocialAccountInput] = Field(default_factory=list)
    feedbacks: list[LeadFeedbackCreateRequest] = Field(default_factory=list)


class LeadUpdateRequest(BaseModel):
    camp_id: str | None = None
    name: str | None = Field(default=None, min_length=1, max_length=300)
    phone: str | None = None
    email: str | None = None
    province: str | None = None
    program: str | None = None
    consent_consult: bool | None = None
    consent_mkt: bool | None = None
    crm_stage: str | None = None
    crm_external_id: str | None = None


class LeadImportCsvRequest(BaseModel):
    org_id: str = "gdu"
    camp_id: str | None = None
    csv_text: str = Field(min_length=1)
    consent_consult: bool = True
    consent_mkt: bool = False


class LeadImportCsvResponse(BaseModel):
    ok: int
    dup: int
    bad: int
    created_ids: list[str]


class LeadResponse(BaseModel):
    id: str
    org_id: str
    camp_id: str | None = None
    lead_point_id: str | None = None
    source: str
    from_ch: str | None = None
    from_title: str | None = None
    name: str
    phone: str
    phone_normalized: str
    email: str | None = None
    province: str | None = None
    program: str
    consent_consult: bool
    consent_mkt: bool
    consent_at: str | None = None
    crm_synced: bool
    crm_external_id: str | None = None
    crm_stage: str
    latest_sentiment: str = "none"
    duplicate_of_id: str | None = None
    crm_block_reason: str = ""
    social_accounts: list[LeadSocialAccountResponse] = Field(default_factory=list)
    feedbacks: list[LeadFeedbackResponse] = Field(default_factory=list)
    created_at: str
    updated_at: str


def _build_lead_response(db: Session, lead: LeadModel) -> LeadResponse:
    socials = (
        db.execute(
            select(LeadSocialAccountModel)
            .where(LeadSocialAccountModel.lead_id == lead.id)
            .order_by(LeadSocialAccountModel.created_at.asc())
        )
        .scalars()
        .all()
    )
    fbs = (
        db.execute(
            select(LeadFeedbackModel)
            .where(LeadFeedbackModel.lead_id == lead.id)
            .order_by(LeadFeedbackModel.created_at.desc())
        )
        .scalars()
        .all()
    )
    latest_sentiment = fbs[0].sentiment if fbs else "none"
    reason, dup_id = _why_not_crm(db, lead)
    return LeadResponse(
        id=lead.id,
        org_id=lead.org_id,
        camp_id=lead.camp_id,
        lead_point_id=lead.lead_point_id,
        source=lead.source,
        from_ch=lead.from_ch,
        from_title=lead.from_title,
        name=lead.name,
        phone=lead.phone,
        phone_normalized=lead.phone_normalized,
        email=lead.email,
        province=lead.province,
        program=lead.program,
        consent_consult=lead.consent_consult,
        consent_mkt=lead.consent_mkt,
        consent_at=lead.consent_at,
        crm_synced=lead.crm_synced,
        crm_external_id=lead.crm_external_id,
        crm_stage=lead.crm_stage,
        latest_sentiment=latest_sentiment,
        duplicate_of_id=dup_id,
        crm_block_reason="" if lead.crm_synced else reason,
        social_accounts=[
            LeadSocialAccountResponse(
                id=s.id,
                platform=s.platform,
                account_name=s.account_name,
                via=s.via,
                post_title=s.post_title,
                created_at=s.created_at,
            )
            for s in socials
        ],
        feedbacks=[
            LeadFeedbackResponse(
                id=f.id,
                via=f.via,
                platform=f.platform,
                text=f.text,
                sentiment=f.sentiment,
                sentiment_edited=f.sentiment_edited,
                keywords=f.keywords or [],
                created_at=f.created_at,
            )
            for f in fbs
        ],
        created_at=lead.created_at,
        updated_at=lead.updated_at,
    )


def _require_lead(db: Session, lead_id: str) -> LeadModel:
    lead = db.get(LeadModel, lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    return lead


@router.get("", response_model=list[LeadResponse])
def list_leads(
    org_id: str = Query(default="gdu"),
    camp_id: str | None = Query(default=None),
    source: str | None = Query(default=None),
    from_title: str | None = Query(default=None),
    crm_synced: bool | None = Query(default=None),
    sentiment: Literal["pos", "neu", "neg", "none"] | None = Query(default=None),
    q: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> list[LeadResponse]:
    stmt = select(LeadModel).where(LeadModel.org_id == org_id)
    if camp_id:
        stmt = stmt.where(LeadModel.camp_id == camp_id)
    if source:
        stmt = stmt.where(LeadModel.source == source)
    if from_title:
        stmt = stmt.where(LeadModel.from_title == from_title)
    if crm_synced is not None:
        stmt = stmt.where(LeadModel.crm_synced == crm_synced)
    stmt = stmt.order_by(LeadModel.created_at.desc())
    rows = db.execute(stmt).scalars().all()

    items = [_build_lead_response(db, r) for r in rows]
    if sentiment:
        items = [x for x in items if x.latest_sentiment == sentiment]
    if q and q.strip():
        q_low = q.strip().lower()
        q_digits = _normalize_phone(q_low)
        items = [
            x
            for x in items
            if q_low in x.name.lower()
            or (q_digits and q_digits in x.phone_normalized)
            or q_low in (x.email or "").lower()
            or any(q_low in s.account_name.lower() for s in x.social_accounts)
        ]
    return items[offset : offset + limit]


@router.post("/import-csv", response_model=LeadImportCsvResponse, status_code=status.HTTP_201_CREATED)
def import_leads_csv(
    payload: LeadImportCsvRequest,
    db: Session = Depends(get_db),
) -> LeadImportCsvResponse:
    existing_phones = {
        p
        for p in db.execute(
            select(LeadModel.phone_normalized).where(
                LeadModel.org_id == payload.org_id,
                LeadModel.phone_normalized != "",
            )
        )
        .scalars()
        .all()
    }
    reader = csv.reader(io.StringIO(payload.csv_text.strip()))
    ok = 0
    dup = 0
    bad = 0
    created_ids: list[str] = []
    now = _now_iso()

    for idx, row in enumerate(reader):
        if not row or all(not c.strip() for c in row):
            continue
        if idx == 0 and any(h in row[0].lower() for h in ("họ tên", "ho ten", "name")):
            continue
        name = row[0].strip() if len(row) > 0 else ""
        phone = row[1].strip() if len(row) > 1 else ""
        prog = row[2].strip() if len(row) > 2 else ""
        email = row[3].strip() if len(row) > 3 else None
        norm = _normalize_phone(phone)
        if not name or not norm:
            bad += 1
            continue
        if norm in existing_phones:
            dup += 1
            continue
        existing_phones.add(norm)
        lead_id = f"L_{uuid.uuid4().hex[:8]}"
        db.add(
            LeadModel(
                id=lead_id,
                org_id=payload.org_id,
                camp_id=payload.camp_id,
                source="Nhập file",
                name=name,
                phone=phone,
                phone_normalized=norm,
                email=email or None,
                program=prog,
                consent_consult=payload.consent_consult,
                consent_mkt=payload.consent_mkt,
                consent_at=now if payload.consent_consult else None,
                crm_synced=False,
                crm_stage="Mới",
                created_at=now,
                updated_at=now,
            )
        )
        created_ids.append(lead_id)
        ok += 1

    db.commit()
    return LeadImportCsvResponse(ok=ok, dup=dup, bad=bad, created_ids=created_ids)


@router.post("", response_model=LeadResponse, status_code=status.HTTP_201_CREATED)
def create_lead(payload: LeadCreateRequest, db: Session = Depends(get_db)) -> LeadResponse:
    now = _now_iso()
    norm = _normalize_phone(payload.phone)
    lead = LeadModel(
        id=f"L_{uuid.uuid4().hex[:8]}",
        org_id=payload.org_id,
        camp_id=payload.camp_id,
        lead_point_id=payload.lead_point_id,
        source=payload.source,
        from_ch=payload.from_ch,
        from_title=payload.from_title,
        name=payload.name.strip(),
        phone=payload.phone.strip(),
        phone_normalized=norm,
        email=payload.email.strip() if payload.email else None,
        province=payload.province.strip() if payload.province else None,
        program=payload.program.strip(),
        consent_consult=payload.consent_consult,
        consent_mkt=payload.consent_mkt,
        consent_at=now if payload.consent_consult else None,
        crm_synced=payload.crm_synced,
        crm_external_id=payload.crm_external_id,
        crm_stage=payload.crm_stage,
        created_at=now,
        updated_at=now,
    )
    db.add(lead)
    db.flush()

    for s in payload.social_accounts:
        db.add(
            LeadSocialAccountModel(
                id=f"ls_{uuid.uuid4().hex[:10]}",
                lead_id=lead.id,
                platform=s.platform,
                account_name=s.account_name,
                via=s.via,
                post_title=s.post_title,
                created_at=now,
            )
        )
    for fb in payload.feedbacks:
        sent, kw = _detect_sentiment(fb.text)
        db.add(
            LeadFeedbackModel(
                id=f"fb_{uuid.uuid4().hex[:10]}",
                lead_id=lead.id,
                via=fb.via,
                platform=fb.platform,
                text=fb.text.strip(),
                sentiment=sent,
                sentiment_edited=False,
                keywords=kw,
                created_at=now,
            )
        )

    db.commit()
    db.refresh(lead)
    return _build_lead_response(db, lead)


@router.get("/{lead_id}", response_model=LeadResponse)
def get_lead(lead_id: str, db: Session = Depends(get_db)) -> LeadResponse:
    lead = _require_lead(db, lead_id)
    return _build_lead_response(db, lead)


@router.patch("/{lead_id}", response_model=LeadResponse)
def update_lead(
    lead_id: str,
    payload: LeadUpdateRequest,
    db: Session = Depends(get_db),
) -> LeadResponse:
    lead = _require_lead(db, lead_id)
    updates = payload.model_dump(exclude_unset=True)
    if "phone" in updates:
        updates["phone"] = (updates["phone"] or "").strip()
        lead.phone_normalized = _normalize_phone(updates["phone"])
    if updates.get("consent_consult") and not lead.consent_at:
        lead.consent_at = _now_iso()
    for key, value in updates.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(lead, key, value)
    lead.updated_at = _now_iso()
    db.commit()
    db.refresh(lead)
    return _build_lead_response(db, lead)


@router.post("/{lead_id}/push-crm", response_model=LeadResponse)
def push_lead_to_crm(lead_id: str, db: Session = Depends(get_db)) -> LeadResponse:
    lead = _require_lead(db, lead_id)
    if lead.crm_synced:
        return _build_lead_response(db, lead)
    reason, _dup = _why_not_crm(db, lead)
    if reason:
        raise HTTPException(status_code=400, detail=f"Chưa chuyển được sang Smart CRM: {reason}")
    lead.crm_synced = True
    if not lead.crm_external_id:
        lead.crm_external_id = f"crm_{lead.id}"
    if not lead.crm_stage:
        lead.crm_stage = "Mới"
    lead.updated_at = _now_iso()
    db.commit()
    db.refresh(lead)
    return _build_lead_response(db, lead)


@router.post("/{lead_id}/merge", response_model=LeadResponse)
def merge_duplicate_lead(lead_id: str, db: Session = Depends(get_db)) -> LeadResponse:
    dup_lead = _require_lead(db, lead_id)
    target = _find_duplicate_lead(db, dup_lead)
    if not target:
        raise HTTPException(status_code=404, detail="No duplicate lead found with matching phone number")

    # Preserve email and marketing consent on the target lead
    if not target.email and dup_lead.email:
        target.email = dup_lead.email
    if dup_lead.consent_mkt:
        target.consent_mkt = True
    if dup_lead.consent_consult and not target.consent_consult:
        target.consent_consult = True
        target.consent_at = target.consent_at or dup_lead.consent_at

    # Move social accounts & feedbacks onto target lead
    for s in (
        db.execute(select(LeadSocialAccountModel).where(LeadSocialAccountModel.lead_id == dup_lead.id))
        .scalars()
        .all()
    ):
        s.lead_id = target.id
    for fb in (
        db.execute(select(LeadFeedbackModel).where(LeadFeedbackModel.lead_id == dup_lead.id))
        .scalars()
        .all()
    ):
        fb.lead_id = target.id

    target.updated_at = _now_iso()
    db.delete(dup_lead)
    db.commit()
    db.refresh(target)
    return _build_lead_response(db, target)


@router.post("/{lead_id}/feedbacks", response_model=LeadFeedbackResponse, status_code=status.HTTP_201_CREATED)
def add_lead_feedback(
    lead_id: str,
    payload: LeadFeedbackCreateRequest,
    db: Session = Depends(get_db),
) -> LeadFeedbackResponse:
    lead = _require_lead(db, lead_id)
    now = _now_iso()
    sentiment, keywords = _detect_sentiment(payload.text)
    fb = LeadFeedbackModel(
        id=f"fb_{uuid.uuid4().hex[:10]}",
        lead_id=lead.id,
        via=payload.via,
        platform=payload.platform,
        text=payload.text.strip(),
        sentiment=sentiment,
        sentiment_edited=False,
        keywords=keywords,
        created_at=now,
    )
    db.add(fb)
    lead.updated_at = now
    db.commit()
    db.refresh(fb)
    return LeadFeedbackResponse(
        id=fb.id,
        via=fb.via,
        platform=fb.platform,
        text=fb.text,
        sentiment=fb.sentiment,
        sentiment_edited=fb.sentiment_edited,
        keywords=fb.keywords or [],
        created_at=fb.created_at,
    )


@router.patch("/{lead_id}/feedbacks/{fb_id}", response_model=LeadFeedbackResponse)
def update_lead_feedback_sentiment(
    lead_id: str,
    fb_id: str,
    payload: LeadFeedbackUpdateRequest,
    db: Session = Depends(get_db),
) -> LeadFeedbackResponse:
    fb = db.get(LeadFeedbackModel, fb_id)
    if not fb or fb.lead_id != lead_id:
        raise HTTPException(status_code=404, detail="Feedback not found")
    fb.sentiment = payload.sentiment
    fb.sentiment_edited = True
    db.commit()
    db.refresh(fb)
    return LeadFeedbackResponse(
        id=fb.id,
        via=fb.via,
        platform=fb.platform,
        text=fb.text,
        sentiment=fb.sentiment,
        sentiment_edited=fb.sentiment_edited,
        keywords=fb.keywords or [],
        created_at=fb.created_at,
    )


@router.delete("/{lead_id}")
def delete_lead(lead_id: str, db: Session = Depends(get_db)) -> dict[str, bool | str]:
    lead = _require_lead(db, lead_id)
    db.delete(lead)
    db.commit()
    return {"deleted": True, "id": lead_id}
