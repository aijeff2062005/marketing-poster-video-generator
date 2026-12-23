# Nature Concentric Arc Flyer (`nature-concentric-arc`)

> **Nguồn:** Mẫu do người dùng cung cấp (`preview.jpg`)

## 1. Tổng quan & Ứng dụng phù hợp
- **Phong cách:** Chuyên nghiệp, hiện đại, có cấu trúc đường cong hình học đồng tâm (concentric arcs) rõ ràng.
- **Ngành hàng phù hợp:** Môi trường, du lịch sinh thái, bất động sản xanh, lâm nghiệp, công ty tư vấn bền vững, trung tâm giáo dục/dịch vụ cộng đồng.
- **Mục tiêu chiến dịch:** Giới thiệu dịch vụ (`OUR SERVICES`) kèm quy trình đánh số (`1`, `2`), thông tin liên hệ và mã QR quét nhanh.

## 2. Quy cách (Format)
- **Định dạng:** Tờ rơi/Flyer dọc 1 mặt.
- **Kích thước chuẩn:** A4 dọc (210 × 297 mm) hoặc A5 dọc (148 × 210 mm).

## 3. Bảng màu (Color Palette)
| Vai trò | Tên màu | Mã Hex | Ứng dụng |
| :--- | :--- | :--- | :--- |
| Primary Deep | Xanh thông đậm | `#1E5631` | Lớp cung tròn góc trái trên, tiêu đề chính dòng 1, nền pill `OUR SERVICES`, chân trang phải |
| Primary Mid | Xanh rừng vừa | `#2D7A43` | Lớp cung đồng tâm thứ 2, chân trang trái |
| Accent Fresh | Xanh lá tươi | `#52B75B` | Chữ tiêu đề dòng 2 (`FLYER`), dải cung nhấn mảnh đáy, số thứ tự pill (`1`, `2`), vòng icon |
| Surface | Trắng tinh | `#FFFFFF` | Nền nội dung chính & khung mã QR |
| Body Text | Xám đậm | `#444444` | Văn bản mô tả ngắn |

## 4. Hệ chữ (Typography)
- **Tiêu đề chính (2 sắc độ):** Sans-serif đậm gọn (`Poppins`, `Montserrat`, `Be Vietnam Pro` ExtraBold/Bold):
  - Dòng 1: `NATURE` — `#1E5631` (đậm, sát nét).
  - Dòng 2: `FLYER` — `#52B75B` (giãn chữ nhẹ `letter-spacing: 0.14em`).
- **Nhãn section (`OUR SERVICES`):** Chữ trắng uppercase, đậm, căn giữa bên trong thanh pill bo tròn nền `#1E5631`.
- **Số thứ tự (`1`, `2`):** Chữ trắng rõ trong viên thuốc dọc màu xanh lá `#52B75B`.

## 5. Giải phẫu bố cục (Layout Anatomy)
1. **Header (đường cong đối xứng lệch):**
   - **Góc trái trên:** Hệ thống **3 cung tròn đồng tâm xanh đậm–vừa** phủ góc, đặt logo hình thoi trắng + tên `LOGO` nổi bật.
   - **Góc phải trên:** **Ảnh tròn lớn (circle-cropped forest photo)** cắt gọn góc trên-phải. Ôm sát viền dưới-trái của ảnh là **1 đường cung mảnh màu xanh lá có 2 chấm tròn ở hai đầu mút (dot-ended arc)**.
2. **Tiêu đề & Mở đầu (giữa-trái):**
   - Tiêu đề 2 dòng `NATURE / FLYER` + gạch ngang xanh mảnh bên dưới + đoạn giới thiệu ngắn 3–4 dòng.
3. **Khu vực dịch vụ (chia 2 cột không đối xứng nhẹ):**
   - **Cột trái:** Thanh pill `OUR SERVICES` (`#1E5631`) → bên dưới là 2 mục kèm **icon tròn màu xanh lá** (tái chế, chiếc lá…) + tiêu đề đậm + mô tả ngắn.
   - **Cột phải:** 2 mục dịch vụ gọn ngay dưới ảnh tròn → vạch phân cách xanh đậm → 2 mục đánh số với **thẻ pill dọc bo tròn màu `#52B75B` ghi số `1`, `2`**.
4. **Footer (sóng bất đối xứng + QR):**
   - Hai khối sóng giao nhau: trái thấp (`#2D7A43` chứa `Contact us:` + số điện thoại, website, email kèm icon tròn trắng) và phải nhô sóng xanh lá tươi (`#52B75B` ôm lớp `#1E5631`) chứa **mã QR vuông rõ nét** ở góc phải.

## 6. Yếu tố đồ họa & Gợi ý CSS/SVG
- **Dot-ended arc:** SVG `<path>` dạng cung tròn (`stroke: #1E5631; stroke-width: 2; fill: none`) kết thúc bằng 2 `<circle r="6" fill="#1E5631"/>`.
- **Numbered vertical pill:** `border-radius: 999px; width: 22px; min-height: 44px; background: #52B75B; color: #fff; display: grid; place-items: center;`.
- **Cung đồng tâm:** Các thẻ `border-radius: 50%` đặt `position: absolute` ở góc âm (`top: -120px; left: -120px`) với độ trong suốt/màu sắc xếp lớp.

## 7. Nên & Không nên (Do's & Don'ts)
- **Nên:** Giữ đường cung mảnh có 2 chấm tròn bao quanh ảnh để liên kết mắt giữa phần ảnh trên và nội dung dịch vụ dưới.
- **Nên:** Đặt mã QR trên nền sáng hoặc đảm bảo quiet zone tối thiểu 4px trắng xung quanh để quét dễ trên giấy in.
- **Không nên:** Thay ảnh tròn góc phải bằng ảnh vuông sắc cạnh làm phá vỡ ngôn ngữ hình tròn/cung đồng tâm của toàn bộ tờ rơi.

## Preset thuộc tính hệ thống

- `layout_variant`: `split`
- `background_style`: `wave_top`
- `image_shape`: `circle_dashed`
- `image_placement`: `top`
- `information_style`: `numbered`
- `shape_language`: `organic`
- `decorative_language`: `organic`
