from fastapi import APIRouter, Depends, Form, Request

from ..dependencies import get_project_service

router = APIRouter(tags=["Video"])


@router.post("/overlays/recompile", status_code=202)
async def handle_recompile(
    request: Request,
    session_id: str = Form(...),
    plan_json: str = Form(...),
    subtitle_segments_json: str | None = Form(default=None),
    service=Depends(get_project_service),
):
    return await service.recompile(request, session_id, plan_json, subtitle_segments_json)
