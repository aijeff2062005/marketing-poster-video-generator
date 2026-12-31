"""Proxy router /v1/social/* with strict Pydantic schemas forwarding Campaign requests to Social Publishing Service."""

import logging
import os
from datetime import datetime, timezone
from typing import Any, Literal
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from campaign.clients.social_client import social_client
from ..database import get_db
from ..models import SocialJobCallback

logger = logging.getLogger("edu_media.social_proxy")
router = APIRouter(prefix="/v1/social", tags=["Social Publishing"])

PlatformLiteral = Literal["fb", "ig", "tt", "yt", "li", "zalo"]


class CreateSocialPostRequest(BaseModel):
    org_id: str = "gdu"
    campaign_id: str
    content_id: str
    account_id: str | None = None
    platform: PlatformLiteral
    post_type: str = "feed"
    scheduled_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    campaign_active: bool = True
    content_approved: bool = True
    content_expires_at: datetime | None = None
    payload: dict[str, Any]
    callback_url: str | None = None
    first_comment: str | None = None
    interval_in_days: int | None = None
    auto_utm: bool = True
    idempotency_key: str | None = None


class RescheduleSocialPostRequest(BaseModel):
    scheduled_at: datetime


class ReplySocialCommentRequest(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


class ConnectSocialAccountRequest(BaseModel):
    org_id: str = "gdu"
    code: str = "mock_code"
    set_default: bool = True


class SocialJobCallbackPayload(BaseModel):
    job_id: str
    campaign_id: str
    content_id: str
    platform: str
    status: str
    platform_post_id: str | None = None
    public_url: str | None = None
    error_code: str | None = None
    error_message: str | None = None


@router.get("/health")
async def social_health() -> Any:
    return await social_client.request("GET", "/health")


@router.get("/accounts")
async def list_social_accounts(org_id: str = Query(default="gdu")) -> Any:
    return await social_client.request("GET", "/v1/accounts", params={"org_id": org_id})


@router.post("/accounts/{platform}/auth-url")
async def get_social_auth_url(platform: PlatformLiteral) -> Any:
    return await social_client.request("POST", f"/v1/accounts/{platform}/auth-url")


@router.get("/accounts/{platform}/callback")
async def handle_social_oauth_callback(
    platform: PlatformLiteral,
    code: str = Query(default="mock_code"),
    org_id: str = Query(default="gdu"),
) -> RedirectResponse:
    await social_client.request(
        "POST",
        f"/v1/accounts/{platform}/callback",
        json_body={"org_id": org_id, "code": code, "set_default": True},
    )
    return RedirectResponse(url="/ui/", status_code=307)


@router.post("/accounts/{platform}/callback")
async def complete_social_oauth_callback(
    platform: PlatformLiteral,
    body: ConnectSocialAccountRequest,
) -> Any:
    return await social_client.request(
        "POST",
        f"/v1/accounts/{platform}/callback",
        json_body=body.model_dump(),
    )


@router.post("/accounts/{account_id}/toggle")
async def toggle_social_account(account_id: str) -> Any:
    return await social_client.request("POST", f"/v1/accounts/{account_id}/toggle")


@router.patch("/accounts/{account_id}/default")
async def set_default_social_account(account_id: str) -> Any:
    return await social_client.request("PATCH", f"/v1/accounts/{account_id}/default")


@router.delete("/accounts/{account_id}")
async def delete_social_account(account_id: str) -> Any:
    return await social_client.request("DELETE", f"/v1/accounts/{account_id}")


@router.post("/posts")
async def create_social_post(body: CreateSocialPostRequest) -> Any:
    outbound = body.model_dump(mode="json")
    callback_base = os.getenv("SOCIAL_CALLBACK_BASE_URL", "").strip()
    if callback_base:
        outbound["callback_url"] = f"{callback_base.rstrip('/')}/v1/social/webhooks/job-status"
    return await social_client.request("POST", "/v1/posts", json_body=outbound)


@router.get("/posts")
async def list_social_posts(org_id: str = Query(default="gdu"), campaign_id: str | None = None) -> Any:
    params = {"org_id": org_id}
    if campaign_id:
        params["campaign_id"] = campaign_id
    return await social_client.request("GET", "/v1/posts", params=params)


@router.get("/posts/suggest-slot")
async def suggest_social_slot(
    platform: PlatformLiteral = Query(default="fb"),
    org_id: str = Query(default="gdu"),
) -> Any:
    return await social_client.request(
        "GET", "/v1/posts/suggest-slot", params={"platform": platform, "org_id": org_id}
    )


@router.post("/posts/{job_id}/publish-now")
async def publish_social_post_now(job_id: str) -> Any:
    return await social_client.request("POST", f"/v1/posts/{job_id}/publish-now", timeout=60.0)


@router.patch("/posts/{job_id}/reschedule")
async def reschedule_social_post(job_id: str, body: RescheduleSocialPostRequest) -> Any:
    return await social_client.request("PATCH", f"/v1/posts/{job_id}/reschedule", json_body=body.model_dump(mode="json"))


@router.delete("/posts/{job_id}")
async def delete_social_post(job_id: str) -> Any:
    return await social_client.request("DELETE", f"/v1/posts/{job_id}")


@router.get("/posts/logs")
async def get_social_logs(org_id: str = Query(default="gdu"), limit: int = 20) -> Any:
    return await social_client.request("GET", "/v1/posts/logs", params={"org_id": org_id, "limit": limit})


@router.post("/analytics/sync")
async def trigger_social_analytics_sync() -> Any:
    return await social_client.request("POST", "/v1/analytics/sync", timeout=60.0)


@router.get("/analytics/overview")
async def get_social_analytics() -> Any:
    return await social_client.request("GET", "/v1/analytics/overview")


@router.get("/analytics/posts/{job_id}")
async def get_social_post_analytics(job_id: str) -> Any:
    return await social_client.request("GET", f"/v1/analytics/posts/{job_id}")


@router.get("/comments")
async def list_social_comments(status: str = Query(default="new")) -> Any:
    return await social_client.request("GET", "/v1/comments", params={"status": status})


@router.post("/comments/{comment_id}/reply")
async def reply_social_comment(comment_id: str, body: ReplySocialCommentRequest) -> Any:
    return await social_client.request("POST", f"/v1/comments/{comment_id}/reply", json_body=body.model_dump())


@router.post("/broadcasts")
async def create_social_broadcast(body: dict[str, Any]) -> Any:
    return await social_client.request("POST", "/v1/broadcasts", json_body=body)


@router.post("/broadcasts/{broadcast_id}/send")
async def send_social_broadcast(broadcast_id: str, recipients: list[dict[str, str]]) -> Any:
    return await social_client.request("POST", f"/v1/broadcasts/{broadcast_id}/send", json_body=recipients)


@router.post("/broadcasts/{broadcast_id}/test")
async def test_social_broadcast(broadcast_id: str, destinations: list[str]) -> Any:
    return await social_client.request("POST", f"/v1/broadcasts/{broadcast_id}/test", json_body=destinations)


@router.post("/broadcasts/{broadcast_id}/resend-failed")
async def resend_failed_social_broadcast(broadcast_id: str) -> Any:
    return await social_client.request("POST", f"/v1/broadcasts/{broadcast_id}/resend-failed")


@router.post("/webhooks/job-status")
def receive_social_job_callback(
    payload: SocialJobCallbackPayload,
    x_webhook_secret: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Webhook receiver for async publish results from Social Publishing Service."""
    expected_secret = os.getenv("SOCIAL_WEBHOOK_SECRET")
    if expected_secret and x_webhook_secret != expected_secret:
        raise HTTPException(status_code=401, detail="Invalid webhook secret")
    now = datetime.now(timezone.utc).isoformat()
    row = db.get(SocialJobCallback, payload.job_id)
    if row is None:
        row = SocialJobCallback(
            job_id=payload.job_id,
            campaign_id=payload.campaign_id,
            content_id=payload.content_id,
            platform=payload.platform,
            status=payload.status,
            platform_post_id=payload.platform_post_id,
            public_url=payload.public_url,
            error_code=payload.error_code,
            error_message=payload.error_message,
            received_at=now,
        )
        db.add(row)
    else:
        row.campaign_id = payload.campaign_id
        row.content_id = payload.content_id
        row.platform = payload.platform
        row.status = payload.status
        row.platform_post_id = payload.platform_post_id
        row.public_url = payload.public_url
        row.error_code = payload.error_code
        row.error_message = payload.error_message
        row.received_at = now
    db.commit()
    logger.info("Social job callback received: job=%s status=%s url=%s", payload.job_id, payload.status, payload.public_url)
    return {"acknowledged": True, "job_id": payload.job_id, "status": payload.status}


@router.get("/webhooks/job-status/{job_id}")
def get_social_job_callback_status(
    job_id: str,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    row = db.get(SocialJobCallback, job_id)
    if not row:
        raise HTTPException(status_code=404, detail="Callback status not found")
    return {
        "job_id": row.job_id,
        "campaign_id": row.campaign_id,
        "content_id": row.content_id,
        "platform": row.platform,
        "status": row.status,
        "platform_post_id": row.platform_post_id,
        "public_url": row.public_url,
        "error_code": row.error_code,
        "error_message": row.error_message,
        "received_at": row.received_at,
    }
