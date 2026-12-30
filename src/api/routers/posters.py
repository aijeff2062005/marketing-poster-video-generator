import asyncio
import json
import re
import urllib.error
import urllib.request
from contextlib import suppress
from enum import Enum

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from common.env import get_env, get_env_optional
from ..dependencies import get_poster_service

router = APIRouter(tags=["Poster"])


class PosterFactItem(BaseModel):
    label: str
    value: str


class PosterCopyRequest(BaseModel):
    purpose: str = Field(..., min_length=1)
    major: str = ""
    audience: str = ""
    tone: str = "Trang trọng"
    highlights: str = ""
    facts: list[PosterFactItem] = Field(default_factory=list)


class PosterCopyResponse(BaseModel):
    title: str
    subtitle: str
    info: str
    cta: str


def _generate_poster_copy_sync(payload: PosterCopyRequest) -> PosterCopyResponse:
    api_base = get_env("VIDEO_LLM_BASE_URL").rstrip("/")
    api_key = get_env_optional("VIDEO_LLM_API_KEY") or ""
    model_name = get_env("VIDEO_SCRIPT_LLM_MODEL_NAME")
    facts_text = "\n".join(f"- {f.label}: {f.value}" for f in payload.facts) or "(Không có)"
    system_prompt = (
        "Bạn là chuyên viên truyền thông tuyển sinh Đại học Gia Định (GDU). "
        "Hãy viết nội dung ngắn gọn, súc tích cho poster giáo dục bằng tiếng Việt. "
        "CHỈ trả về đúng 1 JSON object hợp lệ với 4 khóa: title, subtitle, info, cta. "
        "Không kèm markdown fence hay giải thích. "
        "RÀNG BUỘC BẮT BUỘC: giữ chính xác tuyệt đối mọi con số, học phí, suất học bổng, "
        "ngày tháng có trong danh sách số liệu; không tự bịa số liệu mới."
    )
    user_prompt = (
        f"Mục đích: {payload.purpose}\n"
        f"Ngành: {payload.major or 'Chung toàn trường'}\n"
        f"Người đọc: {payload.audience or 'Học sinh & Phụ huynh'}\n"
        f"Giọng văn: {payload.tone}\n"
        f"Ý cần nhấn mạnh: {payload.highlights or '(Không có)'}\n"
        f"Số liệu bắt buộc dùng chính xác:\n{facts_text}\n\n"
        "Yêu cầu độ dài:\n"
        "- title: 4-8 từ, nổi bật\n"
        "- subtitle: 1 câu ngắn 8-16 từ\n"
        "- info: 2-3 dòng ngắn (ngăn cách bằng \\n) chứa thông tin chính và số liệu\n"
        "- cta: 3-6 từ kêu gọi hành động"
    )
    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": "Mozilla/5.0 (compatible; edu-media-api/1.0)",
    }
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    req_body = json.dumps(
        {
            "model": model_name,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": 0.4,
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        f"{api_base}/chat/completions",
        data=req_body,
        headers=headers,
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            resp_data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        body = err.read().decode("utf-8", errors="replace")[:300]
        raise RuntimeError(f"HTTP {err.code}: {body}") from err
    raw = (resp_data["choices"][0]["message"]["content"] or "").strip()
    if raw.startswith("```"):
        raw = re.sub(r"^```(?:json)?\s*", "", raw)
        raw = re.sub(r"\s*```$", "", raw)
    match = re.search(r"(\{.*\})", raw, re.DOTALL)
    data = json.loads(match.group(1) if match else raw)
    return PosterCopyResponse(
        title=str(data.get("title") or "").strip(),
        subtitle=str(data.get("subtitle") or "").strip(),
        info=str(data.get("info") or "").strip(),
        cta=str(data.get("cta") or "").strip(),
    )


@router.post(
    "/posters/generate-copy",
    response_model=PosterCopyResponse,
    summary="Generate structured poster copy with AI",
)
async def generate_poster_copy(payload: PosterCopyRequest):
    try:
        return await asyncio.to_thread(_generate_poster_copy_sync, payload)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"AI copy generation failed: {exc}") from exc


class PosterMode(str, Enum):
    AI = "ai"
    TEMPLATE = "template"


class PosterTemplateId(str, Enum):
    CAMPUS_MODERN = "campus-modern"
    CAMPUS_CLEAN = "campus-clean"
    CAMPUS_BOLD = "campus-bold"


class PosterAspectRatio(str, Enum):
    SQUARE = "1:1"
    FEED = "4:5"
    STORY = "9:16"
    LANDSCAPE = "16:9"


class PosterImageSize(str, Enum):
    ONE_K = "1K"
    TWO_K = "2K"


@router.get(
    "/posters/templates",
    summary="List deterministic poster templates",
    description="Returns every template_id accepted when mode=template.",
)
def poster_templates(service=Depends(get_poster_service)):
    return service.templates()


@router.post(
    "/posters",
    status_code=202,
    summary="Create an AI or template poster",
    description=(
        "Use mode=ai to generate with Gemini, or mode=template to render without AI. "
        "When mode=template, select one of the documented template_id values. "
        "Upload zero to ten JPEG, PNG or WebP reference images; each file is limited to 30 MB and the combined size is limited to 30 MB."
    ),
)
async def create_poster(
    prompt: str = Form(
        ...,
        description="Complete poster brief and exact text that must appear in the result.",
    ),
    mode: PosterMode = Form(
        default=PosterMode.AI,
        description="ai calls Gemini; template uses deterministic local rendering.",
    ),
    template_id: PosterTemplateId | None = Form(
        default=None,
        description="Required only when mode=template; omit this field when mode=ai.",
    ),
    aspect_ratio: PosterAspectRatio = Form(default=PosterAspectRatio.FEED),
    image_size: PosterImageSize = Form(default=PosterImageSize.TWO_K),
    images: list[UploadFile] = File(
        default=[],
        description="Optional reference images (JPEG, PNG or WebP); maximum 10 files, 30 MB per file, and 30 MB total.",
    ),
    service=Depends(get_poster_service),
):
    return await service.create(
        prompt=prompt,
        mode=mode.value,
        template_id=template_id.value if template_id is not None else None,
        aspect_ratio=aspect_ratio.value,
        image_size=image_size.value,
        images=images,
    )


@router.get("/posters", summary="List poster jobs")
def list_posters(service=Depends(get_poster_service)):
    return service.list()


@router.get("/posters/{poster_id}", summary="Get poster job status")
def get_poster(poster_id: str, service=Depends(get_poster_service)):
    return service.get(poster_id)


@router.delete("/posters/{poster_id}", summary="Delete a poster job")
def delete_poster(poster_id: str, service=Depends(get_poster_service)):
    return service.delete(poster_id)


@router.get("/posters/{poster_id}/image", summary="Stream the generated poster PNG")
def poster_image(poster_id: str, service=Depends(get_poster_service)):
    stream = service.open_image(poster_id)

    def iterator():
        try:
            yield from stream.response.stream(1024 * 1024)
        finally:
            with suppress(Exception):
                stream.response.close()
            with suppress(Exception):
                stream.response.release_conn()

    headers = {"content-disposition": f'inline; filename="poster-{poster_id}.png"'}
    return StreamingResponse(iterator(), media_type="image/png", headers=headers)
