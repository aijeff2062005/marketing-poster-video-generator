# Edu Media database schema

PostgreSQL là nguồn dữ liệu bền vững duy nhất của gateway và worker. Artifact
binary không lưu trong database mà nằm trong MinIO.

## `projects`

- `project_id`: khóa chính public.
- `mode`: `full` hoặc `overlay`.
- `execution_mode`: `review` hoặc `auto`.
- `status`, `error`, `state_revision`.
- `title`, `campus_brief`, `style`, `template_id`.
- `created_at`, `updated_at`.

Project không có owner vì API không có authentication.

## `posters`

- `poster_id`: khóa chính public.
- `status`: `queued`, `processing`, `completed` hoặc `failed`.
- `model`: model image generation đã sử dụng.
- `payload`: prompt, output size, private reference metadata và generated output.
- `error`, `created_at`, `updated_at`.

## `project_runtime`

- `session_id`: khóa chính và foreign key tới `projects`.
- `active_run_id`: ID run đang hoạt động, có unique index.
- `payload`: JSON chứa artifact map, file metadata, draft cache, run và stage state.
- `created_at`, `updated_at`.

Các field project chính không lặp trong runtime payload; khi đọc, store hydrate từ
`projects`.

## Artifact storage

MinIO object keys được namespace dưới `*/namespaces/public/projects/{resource_id}`. Metadata
gồm filename, content type, size và SHA-256 được lưu trong runtime payload.

## Redis

Redis chỉ giữ TaskIQ queue và project event stream. Mất Redis không được làm mất
project state vì trạng thái chuẩn nằm ở PostgreSQL.
