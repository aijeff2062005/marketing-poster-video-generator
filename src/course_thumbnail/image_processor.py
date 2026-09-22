import json
from pathlib import Path

import cv2
import numpy as np
from fastapi import HTTPException

from common.env import get_env_optional
from common.paths import project_path

from .prompts import build_prompt

BOX_PATH = project_path("assets", "course_thumbnail", "box.json")
VIGNETTE_POWER = 3.5
VIGNETTE_WIDTH = 0.30


def read_image(path):
    image = cv2.imdecode(np.fromfile(path, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise FileNotFoundError(f"Không đọc được ảnh: {path}")
    return image


def write_image(path, image):
    path = Path(path)
    success, encoded = cv2.imencode(path.suffix or ".png", image)
    if not success:
        raise RuntimeError("Không thể mã hóa ảnh đầu ra")
    encoded.tofile(path)


def decode_upload(data):
    image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise HTTPException(status_code=400, detail="File upload không phải ảnh hợp lệ")
    return image


def detect_theme(image):
    brightness = float(np.median(cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)))
    return "light" if brightness >= 128 else "dark"


def crop_to_ratio(image, target_ratio):
    height, width = image.shape[:2]
    if width / height > target_ratio:
        new_width = round(height * target_ratio)
        start = (width - new_width) // 2
        return image[:, start : start + new_width]

    new_height = round(width / target_ratio)
    start = (height - new_height) // 2
    return image[start : start + new_height, :]


def create_vignette(height, width):
    yy, xx = np.mgrid[:height, :width]
    x = np.abs((xx - width / 2) / (width / 2)) ** VIGNETTE_POWER
    y = np.abs((yy - height / 2) / (height / 2)) ** VIGNETTE_POWER
    radius = (x + y) ** (1 / VIGNETTE_POWER)
    alpha = np.clip((1 - radius) / VIGNETTE_WIDTH, 0, 1)
    return (alpha * alpha * (3 - 2 * alpha))[..., None]


def compose(cover, art, box, background_color):
    x1, y1, x2, y2 = box
    width, height = x2 - x1, y2 - y1
    art = crop_to_ratio(art, width / height)
    art = cv2.resize(art, (width, height), interpolation=cv2.INTER_LANCZOS4)
    tint = np.full_like(art, background_color)
    art = cv2.addWeighted(art, 0.92, tint, 0.08, 0)

    fill_mask = np.zeros(cover.shape[:2], np.uint8)
    fill_mask[y1 + 8 : y2 - 8, x1 + 8 : x2 - 8] = 255
    cover = cv2.inpaint(cover, fill_mask, 9, cv2.INPAINT_NS)

    alpha = create_vignette(height, width)
    background = cover[y1:y2, x1:x2].astype(np.float32)
    blended = art.astype(np.float32) * alpha + background * (1 - alpha)
    cover[y1:y2, x1:x2] = blended.astype(np.uint8)
    return cover


def resolve_box(box, width, height):
    x1, y1, x2, y2 = box
    if max(x1, y1, x2, y2) <= 1.0:
        x1 = int(round(x1 * width))
        y1 = int(round(y1 * height))
        x2 = int(round(x2 * width))
        y2 = int(round(y2 * height))
    else:
        x1 = int(round(x1))
        y1 = int(round(y1))
        x2 = int(round(x2))
        y2 = int(round(y2))

    x1 = max(0, min(width - 1, x1))
    y1 = max(0, min(height - 1, y1))
    x2 = max(x1 + 1, min(width, x2))
    y2 = max(y1 + 1, min(height, y2))
    return x1, y1, x2, y2


def create_thumbnail(subject, description, theme, template_path, output_path):
    from .generator import generate_art

    cover = read_image(template_path)
    box = json.loads(BOX_PATH.read_text(encoding="utf-8"))["box"]
    height, width = cover.shape[:2]
    raw_box = json.loads(BOX_PATH.read_text(encoding="utf-8"))["box"]
    box = resolve_box(raw_box, width, height)
    x1, y1, x2, y2 = box
    background_color = tuple(cover[min(y1 + 5, y2 - 1), min(x1 + 5, x2 - 1)])
    b, g, r = background_color
    prompt = build_prompt(subject, description, theme, f"#{r:02x}{g:02x}{b:02x}")
    timeout = int(get_env_optional("POSTER_GENERATION_TIMEOUT_SEC") or "300")
    art = generate_art(prompt, timeout)
    write_image(output_path, compose(cover, art, box, background_color))
