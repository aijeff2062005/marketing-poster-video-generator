# EDU Marketing Media API Gateway

FastAPI gateway tạo nội dung marketing cho giáo dục theo ba nhóm API:

- Video giới thiệu/review lớp học, phòng thí nghiệm, thư viện, ký túc xá và khuôn viên.
- Poster bằng Gemini AI hoặc ba template dựng local có kết quả xác định.
- Thumbnail môn học từ template sáng hoặc tối do người dùng tải lên.

Dự án chỉ có backend và worker, không có frontend hoặc tầng xác thực. PostgreSQL lưu trạng thái job, Redis vận hành hàng đợi TaskIQ/SSE và storage S3-compatible lưu input cùng artifact đầu ra.

## Kiến trúc

```text
Client
  -> FastAPI gateway (:8111)
       -> PostgreSQL (job/project state)
       -> S3-compatible storage (source/artifact)
       -> Redis -> TaskIQ worker
                       -> Video VLM/LLM/TTS + FFmpeg/HyperFrames
                       -> Gemini poster generation
```

Các thư mục chính:

- `src/api`: gateway, OpenAPI, video/poster endpoints và service layer.
- `src/jobs`: broker và background tasks.
- `src/scene_pipeline`: phân tích scene, viết lời dẫn tour, TTS và subtitle.
- `src/overlay_engine`: lập kế hoạch overlay và render video.
- `src/poster_engine`: prompt, image provider client và template renderer.
- `assets/overlay_templates`: template overlay cho campus-review video.
- `infra/docker`: Dockerfile và Compose cho development/production.

## Yêu cầu

- Docker Engine 24+ và Docker Compose v2.
- Development: khoảng trống đĩa đủ cho image worker, video nguồn và artifact render.
- Production: PostgreSQL và bucket S3-compatible đã tồn tại, gateway AI video/poster truy cập được từ container.
- TTS chỉ bắt buộc với luồng video có tạo voice-over.

## Development bằng Docker

Development tự host PostgreSQL, Redis và MinIO cùng backend/worker.

```bash
cp .env.example .env
cp infra/docker/.env.example infra/docker/.env
```

Điền credential/model endpoint thật vào `.env`; đổi toàn bộ giá trị `change-me`. File `infra/docker/.env` chỉ override hostname nội bộ Docker và không được commit.

Kiểm tra cấu hình rồi khởi động:

```bash
docker compose --env-file .env -f infra/docker/app.compose.yml config --quiet
docker compose --env-file .env -f infra/docker/app.compose.yml up -d --build
docker compose --env-file .env -f infra/docker/app.compose.yml ps
```

Các URL mặc định:

- OpenAPI/Swagger: `http://localhost:8111/docs`
- Liveness: `http://localhost:8111/v1/health/live`
- Dependency health: `http://localhost:8111/v1/health`
- MinIO Console: `http://localhost:9001`

Dừng stack mà vẫn giữ volume:

```bash
docker compose --env-file .env -f infra/docker/app.compose.yml down
```

## Production

`infra/docker/production.compose.yml` chỉ chạy `backend`, `worker` và `redis`. Stack không tạo PostgreSQL hoặc bucket bên ngoài.

```bash
cp .env.production.example .env.production
chmod 600 .env.production
```

Cập nhật toàn bộ endpoint, credential và secret trong `.env.production`, sau đó:

```bash
docker compose --env-file .env.production -f infra/docker/production.compose.yml config --quiet
docker compose --env-file .env.production -f infra/docker/production.compose.yml up -d --build
docker compose --env-file .env.production -f infra/docker/production.compose.yml ps
```

Compose tự tạo bảng ứng dụng trong database đã cấu hình khi backend khởi động. Tài khoản PostgreSQL cần quyền kết nối, tạo bảng/index và đọc/ghi schema đích. Bucket S3 phải tồn tại trước; access key cần quyền tối thiểu để đọc, ghi và xóa object trong đúng bucket.

Triển khai backend sau reverse proxy/ingress có TLS. Vì upload video tối đa 1 GiB và job kéo dài, cấu hình request body limit, upload timeout và streaming timeout phù hợp; không buffer SSE tại `/v1/projects/{id}/stream`.

## API poster

Swagger phân nhóm toàn bộ endpoint poster dưới tag `Poster`.

### AI mode

`mode=ai` không nhận và không cần `template_id`. `images` là danh sách file multipart JPEG/PNG/WebP, tối đa 10 ảnh, tối đa 30 MB mỗi ảnh và tối đa 30 MB tổng.

```bash
curl -X POST http://localhost:8111/v1/posters \
  -F 'mode=ai' \
  -F 'prompt=Ngày hội trải nghiệm đại học 20/08; tiêu đề phải hiển thị đúng nguyên văn' \
  -F 'aspect_ratio=4:5' \
  -F 'image_size=2K' \
  -F 'images=@./campus.jpg'
```

Giá trị hợp lệ:

- `mode`: `ai`, `template`
- `aspect_ratio`: `1:1`, `4:5`, `9:16`, `16:9`
- `image_size`: `1K`, `2K`

### Template mode

`mode=template` bắt buộc có một trong ba `template_id`: `campus-modern`, `campus-clean`, `campus-bold`.

```bash
curl -X POST http://localhost:8111/v1/posters \
  -F 'mode=template' \
  -F 'template_id=campus-modern' \
  -F 'prompt=NGÀY HỘI KHÁM PHÁ CAMPUS. Tham quan lớp học, phòng thí nghiệm và ký túc xá.' \
  -F 'aspect_ratio=4:5' \
  -F 'image_size=2K' \
  -F 'images=@./campus.jpg'
```

Tra cứu template và kết quả:

```bash
curl http://localhost:8111/v1/posters/templates
curl http://localhost:8111/v1/posters/POSTER_ID
curl -o poster.png http://localhost:8111/v1/posters/POSTER_ID/image
```

`POST /v1/posters` trả HTTP `202`; poll endpoint trạng thái đến khi job hoàn tất rồi tải `image_url` hoặc endpoint `/image`.

## API thumbnail môn học

Swagger phân nhóm các endpoint dưới tag `Course Thumbnail`. API dùng chung PostgreSQL,
Taskiq và MinIO của dự án.

```bash
curl -X POST http://localhost:8111/v1/course-thumbnails \
  -F 'subject=Nguyên lý Marketing' \
  -F 'description=Kiến thức nền tảng về marketing hiện đại và hành vi khách hàng.' \
  -F 'image=@./course-template.png'

curl http://localhost:8111/v1/course-thumbnails/THUMBNAIL_ID
curl http://localhost:8111/v1/course-thumbnails/THUMBNAIL_ID/image -o thumbnail.png
```

Endpoint tạo trả HTTP `202` cùng `thumbnail_id` 8 ký tự. Endpoint `/image` trả ảnh
PNG dạng inline khi job hoàn tất.

## API video

Video là cảnh quay giới thiệu/review cơ sở giáo dục, không phải video bài giảng.

```bash
curl -X POST http://localhost:8111/v1/uploads \
  -F 'video=@./campus-tour.mp4' \
  -F 'campus_brief=Review khuôn viên, phòng thực hành và ký túc xá của trường' \
  -F 'style=modern' \
  -F 'execution_mode=auto'
```

Có thể gửi thêm `srt=@./subtitle.srt` để dùng subtitle có sẵn và `template_id` từ `GET /v1/overlay/templates`.

- `execution_mode=auto`: chạy pipeline đến artifact cuối.
- `execution_mode=review`: dừng tại draft để duyệt/chỉnh rồi gọi `POST /v1/projects/{id}/runs` với `{"action":"continue"}`.

Endpoint vận hành chính:

- `GET /v1/projects/{id}`: trạng thái, draft và artifact URLs.
- `GET /v1/projects/{id}/stream`: tiến độ SSE.
- `POST /v1/projects/{id}/draft`: lưu draft đã chỉnh.
- `POST /v1/projects/{id}/runs`: chạy mới hoặc tiếp tục pipeline.
- `GET /v1/projects/{id}/files/{artifact}`: stream/download artifact.

## Cấu hình môi trường

Không đặt secret trực tiếp trong Compose hoặc source code. Development dùng `.env`; production nên inject từ secret manager hoặc file `.env.production` có quyền truy cập hạn chế.

| Nhóm | Biến bắt buộc chính |
| --- | --- |
| PostgreSQL | `DATABASE_URL` |
| Redis/TaskIQ | `REDIS_PASSWORD`, `REDIS_URL`, `TASKIQ_BROKER_URL`, `TASKIQ_QUEUE_NAME` |
| S3-compatible | `MINIO_ENDPOINT`, `MINIO_BUCKET_NAME`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_REGION` |
| Gateway | `PUBLIC_APP_URL`, `CURSOR_SIGNING_SECRET`, `EDU_MEDIA_RUNTIME_DIR`, `LOCAL_WORKSPACE_ROOT`, `EDU_MEDIA_ASSETS_DIR` |
| Video AI | `VIDEO_LLM_BASE_URL`, `VIDEO_LLM_API_KEY`, `VIDEO_VLM_MODEL_NAME`, `VIDEO_SCRIPT_LLM_MODEL_NAME`, `VIDEO_OVERLAY_LLM_MODEL_NAME` |
| Poster AI | `POSTER_LLM_BASE_URL`, `POSTER_LLM_API_KEY`, `POSTER_IMAGE_MODEL` |
| TTS | `TTS_BASE_URL`, `TTS_REFERENCE_AUDIO_PATH`, `TTS_REFERENCE_TEXT` |

Xem toàn bộ biến và giá trị mẫu an toàn tại `.env.example` và `.env.production.example`.

## Bảo mật production

Ứng dụng chủ động không có authentication. Vì vậy không công khai trực tiếp port `8111` ra Internet nếu hạ tầng phía trước chưa bảo vệ nó.

- Bắt buộc TLS tại ingress/reverse proxy.
- Áp dụng API key/OAuth/mTLS, IP allowlist và rate limit ở gateway hạ tầng nếu endpoint không thực sự public.
- `CORS_ORIGINS` chỉ giới hạn browser origin, không phải cơ chế xác thực.
- Không commit `.env`, thư mục `secrets`, runtime, log, file IDE hoặc file agent.
- Dùng credential S3/PostgreSQL theo least privilege; xoay vòng ngay nếu nghi ngờ bị lộ.
- Giới hạn network để database, Redis và S3 private endpoint chỉ nhận traffic cần thiết.
- Thu thập log container nhưng không log request body, ảnh/video hoặc secret.

## Vận hành

```bash
# Theo dõi log
docker compose --env-file .env.production -f infra/docker/production.compose.yml logs -f --tail=200 backend worker

# Cập nhật image/source và restart an toàn
docker compose --env-file .env.production -f infra/docker/production.compose.yml up -d --build

# Kiểm tra gateway
curl --fail http://127.0.0.1:8111/v1/health/live
curl --fail http://127.0.0.1:8111/v1/health
```

Backup PostgreSQL và bucket S3 theo chính sách hạ tầng. Redis chứa queue/event tạm thời; khi restart worker, hệ thống sẽ phục hồi các run chưa hoàn tất từ trạng thái PostgreSQL.

## Kiểm tra source

```bash
pip install -e '.[worker]' pytest ruff
ruff check src tests
pytest -q
```

Không đưa credential thật vào fixture hoặc test snapshot.
