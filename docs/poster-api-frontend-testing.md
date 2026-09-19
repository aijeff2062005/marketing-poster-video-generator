# Poster API – Hướng dẫn test cho Frontend

## Swagger UI

Khi backend chạy trên máy local, mở:

```text
http://localhost:8111/docs
```

Nếu frontend chạy trên máy khác, thay `localhost` bằng IP hoặc domain của máy chạy backend.

## Tạo poster

```http
POST /v1/posters
Content-Type: multipart/form-data
```

### Form fields

| Field | Kiểu | Bắt buộc | Giá trị / mô tả |
|---|---|---:|---|
| `prompt` | string | Có | Nội dung/mô tả poster, tối đa 4000 ký tự |
| `mode` | string | Có | Dùng `ai` để tạo bằng AI |
| `aspect_ratio` | string | Không | `1:1`, `4:5`, `16:9`, hoặc `9:16` |
| `image_size` | string | Không | `1K` hoặc `2K` |
| `images` | File[] | Không | Ảnh tham chiếu JPEG/PNG/WebP; tối đa 10 ảnh, 10 MB/ảnh, 30 MB tổng |

Frontend phải gửi nhiều ảnh bằng cách lặp lại cùng key `images` trong `FormData`.

### Ví dụ JavaScript

```javascript
const formData = new FormData()

formData.append("prompt", prompt)
formData.append("mode", "ai")
formData.append("aspect_ratio", "16:9")
formData.append("image_size", "1K")

for (const image of selectedImages) {
  formData.append("images", image)
}

const response = await fetch(`${API_BASE_URL}/v1/posters`, {
  method: "POST",
  body: formData,
})

const posterJob = await response.json()
```

Không tự set header `Content-Type`; trình duyệt sẽ tự thêm boundary cho `FormData`.

### Response thành công

API trả HTTP `202 Accepted` và thông tin job, gồm `poster_id` và trạng thái ban đầu, thường là `queued`.

```json
{
  "poster_id": "poster-id",
  "status": "queued",
  "aspect_ratio": "16:9"
}
```

## Kiểm tra trạng thái job

```http
GET /v1/posters/{poster_id}
```

Frontend polling endpoint này cho đến khi `status` là `completed` hoặc `failed`.

Khi hoàn tất, response có `image_url` và `aspect_ratio`. Có thể lấy ảnh trực tiếp bằng:

```http
GET /v1/posters/{poster_id}/image
```

## Kiểm tra BUG-03

Frontend cần kiểm tra request `POST /v1/posters` trong DevTools → Network:

```text
aspect_ratio=1:1
aspect_ratio=4:5
aspect_ratio=16:9
aspect_ratio=9:16
```

Nếu request không có field `aspect_ratio`, frontend cần bổ sung dropdown chọn tỷ lệ và gửi field này trong `FormData`.

Backend hiện đã nhận và truyền `aspect_ratio` sang AI Gateway. Mỗi ảnh reference tối đa 10 MB và tổng dung lượng tối đa 30 MB.
