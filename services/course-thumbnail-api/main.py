import base64
import json
import logging
import os
import sqlite3
import uuid
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import urlopen

import cv2
import numpy as np
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile, status
from fastapi.responses import FileResponse
from litellm import image_generation
from pydantic import BaseModel

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")
RUNTIME_DIR = Path(os.getenv("RUNTIME_DIR", BASE_DIR))
OUTPUT_DIR = RUNTIME_DIR / "outputs"
UPLOAD_DIR = RUNTIME_DIR / "uploads"
DB_PATH = RUNTIME_DIR / "jobs.db"
BOX_PATH = BASE_DIR / "box.json"
IMAGE_SIZE = "1152x928"
VIGNETTE_POWER = 3.5
VIGNETTE_WIDTH = 0.30
MAX_UPLOAD_BYTES = 20 * 1024 * 1024

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
)
logger = logging.getLogger("thumbnail-service")
executor = ThreadPoolExecutor(max_workers=max(1, int(os.getenv("JOB_WORKERS", "2"))))


class CreateJobResponse(BaseModel):
    job_id: str
    status: str
    theme: str


class JobResponse(BaseModel):
    job_id: str
    status: str
    theme: str
    image_url: str | None = None
    error: str | None = None
    created_at: str
    updated_at: str


def now_iso():
    return datetime.now(timezone.utc).isoformat()


def connect_db():
    connection = sqlite3.connect(DB_PATH, timeout=30)
    connection.row_factory = sqlite3.Row
    return connection


def init_db():
    RUNTIME_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT_DIR.mkdir(exist_ok=True)
    UPLOAD_DIR.mkdir(exist_ok=True)
    with connect_db() as db:
        db.execute("PRAGMA journal_mode=WAL")
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS jobs (
                id TEXT PRIMARY KEY,
                subject TEXT NOT NULL,
                description TEXT NOT NULL,
                theme TEXT NOT NULL,
                template_path TEXT,
                status TEXT NOT NULL,
                image_path TEXT,
                error TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        columns = {row["name"] for row in db.execute("PRAGMA table_info(jobs)")}
        if "template_path" not in columns:
            db.execute("ALTER TABLE jobs ADD COLUMN template_path TEXT")


def get_job(job_id):
    with connect_db() as db:
        return db.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()


def update_job(job_id, job_status, image_path=None, error=None):
    with connect_db() as db:
        db.execute(
            """
            UPDATE jobs
            SET status = ?, image_path = ?, error = ?, updated_at = ?
            WHERE id = ?
            """,
            (job_status, image_path, error, now_iso(), job_id),
        )


def read_image(path):
    image = cv2.imdecode(np.fromfile(path, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise FileNotFoundError(f"Không đọc được ảnh: {path}")
    return image


def write_image(path, image):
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


def build_prompt(subject, description, theme, background_hex):
    palette = (
        "bright airy white with refined navy and warm gold"
        if theme == "light"
        else "dramatic navy-cyan with warm gold highlights"
    )
    return f"""
Create a striking, modern and imaginative 5:4 cinematic key visual for a university course.
COURSE NAME: {subject}
COURSE DESCRIPTION: {description}
Subject accuracy is the highest priority. Identify the course's defining concepts, then depict
one concrete real-world activity where those concepts are visibly practiced. Every major person,
action, object, tool and location must directly support this course, not an adjacent discipline.
The image must make the subject recognizable without text or unexplained abstract symbolism.
Use premium cinematic photography, natural subjects, layered depth, a clear focal idea and a
{palette} palette. Keep the visual centered and fade outer edges into {background_hex}.
Use only supplied information; invent no names, numbers, addresses, places, brands or facts.
Render no written language, labels or pseudo-text. Keep text-bearing surfaces blank.
No illustration, 3D render, watermark, fake interface, logo, emblem, badge, seal, brand mark,
icon or unrelated symbol unless explicitly requested above.
""".strip()


def generate_art(prompt, timeout):
    response = image_generation(
        model=os.environ["GENERATION_MODEL"],
        prompt=prompt,
        size=IMAGE_SIZE,
        api_key=os.environ["LLM_API_KEY"],
        api_base=os.environ["LLM_BASE_URL"],
        custom_llm_provider="litellm_proxy",
        timeout=timeout,
    )
    item = response.data[0]
    image_base64 = getattr(item, "b64_json", None)

    if image_base64:
        raw = base64.b64decode(image_base64.split(",", 1)[-1])
    else:
        with urlopen(item.url, timeout=timeout) as response_file:
            raw = response_file.read()

    image = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise RuntimeError("API trả về dữ liệu ảnh không hợp lệ")
    return image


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


def create_thumbnail(subject, description, theme, template_path, output_path):
    cover = read_image(template_path)
    box = json.loads(BOX_PATH.read_text(encoding="utf-8"))["box"]
    x1, y1, x2, y2 = box
    background_color = tuple(cover[min(y1 + 5, y2 - 1), min(x1 + 5, x2 - 1)])
    b, g, r = background_color
    prompt = build_prompt(subject, description, theme, f"#{r:02x}{g:02x}{b:02x}")
    timeout = int(os.getenv("GENERATION_TIMEOUT_SEC", "300"))
    art = generate_art(prompt, timeout)
    write_image(output_path, compose(cover, art, box, background_color))


def process_job(job_id):
    job = get_job(job_id)
    if not job:
        return

    try:
        update_job(job_id, "running")
        logger.info("Job %s started", job_id)
        output_path = OUTPUT_DIR / f"{job_id}.png"
        create_thumbnail(
            job["subject"],
            job["description"],
            job["theme"],
            job["template_path"],
            output_path,
        )
        update_job(job_id, "succeeded", str(output_path))
        logger.info("Job %s succeeded", job_id)
    except Exception as exc:
        logger.exception("Job %s failed", job_id)
        update_job(job_id, "failed", error=str(exc))


@asynccontextmanager
async def lifespan(_app):
    init_db()
    yield
    executor.shutdown(wait=False)


app = FastAPI(
    title="Course Thumbnail API",
    version="1.0.0",
    lifespan=lifespan,
)


@app.get("/api/v1/health", tags=["system"])
async def health_check():
    try:
        with connect_db() as db:
            db.execute("SELECT 1").fetchone()
    except sqlite3.Error as exc:
        logger.exception("Health check failed")
        raise HTTPException(status_code=503, detail="Database unavailable") from exc
    return {"status": "ok"}


@app.post(
    "/api/v1/jobs",
    response_model=CreateJobResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def create_job(
    subject: str = Form(..., min_length=1, max_length=200),
    description: str = Form(..., min_length=1, max_length=2000),
    image: UploadFile = File(...),
):
    subject = subject.strip()
    description = description.strip()
    if not subject or not description:
        raise HTTPException(status_code=422, detail="Tên và mô tả môn học không được để trống")

    data = await image.read(MAX_UPLOAD_BYTES + 1)
    await image.close()
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Ảnh upload vượt quá 20 MB")

    template_image = decode_upload(data)
    x1, y1, x2, y2 = json.loads(BOX_PATH.read_text(encoding="utf-8"))["box"]
    height, width = template_image.shape[:2]
    if width < x2 or height < y2:
        raise HTTPException(status_code=400, detail="Ảnh nhỏ hơn vùng tọa độ cố định")

    job_id = uuid.uuid4().hex[:8]
    theme = detect_theme(template_image)
    template_path = UPLOAD_DIR / f"{job_id}.png"
    write_image(template_path, template_image)
    created_at = now_iso()
    with connect_db() as db:
        db.execute(
            """
            INSERT INTO jobs
                (id, subject, description, theme, template_path, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, 'queued', ?, ?)
            """,
            (
                job_id,
                subject,
                description,
                theme,
                str(template_path),
                created_at,
                created_at,
            ),
        )
    executor.submit(process_job, job_id)
    return CreateJobResponse(job_id=job_id, status="queued", theme=theme)


@app.get("/api/v1/jobs/{job_id}", response_model=JobResponse)
async def read_job(job_id: str, request: Request):
    job = get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job không tồn tại")

    image_url = None
    if job["status"] == "succeeded":
        image_url = str(request.url_for("get_image", job_id=job_id))

    return JobResponse(
        job_id=job["id"],
        status=job["status"],
        theme=job["theme"],
        image_url=image_url,
        error=job["error"],
        created_at=job["created_at"],
        updated_at=job["updated_at"],
    )


@app.get("/api/v1/images/{job_id}", name="get_image")
async def get_image(job_id: str):
    job = get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job không tồn tại")
    if job["status"] != "succeeded" or not job["image_path"]:
        raise HTTPException(status_code=409, detail=f"Job đang ở trạng thái {job['status']}")

    image_path = Path(job["image_path"])
    if not image_path.exists():
        raise HTTPException(status_code=404, detail="Không tìm thấy file ảnh")
    return FileResponse(image_path, media_type="image/png")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", "8000")))
