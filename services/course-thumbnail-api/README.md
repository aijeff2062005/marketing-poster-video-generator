# Course Thumbnail API

FastAPI service tạo ảnh minh họa môn học và ghép vào template người dùng upload.

- Nhận ảnh template, tên môn và mô tả bằng `multipart/form-data`.
- Tự nhận diện template `light` hoặc `dark`.
- Chạy job bất đồng bộ và song song.
- Lưu trạng thái, đường dẫn ảnh và lỗi trong SQLite.
- `job_id` dài 8 ký tự.
- `image_url` hiển thị ảnh trực tiếp trên trình duyệt.

## Cấu hình

Yêu cầu Python 3.11 và [uv](https://docs.astral.sh/uv/).

Tạo `.env` từ file mẫu:

```bash
cp .env.example .env
```

PowerShell:

```powershell
Copy-Item .env.example .env
```

Nội dung cấu hình đồng bộ với `.env.example`:

```env
LLM_BASE_URL=change-me
LLM_API_KEY=change-me
GENERATION_MODEL=gemini-3.1-flash-image
GENERATION_TIMEOUT_SEC=300
JOB_WORKERS=2
PORT=8880
```

## Chạy local

```bash
uv sync --frozen
uv run python main.py
```

Service đọc cổng từ biến `PORT`. Với `PORT=8880`:

- Swagger: <http://localhost:8880/docs>
- Health: <http://localhost:8880/api/v1/health>

## API

### Health check

```http
GET /api/v1/health
```

### Tạo job

```http
POST /api/v1/jobs
Content-Type: multipart/form-data
```

| Trường | Kiểu | Mô tả |
|---|---|---|
| `subject` | string | Tên môn học |
| `description` | string | Mô tả môn học |
| `image` | file | Template sáng, tối hoặc template tương tự |

```bash
curl -X POST http://localhost:8880/api/v1/jobs \
  -F "subject=Nguyên lý Marketing" \
  -F "description=Kiến thức nền tảng về Marketing hiện đại, hành vi khách hàng và chiến lược tạo giá trị" \
  -F "image=@data/Template 3a_Page Cover môn học.png"
```

Phản hồi `202 Accepted`:

```json
{
  "job_id": "f88db1ca",
  "status": "queued",
  "theme": "light"
}
```

### Kiểm tra job

```http
GET /api/v1/jobs/{job_id}
```

Trạng thái gồm `queued`, `running`, `succeeded`, `failed`. Khi hoàn thành, phản hồi có `image_url`; khi lỗi, phản hồi có `error`.

```json
{
  "job_id": "f88db1ca",
  "status": "succeeded",
  "theme": "light",
  "image_url": "http://localhost:8880/api/v1/images/f88db1ca",
  "error": null,
  "created_at": "2026-09-18T08:00:00+00:00",
  "updated_at": "2026-09-18T08:00:20+00:00"
}
```

### Xem ảnh

```http
GET /api/v1/images/{job_id}
```

Endpoint trả `image/png` dạng inline. Mở `image_url` sẽ hiển thị ảnh trên trình duyệt, không tự tải xuống.

## Chạy Docker

Dockerfile sử dụng Python `3.11.9` và quản lý dependencies bằng `uv`.

Build image:

```bash
docker build -t course-thumbnail-api .
```

Chạy với `PORT=8880` trong `.env`:

```bash
docker run --rm \
  --name course-thumbnail-api \
  --env-file .env \
  -p 8880:8880 \
  -v thumbnail-runtime:/app/runtime \
  course-thumbnail-api
```

PowerShell:

```powershell
docker run --rm `
  --name course-thumbnail-api `
  --env-file .env `
  -p 8880:8880 `
  -v thumbnail-runtime:/app/runtime `
  course-thumbnail-api
```

Nếu đặt `PORT=8880`, đổi port mapping tương ứng:

```bash
docker run --rm --env-file .env -p 8880:8880 -v thumbnail-runtime:/app/runtime course-thumbnail-api
```

Kiểm tra health:

```bash
curl http://localhost:8880/api/v1/health
```

Volume `/app/runtime` lưu SQLite, template upload và ảnh kết quả.

## Ghi chú

- Ảnh upload phải đủ lớn cho vùng tọa độ trong `box.json`.
- Dùng `select_box.py` để chọn lại tọa độ khi thay layout template.
- `JOB_WORKERS` quyết định số job được xử lý song song.
