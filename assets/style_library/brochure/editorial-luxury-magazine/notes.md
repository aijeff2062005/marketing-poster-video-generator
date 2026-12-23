# Editorial Luxury Magazine Brochure (`editorial-luxury-magazine`)

> **Nguồn:** Nghiên cứu xu hướng thiết kế Brochure 2025–2026 (Editorial-Led & Freeform Grids, Minimalist Luxury).

## 1. Tổng quan & Ứng dụng phù hợp
- **Phong cách:** Cao cấp, lấy cảm hứng từ tạp chí thời trang/kiến trúc (Kinfolk, Cereal, Wallpaper*). Lưới bất đối xứng tự do (freeform grid), nhiều khoảng trắng thở (generous negative space), nhịp đọc kể chuyện chậm rãi.
- **Ngành hàng phù hợp:** Bất động sản hạng sang, khách sạn/resort 5 sao, kiến trúc – nội thất, thời trang/trang sức, thẩm mỹ viện cao cấp, triển lãm nghệ thuật, giáo dục quốc tế.
- **Tệp tham chiếu kèm theo:** `template.html` (mẫu bi-fold 2 trang HTML/CSS có thể xuất PDF).

## 2. Quy cách & Gấp (Format & Fold)
- **Định dạng:** Brochure gấp đôi (Bi-fold) hoặc dạng Booklet nhỏ (8–12 trang).
- **Kích thước chuẩn:** A4 ngang gấp đôi thành A5 dọc (148 × 210 mm) hoặc A3 gấp đôi thành A4 dọc (210 × 297 mm).
- **Chất liệu / Hoàn thiện gợi ý:** Giấy mỹ thuật không tráng phủ (uncoated cotton/textured paper 160–250gsm), ép kim mờ (matte foil) hoặc dập chìm (blind deboss) cho logo bìa.

## 3. Bảng màu (Color Palette)
| Vai trò | Tên màu | Mã Hex | Ứng dụng |
| :--- | :--- | :--- | :--- |
| Surface | Kem ngà giấy ấm | `#F8F5F0` | Nền chính tạo cảm giác sang trọng, ấm áp |
| Surface Alt | Trắng giấy sáng | `#FFFFFF` | Khung nội dung phụ hoặc trang đối lập |
| Primary Dark | Than mực sâu | `#1C1917` | Tiêu đề chính, body copy, đường kẻ mảnh |
| Accent | Vàng sâm-panh / Đồng | `#B08D57` | Số trang, nhãn danh mục nhỏ, đường hairline nhấn, tag `ISSUE` |
| Muted | Xám đá ấm | `#6B6560` | Chú thích ảnh, eyebrow text, thông tin phụ |
| Divider | Kem cát mảnh | `#DFD8CE` | Đường kẻ ngang chia mục editorial |

## 4. Hệ chữ (Typography)
- **Tiêu đề Display:** Serif tương phản cao, thanh lịch (`Playfair Display`, `Cormorant Garamond`, `Newsreader` Regular/Italic — hỗ trợ tốt tiếng Việt).
- **Body & Nhãn kỹ thuật:** Sans-serif hiện đại mảnh gọn (`Inter`, `Be Vietnam Pro` Light/Regular, nhãn uppercase giãn chữ `letter-spacing: 0.16em`).
- **Phân cấp:** Cỡ chữ tiêu đề lớn (36–56pt) kết hợp body nhỏ vừa tinh tế (9.5–10.5pt) và `line-height` rộng (`1.65`).

## 5. Giải phẫu bố cục (Layout Anatomy)
1. **Trang bìa / Cột trái (Spread Left):**
   - Eyebrow nhỏ trên cùng (`COLLECTION 2026 — NO. 04`) + số issue.
   - Tiêu đề serif khổ lớn, ngắt dòng nghệ thuật (kết hợp 1 từ nghiêng italic).
   - Ảnh kiến trúc/sản phẩm đặt lệch khung (offset) kèm caption nhỏ kiểu tạp chí ở dưới.
2. **Trang trong / Cột phải (Spread Right):**
   - Mở đầu bằng **pull quote (trích dẫn nổi bật)** cỡ lớn hoặc chỉ số định vị.
   - Đoạn văn editorial 2 cột thoáng, có khoảng cách dòng lớn.
   - Bảng thông số tối giản chỉ dùng đường kẻ ngang (`border-bottom`), không đóng khung hộp nặng nề.
   - Footer tinh tế: Tên thương hiệu + **mã QR tối giản** đồng bộ màu than/vàng đồng dẫn về landing page/AR tour.

## 6. Yếu tố đồ họa & Gợi ý CSS/SVG
- **Hairline dividers:** `border-top: 1px solid #DFD8CE;` — tuyệt đối hạn chế `box-shadow` nặng.
- **Asymmetric grid:** `grid-template-columns: 1.15fr 0.85fr; gap: 40px;`.
- **Editorial figure caption:** Chữ nhỏ `10px`, uppercase, `letter-spacing: 0.12em`, màu `#6B6560`.

## 7. Nên & Không nên (Do's & Don'ts)
- **Nên:** Để tối thiểu 35–45% diện tích là khoảng trắng/nền kem; ưu tiên 1 ảnh lớn chất lượng cao thay vì ghép nhiều ảnh nhỏ.
- **Không nên:** Dùng nút CTA sặc sỡ, màu neon, hoặc bo góc tròn kiểu ứng dụng trò chơi.

## Preset thuộc tính hệ thống

- `spread_style`: `editorial_clean`
- `layout_variant`: `editorial`
- `background_style`: `editorial_gradient`
- `image_shape`: `square`
- `image_placement`: `center`
- `information_style`: `timeline`
- `shape_language`: `editorial`
- `decorative_language`: `editorial`
