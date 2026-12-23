# Tri-fold F&B Geometric (`trifold-fnb-geometric`)

> **Nguồn:** Mẫu do người dùng cung cấp (`preview.jpg`)

## 1. Tổng quan & Ứng dụng phù hợp
- **Phong cách:** Hiện đại, năng động, giàu tương phản, thiên về chuyển đổi khuyến mãi (promo-driven).
- **Ngành hàng phù hợp:** F&B (nhà hàng, quán ăn, đồ ăn nhanh, cafe, trà sữa), bán lẻ tiêu dùng nhanh (FMCG), cửa hàng thực phẩm, voucher khai trương.
- **Mục tiêu chiến dịch:** Thu hút sự chú ý nhanh bằng ảnh món ăn tròn bắt mắt, nhấn mạnh ưu đãi giảm giá lớn (`GIẢM 50%`) và điều hướng khách quét mã QR / gọi hotline đặt hàng.

## 2. Quy cách & Gấp (Format & Fold)
- **Định dạng:** Brochure gấp 3 (Tri-fold), in 2 mặt.
- **Kích thước chuẩn:** A4 ngang trải phẳng (297 × 210 mm), gấp thành 3 cột (mỗi mặt ~99 × 210 mm; mặt gấp trong hụt 2–3 mm để đóng khít).
- **Chế độ màu in:** CMYK, độ phân giải 300 DPI, tràn lề (bleed) 3 mm.

## 3. Bảng màu (Color Palette)
| Vai trò | Tên màu | Mã Hex | Ứng dụng |
| :--- | :--- | :--- | :--- |
| Primary (Ấm) | Cam nổi bật | `#E67E22` | Mảng tam giác chéo góc bìa trên, vòng tròn nền QR |
| Primary Light | Cam vàng tươi | `#F39C12` | Điểm nhấn phụ, biểu tượng mũi tên ruy-băng, viền logo |
| Secondary (Mát) | Xanh ngọc Teal | `#00ACC1` | Mảng chéo cạnh phải bìa trước & đáy panel trái, viền khung giá/CTA, chữ tiêu đề |
| Secondary Soft | Xanh ngọc sáng | `#1ABC9C` | Biến thể hover/viền phụ trong bản digital |
| Neutral Dark | Xám than đậm | `#333333` | Văn bản mô tả chính, mảng hình học đối trọng ở mép trên giữa |
| Background | Trắng tinh | `#FFFFFF` / `#F7F7F7` | Nền chính giúp ảnh món ăn và chữ nổi bật |

## 4. Hệ chữ (Typography)
- **Tiêu đề chính / Khuyến mãi:** Sans-serif đậm, nét gọn hiện đại (gợi ý tiếng Việt: `Montserrat`, `Be Vietnam Pro`, `Oswald` uppercase cho tag năm/ưu đãi).
- **Nội dung mô tả:** Sans-serif dễ đọc (`Inter`, `Roboto`, `Be Vietnam Pro` Regular, 8–9.5pt khi in).
- **Phân cấp:**
  - Con số ưu đãi (`GIẢM 50%`): Rất lớn, đóng khung viền mảnh teal, dễ quét trong 1 giây.
  - Tiêu đề mục (`THỨC ĂN NGON`, tên thương hiệu): Uppercase, Bold, màu cam hoặc teal.
  - Hotline (`Call: ...`): Cỡ vừa-lớn, đóng khung viền bo góc nhẹ hoặc viền chữ nhật teal.

## 5. Giải phẫu bố cục (Layout Anatomy)
1. **Panel trái (Mặt trong / Cánh gấp):**
   - Khối chữ giới thiệu ở trên và dưới (có tiêu đề uppercase đậm + đoạn ngắn).
   - Giữa panel là cụm **2 ảnh món ăn cắt tròn (circular crop)** xếp lệch chéo nhẹ, viền trắng dày + đường viền màu mảnh tạo chiều sâu.
   - Đáy panel có mảng tam giác chéo màu teal `#00ACC1` neo thị giác.
2. **Panel giữa (Mặt lưng / Thông tin liên hệ):**
   - Đỉnh panel có họa tiết mũi tên/thanh vát chéo màu cam–xám đậm hướng vào tâm.
   - Nửa trên: Khung viền chữ nhật màu teal chứa text khuyến mãi nổi bật (`GIẢM 50%`).
   - Tâm panel: **Vòng tròn cam lớn (`#E67E22`)** ôm chính giữa là **mã QR vuông nền trắng**.
   - Nửa dưới: Tên thương hiệu (uppercase teal) + địa chỉ/email/website căn giữa + **khung hotline** viền teal nổi bật ở chân trang.
3. **Panel phải (Bìa trước):**
   - Góc trên phủ mảng tam giác/chéo màu cam `#E67E22`, đặt logo dạng khung line trắng mảnh (`LOGO SHOP`).
   - Sườn phải có mảng tam giác chéo teal `#00ACC1` tạo thế kẹp chéo năng động.
   - Giữa bìa: **2 ảnh món ăn cắt tròn** kích thước khác nhau (1 lớn trên-trái, 1 vừa dưới-phải), viền trắng sạch.
   - Dưới cụm ảnh: Nhãn năm/tag đóng khung (`2019`) + tiêu đề cam/teal + đoạn giới thiệu ngắn.

## 6. Yếu tố đồ họa & Gợi ý CSS/SVG
- **Mảng chéo hình học:** `clip-path: polygon(...)` cho các góc cam/teal ở bìa và chân trang.
- **Khung ảnh tròn xếp lớp:** `border-radius: 50%; border: 4px solid #fff; box-shadow: 0 0 0 2px #00ACC1;`
- **Badge QR tròn nổi bật:** Vòng tròn cam `border-radius: 50%`, padding rộng để giữ vùng trắng an toàn (quiet zone) quanh QR.
- **Khung ưu đãi & Hotline:** Viền mảnh `border: 1.5px solid #00ACC1; background: transparent; color: #00ACC1;`

## 7. Nên & Không nên (Do's & Don'ts)
- **Nên:** Dùng ảnh món ăn/sản phẩm chụp góc trên hoặc cận cảnh sắc nét, độ bão hòa màu cao để hòa hợp với cam–teal; luôn giữ khoảng trắng an toàn quanh mã QR.
- **Nên:** Giới hạn 1 thông điệp ưu đãi chính ở panel giữa để mắt người đọc đi theo trình tự *Ưu đãi → QR → Gọi điện*.
- **Không nên:** Đưa thêm quá 3 màu chủ đạo hoặc nhồi nhét đoạn văn quá dài làm mất tính thoáng của nền trắng.
- **Không nên:** Để dải chữ màu đè ngang làm rối ảnh món ăn (ưu tiên nhãn tag gọn hoặc đặt chữ bên ngoài vòng tròn ảnh).

## Preset thuộc tính hệ thống

- `spread_style`: `diagonal_ribbon`
- `layout_variant`: `cards`
- `background_style`: `diagonal_prism`
- `image_shape`: `circle`
- `image_placement`: `top`
- `information_style`: `tiles`
- `shape_language`: `angular`
- `decorative_language`: `geometric`
