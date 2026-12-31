"""Unit and integration tests for the 10-table campaign schema and Group 1 APIs."""

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from api import campaign_models  # noqa: F401 - register all 10 tables
from api.database import get_db
from api.models import Base
from api.routers import campaigns, master_plans

EXPECTED_TABLES = {
    "master_plans",
    "campaigns",
    "campaign_ads",
    "campaign_casts",
    "lead_points",
    "audiences",
    "audience_members",
    "leads",
    "lead_social_accounts",
    "lead_feedbacks",
}


def _make_client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        future=True,
    )

    @event.listens_for(engine, "connect")
    def _enable_fk(dbapi_conn, _conn_record):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)

    app = FastAPI()
    app.include_router(master_plans.router)
    app.include_router(campaigns.router)

    def _override_db():
        with TestingSession() as db:
            yield db

    app.dependency_overrides[get_db] = _override_db
    return TestClient(app)


def test_all_ten_tables_registered_on_metadata():
    missing = EXPECTED_TABLES - set(Base.metadata.tables.keys())
    assert not missing, f"Missing SQLAlchemy tables: {missing}"


def test_master_plan_crud_and_pre_create_kinds():
    client = _make_client()

    create_res = client.post(
        "/v1/master-plans",
        json={
            "name": "Kế hoạch tuyển sinh 2027",
            "goal": "Thu 1200 lead",
            "status": "draft",
            "from_date": "2027-01-01",
            "to_date": "2027-08-31",
            "lead_target": 1200,
            "budget_vnd": 60_000_000,
            "pre_create_kinds": ["social", "ads"],
        },
    )
    assert create_res.status_code == 201, create_res.text
    plan = create_res.json()
    plan_id = plan["id"]
    assert plan["campaigns_count"] == 2
    assert plan["allocated_budget_vnd"] == 60_000_000
    assert len(plan["campaigns"]) == 2

    # Update status to active
    patch_res = client.patch(f"/v1/master-plans/{plan_id}", json={"status": "active"})
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "active"

    # List filter
    list_res = client.get("/v1/master-plans", params={"status": "active"})
    assert list_res.status_code == 200
    assert len(list_res.json()) == 1

    # Delete cascades child campaigns
    del_res = client.delete(f"/v1/master-plans/{plan_id}")
    assert del_res.status_code == 200
    assert client.get(f"/v1/master-plans/{plan_id}").status_code == 404
    assert client.get("/v1/campaigns", params={"plan_id": plan_id}).json() == []


def test_campaign_nested_ads_casts_lead_points_and_live_aggregates():
    client = _make_client()

    plan_id = client.post(
        "/v1/master-plans",
        json={
            "name": "Open Day 2027",
            "from_date": "2027-01-01",
            "to_date": "2027-02-28",
            "lead_target": 200,
            "budget_vnd": 30_000_000,
        },
    ).json()["id"]

    camp = client.post(
        "/v1/campaigns",
        json={
            "plan_id": plan_id,
            "kind": "ads",
            "name": "Quảng cáo Open Day",
            "from_date": "2027-01-01",
            "to_date": "2027-01-31",
            "target": 100,
            "budget_vnd": 20_000_000,
            "channels": ["fb", "gg"],
        },
    ).json()
    camp_id = camp["id"]

    # Toggle campaign
    toggled = client.post(f"/v1/campaigns/{camp_id}/toggle").json()
    assert toggled["is_active"] is False

    # Create Ad & check live spend aggregation on plan & campaign
    ad = client.post(
        f"/v1/campaigns/{camp_id}/ads",
        json={
            "name": "Form tư vấn CNTT",
            "ch": "fb",
            "target_type": "sim",
            "daily_budget_vnd": 500_000,
            "spend_vnd": 6_900_000,
            "impressions": 152400,
            "clicks": 2310,
            "leads_count": 21,
            "max_cpl_vnd": 400_000,
            "from_date": "2027-01-01",
            "to_date": "2027-01-31",
        },
    ).json()
    ad_id = ad["id"]

    assert client.post(f"/v1/campaigns/{camp_id}/ads/{ad_id}/toggle").json()["status"] == "pause"
    assert client.get(f"/v1/campaigns/{camp_id}").json()["spent_vnd"] == 6_900_000
    assert client.get(f"/v1/master-plans/{plan_id}").json()["spent_vnd"] == 6_900_000

    # Create Cast
    cast = client.post(
        f"/v1/campaigns/{camp_id}/casts",
        json={
            "name": "Nhắc lịch Open Day",
            "ch": "email",
            "kind": "qc",
            "subject": "Hẹn gặp em tại Open Day",
            "scheduled_at": "2027-01-10T09:00",
        },
    ).json()
    assert client.patch(f"/v1/campaigns/{camp_id}/casts/{cast['id']}", json={"status": "sent", "sent_count": 120}).json()["sent_count"] == 120

    # Batch create Lead Points & increment
    pts = client.post(
        f"/v1/campaigns/{camp_id}/lead-points",
        json=[
            {"type": "qr", "name": "QR sảnh A", "school_id": "gd", "school_name": "THPT Gia Định"},
            {"type": "landing", "name": "Trang đăng ký Open Day"},
        ],
    ).json()
    assert len(pts) == 2
    inc = client.post(f"/v1/campaigns/{camp_id}/lead-points/{pts[0]['id']}/increment?views=5&leads=2").json()
    assert inc["views_count"] == 5
    assert inc["leads_count"] == 2
