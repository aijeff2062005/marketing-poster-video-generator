from fastapi import APIRouter, Depends, File, Form, Request, UploadFile

from ..dependencies import get_project_service

router = APIRouter(tags=["Video"])


@router.post("/uploads", status_code=202)
async def handle_upload(
    request: Request,
    video: UploadFile = File(...),
    srt: UploadFile | None = File(None),
    campus_brief: str = Form(""),
    style: str = Form("modern"),
    template_id: str = Form(""),
    execution_mode: str = Form("auto"),
    service=Depends(get_project_service),
):
    return await service.create_upload(request, video, srt, campus_brief, style, template_id, execution_mode)
