# Minimalist Bento Card Leaflet (`minimalist-bento-card`)

> **Nguồn:** Nghiên cứu xu hướng bố cục Bento Grid / Modular Card hiện đại cho ấn phẩm truyền thông số & in.

## 1. Tổng quan & Ứng dụng phù hợp
- **Phong cách:** Hiện đại, ngăn nắp, thân thiện kiểu Apple/Linear. Toàn bộ thông tin được tổ chức thành các **thẻ bo góc đều đặn (bento cards)** nổi trên nền xám nhạt sạch sẽ — cực kỳ dễ quét mắt (scannable).
- **Ngành hàng phù hợp:** Giáo dục/tuyển sinh đại học (rất hợp với chiến dịch CRM/tuyển sinh như GDU), công nghệ, fintech, y tế/nha khoa, dịch vụ subscription, sự kiện ra mắt sản phẩm.
- **Tệp tham chiếu kèm theo:** `template.html`.

## 2. Quy cách (Format)
- **Định dạng:** Tờ rơi dọc A4/A5, ảnh truyền thông mạng xã hội (Zalo/Facebook/LinkedIn), hoặc landing mini PDF.

## 3. Bảng màu (Color Palette)
| Vai trò | Tên màu | Mã Hex | Ứng dụng |
| :--- | :--- | :--- | :--- |
| Canvas | Xám sương dịu | `#F2F4F7` | Nền tổng thể phía sau các thẻ |
| Card White | Trắng tinh | `#FFFFFF` | Thẻ thông tin chuẩn |
| Primary Brand | Xanh dương hoàng gia | `#1D4ED8` | Thẻ Hero/CTA nổi bật (dễ thay theo màu thương hiệu) |
| Accent Soft | Xanh trời rất nhạt | `#EFF6FF` | Thẻ nhấn phụ, nền icon |
| Dark Card | Xám than sâu | `#0F172A` | 1 thẻ tạo điểm neo tương phản (ví dụ thẻ QR / chỉ số vàng) |
| Text | Slate đậm / Phụ | `#0F172A` / `#475569` | Tiêu đề / mô tả |

## 4. Hệ chữ (Typography)
- **Display & Cards:** `Plus Jakarta Sans`, `Inter`, `Be Vietnam Pro` — kết hợp SemiBold/Bold cho con số & tiêu đề thẻ, Regular cho nội dung ngắn.

## 5. Giải phẫu bố cục (Layout Anatomy)
1. **Top Brand Row:** Logo bên trái + pill badge gọn bên phải (`TUYỂN SINH 2026` / `NEW RELEASE`).
2. **Hero Bento Row:** 1 thẻ rộng (2 cột) chứa headline + mô tả ngắn + nút CTA / lợi ích cốt lõi; cạnh bên là 1 thẻ ảnh hoặc thẻ màu thương hiệu nhấn 1 con số lớn (`98%`, `50+`).
3. **Middle Feature Grid (2×2 hoặc 3 cột):** Mỗi thẻ chứa 1 icon trong vòng tròn nền nhạt, 1 tiêu đề ngắn (3–5 từ), 1–2 dòng mô tả.
4. **Bottom Action Row:** Thẻ rộng liên hệ + **thẻ tối màu `#0F172A` riêng biệt chứa mã QR**.

## 6. Yếu tố đồ họa & Gợi ý CSS/SVG
- **Bento spacing:** `display: grid; gap: 12px;`, các thẻ `border-radius: 18px; border: 1px solid #E2E8F0; padding: 20px;`.
- **Dễ đổi theme:** Chỉ cần đổi 1 biến CSS `--accent` là áp dụng ngay cho mọi thương hiệu/chiến dịch khác nhau.

## 7. Nên & Không nên (Do's & Don'ts)
- **Nên:** Giữ khe hở (gap) giữa tất cả các thẻ bằng nhau hoàn toàn (ví dụ `12px` hoặc `16px`).
- **Không nên:** Nhét quá 3 dòng văn bản vào một thẻ nhỏ làm mất độ đều của lưới bento.

## Preset thuộc tính hệ thống

- `layout_variant`: `cards`
- `background_style`: `bento_modular`
- `image_shape`: `soft`
- `image_placement`: `top`
- `information_style`: `tiles`
- `shape_language`: `soft`
- `decorative_language`: `geometric`
