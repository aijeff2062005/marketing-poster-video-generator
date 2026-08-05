from fastapi import APIRouter, Depends
from ..dependencies import get_template_registry

router = APIRouter(tags=["Video"])


@router.get("/overlay/templates")
async def list_overlay_templates(registry=Depends(get_template_registry)):
    templates = []
    for theme_name, theme_templates in registry.catalog.items():
        for template_id, meta in theme_templates.items():
            item = dict(meta)
            item.pop("readme", None)
            item["id"] = f"{theme_name}/{template_id}"
            item["template_key"] = template_id
            templates.append(item)
    return {"styles": sorted(registry.catalog.keys()), "templates": templates}
