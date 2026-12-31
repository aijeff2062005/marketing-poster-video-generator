"""Master Plans CRUD API backed by PostgreSQL with live computed aggregates."""

from datetime import datetime, timezone
from typing import Literal
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..campaign_models import CampaignAdModel, CampaignModel, LeadModel, MasterPlanModel
from ..database import get_db

router = APIRouter(prefix="/v1/master-plans", tags=["Master Plans"])

PlanStatusLiteral = Literal["draft", "active", "paused", "done"]
CampaignKindLiteral = Literal["social", "ads", "cast", "lead"]

_KIND_DEFAULTS: dict[str, tuple[str, str, list[str]]] = {
    "social": ("Organic Social", "Đăng bài tự nhiên trên các mạng xã hội của trường", ["fb", "ig"]),
    "ads": ("Paid Media", "Quảng cáo trả phí, đo theo chi phí mỗi lead", ["fb", "ig"]),
    "cast": ("Direct Marketing", "Gửi email, Zalo, SMS trực tiếp tới tệp đối tượng", ["zalo"]),
    "lead": ("Web & Event", "Landing page, form web và QR tại sự kiện, trường THPT", ["fb"]),
}


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class MasterPlanCreateRequest(BaseModel):
    org_id: str = "gdu"
    name: str = Field(min_length=1, max_length=300)
    goal: str = ""
    status: PlanStatusLiteral = "draft"
    from_date: str = Field(min_length=1)
    to_date: str = Field(min_length=1)
    lead_target: int = Field(default=0, ge=0)
    budget_vnd: int = Field(default=0, ge=0)
    owner_name: str = "Nguyễn Thu Hà"
    pre_create_kinds: list[CampaignKindLiteral] = Field(default_factory=list)


class MasterPlanUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=300)
    goal: str | None = None
    status: PlanStatusLiteral | None = None
    from_date: str | None = None
    to_date: str | None = None
    lead_target: int | None = Field(default=None, ge=0)
    budget_vnd: int | None = Field(default=None, ge=0)
    owner_name: str | None = None


class MasterPlanCampaignSummary(BaseModel):
    id: str
    kind: str
    name: str
    is_active: bool
    target: int
    budget_vnd: int
    from_date: str
    to_date: str


class MasterPlanResponse(BaseModel):
    id: str
    org_id: str
    name: str
    goal: str
    status: str
    from_date: str
    to_date: str
    lead_target: int
    budget_vnd: int
    owner_name: str
    campaigns_count: int = 0
    allocated_budget_vnd: int = 0
    leads_count: int = 0
    spent_vnd: int = 0
    created_at: str
    updated_at: str


class MasterPlanDetailResponse(MasterPlanResponse):
    campaigns: list[MasterPlanCampaignSummary] = Field(default_factory=list)


def _compute_plan_aggregates(db: Session, plan_ids: list[str]) -> dict[str, dict[str, int]]:
    if not plan_ids:
        return {}
    result = {
        pid: {"campaigns_count": 0, "allocated_budget_vnd": 0, "leads_count": 0, "spent_vnd": 0}
        for pid in plan_ids
    }

    camp_rows = db.execute(
        select(
            CampaignModel.plan_id,
            func.count(CampaignModel.id),
            func.coalesce(func.sum(CampaignModel.budget_vnd), 0),
        )
        .where(CampaignModel.plan_id.in_(plan_ids))
        .group_by(CampaignModel.plan_id)
    ).all()
    for pid, cnt, alloc in camp_rows:
        result[pid]["campaigns_count"] = int(cnt or 0)
        result[pid]["allocated_budget_vnd"] = int(alloc or 0)

    lead_rows = db.execute(
        select(CampaignModel.plan_id, func.count(LeadModel.id))
        .join(LeadModel, LeadModel.camp_id == CampaignModel.id)
        .where(CampaignModel.plan_id.in_(plan_ids))
        .group_by(CampaignModel.plan_id)
    ).all()
    for pid, cnt in lead_rows:
        result[pid]["leads_count"] = int(cnt or 0)

    spend_rows = db.execute(
        select(CampaignModel.plan_id, func.coalesce(func.sum(CampaignAdModel.spend_vnd), 0))
        .join(CampaignAdModel, CampaignAdModel.camp_id == CampaignModel.id)
        .where(CampaignModel.plan_id.in_(plan_ids))
        .group_by(CampaignModel.plan_id)
    ).all()
    for pid, spent in spend_rows:
        result[pid]["spent_vnd"] = int(spent or 0)

    return result


def _to_response(row: MasterPlanModel, agg: dict[str, int]) -> MasterPlanResponse:
    return MasterPlanResponse(
        id=row.id,
        org_id=row.org_id,
        name=row.name,
        goal=row.goal,
        status=row.status,
        from_date=row.from_date,
        to_date=row.to_date,
        lead_target=row.lead_target,
        budget_vnd=row.budget_vnd,
        owner_name=row.owner_name,
        campaigns_count=agg["campaigns_count"],
        allocated_budget_vnd=agg["allocated_budget_vnd"],
        leads_count=agg["leads_count"],
        spent_vnd=agg["spent_vnd"],
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


@router.get("", response_model=list[MasterPlanResponse])
def list_master_plans(
    org_id: str = Query(default="gdu"),
    plan_status: PlanStatusLiteral | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
) -> list[MasterPlanResponse]:
    stmt = select(MasterPlanModel).where(MasterPlanModel.org_id == org_id)
    if plan_status:
        stmt = stmt.where(MasterPlanModel.status == plan_status)
    stmt = stmt.order_by(MasterPlanModel.updated_at.desc())
    rows = db.execute(stmt).scalars().all()
    aggs = _compute_plan_aggregates(db, [r.id for r in rows])
    return [_to_response(r, aggs[r.id]) for r in rows]


@router.post("", response_model=MasterPlanDetailResponse, status_code=status.HTTP_201_CREATED)
def create_master_plan(
    payload: MasterPlanCreateRequest,
    db: Session = Depends(get_db),
) -> MasterPlanDetailResponse:
    now = _now_iso()
    plan = MasterPlanModel(
        id=f"mp_{uuid.uuid4().hex[:10]}",
        org_id=payload.org_id,
        name=payload.name.strip(),
        goal=payload.goal.strip(),
        status=payload.status,
        from_date=payload.from_date,
        to_date=payload.to_date,
        lead_target=payload.lead_target,
        budget_vnd=payload.budget_vnd,
        owner_name=payload.owner_name.strip() or "Nguyễn Thu Hà",
        created_at=now,
        updated_at=now,
    )
    db.add(plan)
    db.flush()

    created_camps: list[CampaignModel] = []
    if payload.pre_create_kinds:
        per_target = max(10, round(payload.lead_target / len(payload.pre_create_kinds))) if payload.lead_target else 0
        for kind in payload.pre_create_kinds:
            label, desc, channels = _KIND_DEFAULTS[kind]
            camp = CampaignModel(
                id=f"c_{uuid.uuid4().hex[:10]}",
                org_id=payload.org_id,
                plan_id=plan.id,
                kind=kind,
                name=f"{label} - {plan.name}",
                description=desc,
                topic="Tuyển sinh",
                audience_label="Học sinh lớp 12",
                from_date=payload.from_date,
                to_date=payload.to_date,
                target=per_target,
                budget_vnd=payload.budget_vnd if kind == "ads" else 0,
                is_active=False,
                owner_name=plan.owner_name,
                channels=channels,
                created_at=now,
                updated_at=now,
            )
            db.add(camp)
            created_camps.append(camp)

    db.commit()
    db.refresh(plan)
    aggs = _compute_plan_aggregates(db, [plan.id])
    base = _to_response(plan, aggs[plan.id])
    return MasterPlanDetailResponse(
        **base.model_dump(),
        campaigns=[
            MasterPlanCampaignSummary(
                id=c.id,
                kind=c.kind,
                name=c.name,
                is_active=c.is_active,
                target=c.target,
                budget_vnd=c.budget_vnd,
                from_date=c.from_date,
                to_date=c.to_date,
            )
            for c in created_camps
        ],
    )


@router.get("/{plan_id}", response_model=MasterPlanDetailResponse)
def get_master_plan(plan_id: str, db: Session = Depends(get_db)) -> MasterPlanDetailResponse:
    plan = db.get(MasterPlanModel, plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail="Master Plan not found")
    aggs = _compute_plan_aggregates(db, [plan.id])
    camps = (
        db.execute(
            select(CampaignModel)
            .where(CampaignModel.plan_id == plan_id)
            .order_by(CampaignModel.created_at.asc())
        )
        .scalars()
        .all()
    )
    base = _to_response(plan, aggs[plan.id])
    return MasterPlanDetailResponse(
        **base.model_dump(),
        campaigns=[
            MasterPlanCampaignSummary(
                id=c.id,
                kind=c.kind,
                name=c.name,
                is_active=c.is_active,
                target=c.target,
                budget_vnd=c.budget_vnd,
                from_date=c.from_date,
                to_date=c.to_date,
            )
            for c in camps
        ],
    )


@router.patch("/{plan_id}", response_model=MasterPlanResponse)
def update_master_plan(
    plan_id: str,
    payload: MasterPlanUpdateRequest,
    db: Session = Depends(get_db),
) -> MasterPlanResponse:
    plan = db.get(MasterPlanModel, plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail="Master Plan not found")
    updates = payload.model_dump(exclude_unset=True)
    for key, value in updates.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(plan, key, value)
    plan.updated_at = _now_iso()
    db.commit()
    db.refresh(plan)
    aggs = _compute_plan_aggregates(db, [plan.id])
    return _to_response(plan, aggs[plan.id])


@router.delete("/{plan_id}")
def delete_master_plan(plan_id: str, db: Session = Depends(get_db)) -> dict[str, bool | str]:
    plan = db.get(MasterPlanModel, plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail="Master Plan not found")
    db.delete(plan)
    db.commit()
    return {"deleted": True, "id": plan_id}
