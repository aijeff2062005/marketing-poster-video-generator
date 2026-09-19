from contextlib import suppress
from enum import Enum

from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.responses import StreamingResponse

from ..dependencies import get_poster_service

router = APIRouter(tags=["Poster"])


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
