# Eco Double Wave Flyer (`eco-double-wave`)

> **Nguồn:** Mẫu do người dùng cung cấp (`preview.jpg` — gồm 2 biến thể màu: Emerald & Lime-Olive)

## 1. Tổng quan & Ứng dụng phù hợp
- **Phong cách:** Sạch sẽ, hiện đại, hữu cơ mềm mại với đường sóng kép đặc trưng.
- **Ngành hàng phù hợp:** Môi trường, dự án cộng đồng xanh, ESG/CSR, nông nghiệp bền vững, năng lượng tái tạo, chăm sóc sức khỏe, sự kiện thiện nguyện.
- **Mục tiêu chiến dịch:** Giới thiệu tổ chức/sứ mệnh, quy trình hoạt động (`How We Work?`) và thông tin liên hệ trên 1 trang gọn gàng.

## 2. Quy cách (Format)
- **Định dạng:** Tờ rơi/Leaflet dọc 1 mặt (hoặc 2 mặt đồng bộ).
- **Kích thước chuẩn:** A4 dọc (210 × 297 mm) hoặc A5 dọc (148 × 210 mm).

## 3. Bảng màu (Color Palette — 2 Biến thể)
### Biến thể A — Emerald Forest (Cổ điển, trầm tin cậy)
| Vai trò | Mã Hex | Ứng dụng |
| :--- | :--- | :--- |
| Primary Dark | `#1B6B2E` | Lớp sóng đậm, chân trang, tiêu đề nhấn |
| Primary Main | `#2E9E43` | Mảng nền header góc trái, dải sóng phụ, bullet icon |
| Surface | `#FFFFFF` | Nền nội dung chính giữa (~55% diện tích) |

### Biến thể B — Lime Olive (Trẻ trung, năng động)
| Vai trò | Mã Hex | Ứng dụng |
| :--- | :--- | :--- |
| Primary Dark | `#5D8A1E` | Lớp sóng đậm, chân trang, tiêu đề nhấn |
| Primary Main | `#99C221` | Mảng nền header góc trái, dải sóng phụ, bullet icon |
| Surface | `#FFFFFF` | Nền nội dung chính giữa |

- **Màu chữ phụ chung:** Xám đậm `#4A4A4A` (body copy), Trắng `#FFFFFF` (chữ trên header xanh và footer xanh).

## 4. Hệ chữ (Typography)
- **Tiêu đề Hero (3 tầng tương phản trọng lượng):**
  - Dòng 1: `SAVE THE` — Sans-serif nét mảnh/regular, uppercase.
  - Dòng 2: `NATURE` — Sans-serif rất đậm (ExtraBold/Black), uppercase.
  - Dòng 3: `TOGETHER` — **Kiểu chữ viền rỗng (outline / text-stroke)** trắng trên nền xanh, tạo điểm nhấn hiện đại.
- **Tiêu đề mục (Content headings):** Sans-serif kết hợp bold + regular/light 2 dòng (ví dụ: **About** / `OUR PLANE`, **How We** / `Work ?`, **our** `company`, **what** `we do ?`).
- **Nội dung:** Sans-serif sạch sẽ (`Inter`, `Be Vietnam Pro`, `Open Sans`, 9–10pt).

## 5. Giải phẫu bố cục (Layout Anatomy)
1. **Header (khoảng 35% chiều cao trên):**
   - Bên trái: Khối nền xanh phủ chéo lượn sóng mềm, chứa tiêu đề lớn 3 tầng (`SAVE THE / NATURE / TOGETHER`).
   - Bên phải: Ảnh chủ đề (bàn tay nâng mầm cây trên nền rừng mờ bokeh) **cắt theo đường cong lượn tròn mềm** với **đường viền sóng trắng kép (double wave stroke)** tách biệt rõ giữa chữ và ảnh.
   - Đáy header: Dải sóng uốn lượn 2 lớp chuyển tiếp êm xuống nền trắng.
2. **Body (khoảng 50% giữa — nền trắng thoáng):**
   - Chia **2 cột đều nhau (50% / 50%)** có khoảng hở cột rộng rãi (gutter).
   - **Hàng trên:** Cột trái (`About OUR PLANE` + đoạn văn ngắn) | Cột phải (`our company` + đoạn văn ngắn).
   - **Hàng dưới:** Cột trái (`How We Work?` + danh sách 4 ý với **chấm tròn xanh đặc nhỏ**) | Cột phải (`what we do?` + danh sách 3 ý với **vòng tròn xanh đồng tâm lớn hơn / icon bullet**).
3. **Footer (khoảng 15% đáy):**
   - 2 lớp sóng uốn ngược ở đáy (1 đường sóng mảnh xanh đậm vồng lên + mảng xanh chính bên dưới).
   - Chứa tiêu đề nhẹ `Get in touch` + 2 cụm liên hệ nằm ngang (icon điện thoại vuông trắng bo góc + icon địa chỉ/website).

## 6. Yếu tố đồ họa & Gợi ý CSS/SVG
- **Chữ viền rỗng (Outline text):** `color: transparent; -webkit-text-stroke: 1.5px #FFFFFF;`.
- **Đường sóng kép (Double wave):** Hai `<path>` SVG uốn hình chữ S lệch nhau 8–12px tạo dải viền trắng + dải xanh mỏng ôm biên header và footer.
- **Icon danh sách:** `list-style: none` kèm `::before` là chấm tròn đặc (`8px`) hoặc vòng tròn kép (`border: 4px solid #2E9E43; background: #fff`).

## 7. Nên & Không nên (Do's & Don'ts)
- **Nên:** Chọn biến thể Emerald cho tổ chức uy tín/cơ quan, chọn Lime-Olive cho chiến dịch giới trẻ/cộng đồng năng động.
- **Nên:** Giữ ảnh header có khoảng nền mờ (bokeh) hoặc độ tương phản rõ để nổi bật chủ thể mầm cây/sản phẩm.
- **Không nên:** Bỏ hiệu ứng mixed-weight + outline ở tiêu đề hero vì đây là dấu hiệu nhận diện chính của style.
- **Không nên:** Nhồi quá 2 cột ở phần nội dung giữa gây vỡ nhịp sóng thoáng.

## Preset thuộc tính hệ thống

- `layout_variant`: `hero`
- `background_style`: `wave_bottom`
- `image_shape`: `arch`
- `image_placement`: `top`
- `information_style`: `plain`
- `shape_language`: `organic`
- `decorative_language`: `organic`
