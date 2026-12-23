# Swiss Grid Corporate Brochure (`swiss-grid-corporate`)

> **Nguồn:** Nghiên cứu hệ thống thiết kế International Typographic Style (Swiss Style) & Corporate B2B Report.

## 1. Tổng quan & Ứng dụng phù hợp
- **Phong cách:** Chuẩn mực, chính xác, khách quan tuyệt đối dựa trên **lưới toán học 12 cột (Swiss 12-column mathematical grid)**, chữ sans-serif sắc nét và khối màu hình học mạnh.
- **Ngành hàng phù hợp:** Tài chính – ngân hàng, tư vấn quản trị, kiểm toán, tập đoàn công nghiệp, đại học/giáo dục (chương trình đào tạo, báo cáo tuyển sinh), logistics, y tế chuyên khoa.
- **Tệp tham chiếu kèm theo:** `template.html`.

## 2. Quy cách & Gấp (Format & Fold)
- **Định dạng:** Bi-fold hoặc Tri-fold A4 chuẩn (có thể mở rộng thành Profile năng lực 4–16 trang).
- **Hệ lưới chuẩn:** 12 cột, lề đều 12–16 mm, gutter 4–6 mm. Mọi thành phần đều căn thẳng theo đường lưới (flush-left, ragged-right).

## 3. Bảng màu (Color Palette)
| Vai trò | Tên màu | Mã Hex | Ứng dụng |
| :--- | :--- | :--- | :--- |
| Primary Dark | Đen/Navy mực chuẩn | `#0F172A` | Nền khối hero phụ, tiêu đề chính, số liệu lớn |
| Accent Signal | Đỏ Thụy Sĩ (Signal Red) | `#D92B2B` | Điểm neo thị giác, vạch dọc chỉ mục, thanh nhấn, số thứ tự `01` |
| Neutral Light | Xám giấy kỹ thuật | `#F1F5F9` | Nền khối bảng biểu/KPI nhẹ |
| Surface | Trắng tinh | `#FFFFFF` | Nền trang chính |
| Border / Grid | Xám kẻ mảnh | `#CBD5E1` | Đường kẻ chia hàng dữ liệu và cột |
| Body Text | Xám slate đậm | `#334155` | Nội dung chính |

## 4. Hệ chữ (Typography)
- **Tất cả cấp bậc (Mono-family discipline):** Grotesk Sans-serif (`Inter`, `Helvetica Neue`, `Be Vietnam Pro`) kết hợp font monospace nhỏ (`JetBrains Mono`) cho mã số, ngày tháng, đơn vị KPI.
- **Quy tắc căn lề:** Căn trái thẳng hàng (left-aligned), độ tương phản cỡ chữ rất rõ ràng (tiêu đề 40–52px, chỉ số 32–44px, nội dung 10–11pt).

## 5. Giải phẫu bố cục (Layout Anatomy)
1. **Top Meta Bar:** Đường kẻ ngang mảnh + metadata căn đều 3 cột (`REPORT / 2026`, `DIVISION`, `REF: 01—04`).
2. **Hero Asymmetric Split:** Tiêu đề lớn bên trái (chiếm 7 cột) + khối màu đỏ/navy điểm nhấn chứa 1 chỉ số cốt lõi bên phải (5 cột).
3. **Structured KPI Strip:** 3–4 cột đều nhau phân cách bằng vạch dọc mảnh (`border-left`), hiển thị con số to rõ + nhãn giải thích 2 dòng.
4. **Core Content Modules:** Đánh số `01`, `02`, `03` màu đỏ Thụy Sĩ kèm đường kẻ ngang trên đầu mỗi module.
5. **Footer Band:** Nền `#0F172A`, bố trí thông tin liên hệ và QR theo đúng 12 cột.

## 6. Yếu tố đồ họa & Gợi ý CSS/SVG
- **Strict grid:** `display: grid; grid-template-columns: repeat(12, 1fr); gap: 16px;`.
- **Zero fluff:** Không bo góc tròn (dùng `border-radius: 0`), không đổ bóng `box-shadow`, không họa tiết trang trí thừa.

## 7. Nên & Không nên (Do's & Don'ts)
- **Nên:** Để dữ liệu, bảng so sánh, quy trình đánh số rõ ràng dẫn dắt người đọc doanh nghiệp.
- **Không nên:** Căn giữa toàn bộ văn bản hoặc dùng quá 1 màu nhấn (chỉ giữ `#D92B2B` làm điểm nóng duy nhất).

## Preset thuộc tính hệ thống

- `spread_style`: `horizontal_band`
- `layout_variant`: `split`
- `background_style`: `swiss_grid`
- `image_shape`: `square`
- `image_placement`: `top`
- `information_style`: `numbered`
- `shape_language`: `angular`
- `decorative_language`: `linework`
