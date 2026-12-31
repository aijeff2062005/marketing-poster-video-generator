"""Unit and integration tests for Group 2 APIs (/v1/audiences and /v1/leads)."""

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from api import campaign_models  # noqa: F401
from api.database import get_db
from api.models import Base
from api.routers import audiences, leads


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
    app.include_router(audiences.router)
    app.include_router(leads.router)

    def _override_db():
        with TestingSession() as db:
            yield db

    app.dependency_overrides[get_db] = _override_db
    return TestClient(app)


def test_audiences_crud_duplicate_and_reach():
    client = _make_client()

    # Seed two leads for dynamic Smart CRM audience
    client.post(
        "/v1/leads",
        json={
            "name": "Minh Anh",
            "phone": "0900 111 222",
            "email": "minhanh@example.com",
            "program": "Marketing",
            "province": "TP. Hồ Chí Minh",
            "consent_consult": True,
            "consent_mkt": True,
        },
    )
    client.post(
        "/v1/leads",
        json={
            "name": "Quốc Bảo",
            "phone": "0900 111 333",
            "program": "Marketing",
            "province": "TP. Hồ Chí Minh",
            "consent_consult": True,
            "consent_mkt": False,
        },
    )

    # Dynamic Smart CRM audience
    dyn = client.post(
        "/v1/audiences",
        json={
            "name": "HS12 Marketing HCM",
            "source": "Smart CRM",
            "rule": {"progs": ["Marketing"], "provs": ["TP. Hồ Chí Minh"]},
        },
    ).json()
    assert dyn["total_count"] == 2
    assert dyn["email_count"] == 1
    assert dyn["mkt_consent_count"] == 1

    reach_email = client.get(f"/v1/audiences/{dyn['id']}/preview-reach?ch=email&kind=qc").json()
    assert reach_email["total"] == 2
    assert reach_email["deliverable"] == 1
    assert reach_email["excluded"]["no_consent"] == 1

    # Static imported audience + add/remove members + duplicate
    static = client.post(
        "/v1/audiences",
        json={
            "name": "Danh sách THPT Gia Định",
            "source": "Nhập ngoài",
            "members": [{"name": "Lan Chi", "phone": "0901234567", "mkt_consent": True}],
        },
    ).json()
    assert static["total_count"] == 1

    added = client.post(
        f"/v1/audiences/{static['id']}/members",
        json=[{"name": "Tuấn Kiệt", "email": "tk@example.com", "mkt_consent": True}],
    ).json()
    assert len(added) == 1

    cloned = client.post(f"/v1/audiences/{static['id']}/duplicate").json()
    assert cloned["name"].endswith("(bản sao)")
    assert cloned["total_count"] == 2

    client.delete(f"/v1/audiences/{static['id']}/members/{added[0]['id']}")
    assert client.get(f"/v1/audiences/{static['id']}").json()["total_count"] == 1


def test_leads_dedup_merge_push_crm_import_and_feedback():
    client = _make_client()

    # Create lead without phone -> blocked from CRM push
    l_no_phone = client.post("/v1/leads", json={"name": "Chưa Có SĐT", "consent_consult": True}).json()
    assert l_no_phone["crm_block_reason"] == "Thiếu số điện thoại"
    assert client.post(f"/v1/leads/{l_no_phone['id']}/push-crm").status_code == 400

    # Create lead 1 and duplicate lead 2 with same normalized phone
    l1 = client.post(
        "/v1/leads",
        json={
            "name": "Nguyễn A",
            "phone": "0900 222 333",
            "program": "CNTT",
            "consent_consult": True,
            "consent_mkt": False,
        },
    ).json()
    l2 = client.post(
        "/v1/leads",
        json={
            "name": "Nguyễn A (trùng)",
            "phone": "0900-222-333",
            "email": "nguyena@example.com",
            "consent_consult": True,
            "consent_mkt": True,
            "social_accounts": [{"platform": "fb", "account_name": "Nguyen A FB", "via": "Bình luận"}],
        },
    ).json()
    assert l2["duplicate_of_id"] == l1["id"]

    # Add feedback on l2 and verify auto sentiment
    fb = client.post(
        f"/v1/leads/{l2['id']}/feedbacks",
        json={"via": "Zalo", "text": "Em rất quan tâm và muốn đăng ký tư vấn"},
    ).json()
    assert fb["sentiment"] == "pos"

    # Merge l2 into l1 -> preserves email, consent_mkt, social account, and feedback
    merged = client.post(f"/v1/leads/{l2['id']}/merge").json()
    assert merged["id"] == l1["id"]
    assert merged["email"] == "nguyena@example.com"
    assert merged["consent_mkt"] is True
    assert len(merged["social_accounts"]) == 1
    assert len(merged["feedbacks"]) == 1

    # Manual sentiment override
    edited_fb = client.patch(
        f"/v1/leads/{l1['id']}/feedbacks/{fb['id']}",
        json={"sentiment": "neu"},
    ).json()
    assert edited_fb["sentiment"] == "neu"
    assert edited_fb["sentiment_edited"] is True

    # Now push to CRM succeeds
    pushed = client.post(f"/v1/leads/{l1['id']}/push-crm").json()
    assert pushed["crm_synced"] is True
    assert pushed["crm_external_id"] == f"crm_{l1['id']}"

    # CSV import with 1 valid, 1 dup, 1 bad
    csv_res = client.post(
        "/v1/leads/import-csv",
        json={
            "csv_text": "Họ tên,Số điện thoại,Ngành,Email\nTrần Gia Hân,0900333444,Marketing,han@example.com\nTrùng,0900222333,CNTT,\nLỗi,,CNTT,",
            "consent_consult": True,
        },
    ).json()
    assert csv_res["ok"] == 1
    assert csv_res["dup"] == 1
    assert csv_res["bad"] == 1
