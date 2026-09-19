from contextlib import suppress

from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.responses import StreamingResponse

from ..dependencies import get_course_thumbnail_service

router = APIRouter(tags=["Course Thumbnail"])


@router.post(
    "/course-thumbnails",
    status_code=202,
    summary="Create a course thumbnail job",
)
async def create_course_thumbnail(
    subject: str = Form(..., min_length=1, max_length=200),
    description: str = Form(..., min_length=1, max_length=2000),
    image: UploadFile = File(...),
    service=Depends(get_course_thumbnail_service),
):
    return await service.create(
        subject=subject,
        description=description,
        image=image,
    )


@router.get(
    "/course-thumbnails/{thumbnail_id}",
    summary="Get course thumbnail job status",
)
def get_course_thumbnail(
    thumbnail_id: str,
    service=Depends(get_course_thumbnail_service),
):
    return service.get(thumbnail_id)


@router.get(
    "/course-thumbnails/{thumbnail_id}/image",
    summary="Stream the generated course thumbnail PNG",
)
def course_thumbnail_image(
    thumbnail_id: str,
    service=Depends(get_course_thumbnail_service),
):
    stream = service.open_image(thumbnail_id)

    def iterator():
        try:
            yield from stream.response.stream(1024 * 1024)
        finally:
            with suppress(Exception):
                stream.response.close()
            with suppress(Exception):
                stream.response.release_conn()

    headers = {
        "content-disposition": f'inline; filename="course-thumbnail-{thumbnail_id}.png"'
    }
    return StreamingResponse(iterator(), media_type="image/png", headers=headers)
