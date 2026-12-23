# Editorial Storytelling Leaflet (`editorial-storytelling`)

> **Nguồn:** Nghiên cứu xu hướng Editorial Flyer / Broadsheet Mini 2025–2026.

## 1. Tổng quan & Ứng dụng phù hợp
- **Phong cách:** Giống một trang mở đầu tạp chí nghệ thuật hoặc phụ san văn hóa. Nhấn mạnh **câu chuyện, cảm xúc và chiều sâu thương hiệu** hơn là khuyến mãi ồn ào.
- **Ngành hàng phù hợp:** Triển lãm, workshop sáng tạo, thương hiệu cà phê đặc sản (specialty coffee), thời trang thủ công, trường học/học thuật, bất động sản boutique, sách/văn hóa.

## 2. Quy cách (Format)
- **Định dạng:** A4/A5 dọc 1 mặt hoặc gấp đôi kiểu mini-broadsheet.

## 3. Bảng màu (Color Palette)
| Vai trò | Tên màu | Mã Hex | Ứng dụng |
| :--- | :--- | :--- | :--- |
| Background | Giấy kem cổ điển | `#FAF7F2` | Nền chính êm mắt |
| Primary Text | Mực đen ấm | `#201E1B` | Tiêu đề serif, văn bản chính |
| Accent | Xanh cổ vịt trầm (hoặc Đỏ rượu) | `#2B4C48` | Đường kẻ nhấn, pull quote, nhãn chuyên mục |
| Muted | Xám nâu | `#6F6A61` | Caption, ngày tháng, metadata |
| Rule | Be xám mảnh | `#D7D0C5` | Đường phân chia cột và section |

## 4. Hệ chữ (Typography)
- **Display & Pull Quote:** Serif giàu cá tính (`Playfair Display`, `Cormorant Garamond`, `Newsreader`).
- **Eyebrow & Caption:** Sans-serif mảnh uppercase, `letter-spacing: 0.18em`.
- **Body copy:** Serif dễ đọc hoặc sans mảnh, `line-height: 1.65`.

## 5. Giải phẫu bố cục (Layout Anatomy)
1. **Masthead nhỏ ở đỉnh:** Kẻ ngang kép trên/dưới giống đầu trang báo/tạp chí (Số phát hành | Tên thương hiệu | Ngày/Mùa).
2. **Oversized Headline:** Tiêu đề 2–3 dòng chiếm chiều ngang đầy đủ, kết hợp chữ nghiêng nhấn 1 cụm từ khóa.
3. **Hero Photo + Caption:** 1 ảnh tỷ lệ ngang hoặc 4:3 lớn, góc vuông, kèm chú thích nhỏ căn phải bên dưới.
4. **2-Column Editorial Copy + Pull Quote:** Nội dung ngắn gọn chia 2 cột có đường kẻ dọc mảnh ở giữa; lồng 1 trích dẫn (pull quote) nổi bật bằng font serif nghiêng cỡ lớn.
5. **Minimal Event/CTA Footer:** Thông tin thời gian, địa điểm, đường link/QR gọn gàng dưới đường kẻ mảnh.

## 6. Yếu tố đồ họa & Gợi ý CSS/SVG
- **Double rule masthead:** `border-top: 2px solid #201E1B; border-bottom: 1px solid #201E1B; padding: 8px 0;`.
- **Multi-column editorial:** `column-count: 2; column-gap: 28px; column-rule: 1px solid #D7D0C5;`.

## 7. Nên & Không nên (Do's & Don'ts)
- **Nên:** Giữ giọng văn tự nhiên, có nhịp kể chuyện; chọn ảnh chụp ánh sáng dịu, màu film tự nhiên.
- **Không nên:** Chèn các badge ngôi sao khuyến mãi hay khung viền sặc sỡ phá vỡ chất thơ editorial.

## Preset thuộc tính hệ thống

- `layout_variant`: `editorial`
- `background_style`: `ribbon_header`
- `image_shape`: `cut`
- `image_placement`: `background`
- `information_style`: `timeline`
- `shape_language`: `editorial`
- `decorative_language`: `editorial`
