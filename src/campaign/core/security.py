import hmac

from fastapi import Header, HTTPException

from campaign.core.config import settings


def require_service_key(x_service_key: str | None = Header(default=None)) -> None:
    """Allow local Swagger calls without a key; enforce it when configured."""
    if settings.service_api_key and not hmac.compare_digest(
        x_service_key or "", settings.service_api_key
    ):
        raise HTTPException(status_code=401, detail="Invalid service credentials")

