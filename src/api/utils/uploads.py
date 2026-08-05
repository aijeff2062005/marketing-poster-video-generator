from pathlib import Path

from fastapi import HTTPException, UploadFile

from ..config import SAFE_FILENAME_RE, UPLOAD_CHUNK_SIZE


def sanitize_upload_filename(filename: str | None, fallback: str, allowed_suffixes: set[str]) -> str:
    raw_name = Path(filename or fallback).name.strip()
    suffix = Path(raw_name).suffix.lower()
    if suffix not in allowed_suffixes:
        allowed = ", ".join(sorted(allowed_suffixes))
        raise HTTPException(status_code=400, detail=f"Unsupported file type '{suffix or 'unknown'}'. Allowed: {allowed}.")
    stem = Path(raw_name).stem.strip() or fallback
    safe_stem = SAFE_FILENAME_RE.sub("_", stem).strip("._-") or fallback
    return f"{safe_stem[:96]}{suffix}"


async def save_upload_file(upload: UploadFile, destination: Path, max_bytes: int) -> int:
    destination.parent.mkdir(parents=True, exist_ok=True)
    written = 0
    try:
        with destination.open("wb") as buffer:
            while True:
                chunk = await upload.read(UPLOAD_CHUNK_SIZE)
                if not chunk:
                    break
                written += len(chunk)
                if written > max_bytes:
                    limit_mb = max_bytes // (1024 * 1024)
                    raise HTTPException(status_code=413, detail=f"Upload exceeds {limit_mb}MB limit.")
                buffer.write(chunk)
    except Exception:
        destination.unlink(missing_ok=True)
        raise
    finally:
        await upload.close()
    if written == 0:
        destination.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=f"Uploaded file '{upload.filename or destination.name}' is empty.")
    return written
