# Nature Minimal Curve Flyer (`nature-minimal-curve`)

> **Nguồn:** Mẫu do người dùng cung cấp (`preview.jpg`)

## 1. Tổng quan & Ứng dụng phù hợp
- **Phong cách:** Tối giản, thoáng đãng (~60% diện tích là khoảng trắng sạch), biến thể nhẹ nhàng và tinh tế hơn của `nature-concentric-arc`.
- **Ngành hàng phù hợp:** Du lịch sinh thái cao cấp, spa/wellness, dịch vụ môi trường, kiến trúc xanh, tổ chức phi lợi nhuận, hội thảo/sự kiện xanh.
- **Mục tiêu chiến dịch:** Truyền tải thông điệp tinh gọn, sang trọng mà vẫn giữ được cấu trúc dịch vụ & quy trình rõ ràng.

## 2. Quy cách (Format)
- **Định dạng:** Tờ rơi/Leaflet dọc 1 mặt.
- **Kích thước chuẩn:** A4 dọc (210 × 297 mm) hoặc A5 dọc (148 × 210 mm).
- **Ưu thế in ấn:** Tiết kiệm mực (low-ink coverage), rất đẹp trên giấy mỹ thuật trắng ngà hoặc giấy tái chế mịn.

## 3. Bảng màu (Color Palette)
| Vai trò | Tên màu | Mã Hex | Ứng dụng |
| :--- | :--- | :--- | :--- |
| Primary Deep | Xanh rừng sâu | `#1B5E32` | Logo, dòng chữ `NATURE`, thanh pill `OUR SERVICES`, dải chân trang phải & góc sóng trái |
| Accent Fresh | Xanh lá tươi | `#5CB85C` | Dòng chữ `FLYER`, đường cong mảnh chấm tròn, tiêu đề nhỏ xanh, pill số `1`/`2`, sóng phụ đáy |
| Surface | Trắng tinh | `#FFFFFF` | Chiếm ~60% diện tích tổng thể, tạo cảm giác thoáng sạch |
| Body Text | Xám trung tính | `#555555` | Đoạn văn ngắn |

## 4. Hệ chữ (Typography)
- **Tiêu đề chính:** Sans-serif hiện đại (`Be Vietnam Pro`, `Montserrat`, `Plus Jakarta Sans`):
  - `NATURE` — `#1B5E32`, Bold, uppercase.
  - `FLYER` — `#5CB85C`, SemiBold/Bold, giãn chữ nhẹ.
- **Tiêu đề phụ & nhãn mục:** Chữ xanh tươi `#5CB85C` hoặc thanh pill xanh đậm `#1B5E32` chữ trắng.
- **Nội dung:** Nhẹ nhàng, tối đa 3–4 dòng mỗi mục để giữ nhịp khoảng trắng thoáng.

## 5. Giải phẫu bố cục (Layout Anatomy)
1. **Header bất đối xứng (khoảng 52% chiều cao trên):**
   - **Cột trái (~48%):** Nền trắng hoàn toàn — Logo hình thoi `#1B5E32` ở góc trên, 1 đoạn mô tả ngắn mở đầu, tiêu đề lớn `NATURE / FLYER` + vạch mảnh xanh, rồi **thanh pill `OUR SERVICES`** ngay bên dưới.
   - **Cột phải (~52%):** Một **mảng ảnh dọc kéo dài (rừng cây xanh)** được **cắt cong mềm hình chữ J/U lớn** chạy dọc từ mép trên xuống quá giữa trang. Bao song song bên ngoài biên cong là **1 đường mảnh xanh lá có 2 chấm tròn ở hai đầu (dot-ended accent curve)**.
2. **Nội dung chính (phần dưới-giữa, nền trắng thoáng):**
   - **Cột trái:** 2 mục dịch vụ kèm **icon tròn `#1B5E32`/`#5CB85C`** (tái chế, chiếc lá…) + tiêu đề xanh `#5CB85C`.
   - **Cột phải:** 2 bước/mục đánh số bằng **pill dọc bo tròn xanh lá (`1`, `2`)** + bên dưới cùng có thêm 1 mục phụ icon nhỏ gọn (như dấu chứng nhận/cam kết) tạo cân bằng.
3. **Footer tách đôi (Split curved footer):**
   - **Nửa trái:** Đồi sóng kép cong tròn nhô cao (lớp `#5CB85C` nằm sau, lớp `#1B5E32` phía trước) chứa `Contact us:` + hotline.
   - **Nửa phải:** Dải ngang xanh đậm `#1B5E32` phẳng gọn chứa email, website (icon tròn trắng) và **mã QR vuông rõ nét** ở góc phải ngoài cùng.

## 6. Yếu tố đồ họa & Gợi ý CSS/SVG
- **Khung ảnh cong dọc bên phải:** `border-bottom-left-radius: 90% 60%; overflow: hidden;` hoặc SVG `<clipPath>` uốn mềm ôm sát cạnh trên và cạnh phải trang.
- **Đường nhấn song song chấm tròn:** Vẽ SVG `<path>` bám cách biên cong ảnh ~12–16px với `stroke: #5CB85C; stroke-width: 1.5;`.
- **Khác biệt cốt lõi so với `nature-concentric-arc`:** Loại bỏ hoàn toàn mảng xanh đặc góc trái trên, kéo dài ảnh dọc sâu hơn và tăng tỷ lệ khoảng trắng để đạt vẻ thanh thoát, cao cấp.

## 7. Nên & Không nên (Do's & Don'ts)
- **Nên:** Giữ ít nhất 50–60% diện tích màu trắng; chỉ dùng 1 bức ảnh thiên nhiên/sản phẩm có chiều sâu dọc tốt.
- **Nên:** Giữ câu chữ cực ngắn gọn để không lấn vào đường cong xanh mảnh bên phải.
- **Không nên:** Thêm mảng nền màu phía sau logo góc trái trên (sẽ làm mất bản sắc minimalist của mẫu này).

## Preset thuộc tính hệ thống

- `layout_variant`: `editorial`
- `background_style`: `editorial_gradient`
- `image_shape`: `arch`
- `image_placement`: `bottom`
- `information_style`: `plain`
- `shape_language`: `minimal`
- `decorative_language`: `linework`
