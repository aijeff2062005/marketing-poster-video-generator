import base64
import hashlib
import hmac
import json

from fastapi import HTTPException

from ..config import CURSOR_SIGNING_SECRET

_CURSOR_VERSION = 1


def encode_project_cursor(updated_at: str, project_id: str) -> str:
    payload = json.dumps(
        {"v": _CURSOR_VERSION, "updated_at": updated_at, "id": project_id},
        separators=(",", ":"),
    ).encode("utf-8")
    signature = hmac.new(CURSOR_SIGNING_SECRET.encode("utf-8"), payload, hashlib.sha256).digest()
    return base64.urlsafe_b64encode(payload + signature).decode("ascii").rstrip("=")


def decode_project_cursor(cursor: str) -> tuple[str, str]:
    try:
        padded = cursor + "=" * (-len(cursor) % 4)
        raw = base64.urlsafe_b64decode(padded)
        payload, signature = raw[:-32], raw[-32:]
        expected = hmac.new(CURSOR_SIGNING_SECRET.encode("utf-8"), payload, hashlib.sha256).digest()
        if not hmac.compare_digest(signature, expected):
            raise ValueError
        data = json.loads(payload)
        if (
            data.get("v") != _CURSOR_VERSION
            or not isinstance(data.get("updated_at"), str)
            or not isinstance(data.get("id"), str)
        ):
            raise ValueError
        return data["updated_at"], data["id"]
    except (ValueError, TypeError, json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise HTTPException(status_code=422, detail="Invalid project cursor.") from exc
