# Edu Media infrastructure

## Development

`app.compose.yml` self-host toàn bộ dependency cần cho local:

- PostgreSQL: video project, poster job và runtime state.
- Redis: TaskIQ queue và SSE events.
- Backend: FastAPI public gateway tại cổng `8111`.
- Worker: video VLM/LLM/TTS, Gemini poster, FFmpeg, Node.js và HyperFrames.

```bash
docker compose --env-file .env -f infra/docker/app.compose.yml up -d --build
```

Gateway phục vụ trực tiếp video và poster API, không yêu cầu xác thực người dùng.

## Production

`production.compose.yml` chỉ chạy backend, worker và Redis. PostgreSQL và storage
S3-compatible/MinIO-compatible là dịch vụ có sẵn bên ngoài stack.

```bash
copy .env.production.example .env.production
docker compose --env-file .env.production -f infra/docker/production.compose.yml up -d --build
```

Điền `DATABASE_URL`, `MINIO_ENDPOINT`, bucket/access key/secret, video/poster model
gateway và các secret còn lại trong `.env.production`. Bucket production phải tồn
tại sẵn; compose không tự tạo hoặc thay đổi bucket bên ngoài.
