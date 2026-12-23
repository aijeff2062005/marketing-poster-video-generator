# Tri-fold Eco Botanical (`trifold-eco-botanical`)

> **Nguồn:** Mẫu do người dùng cung cấp (`preview.jpg`)

## 1. Tổng quan & Ứng dụng phù hợp
- **Phong cách:** Tươi mát, hữu cơ (organic), gần gũi thiên nhiên, minh họa thực vật tinh tế.
- **Ngành hàng phù hợp:** Thực phẩm sạch/organic, salad/healthy food, nông sản, trà thảo mộc, mỹ phẩm thiên nhiên, spa/wellness, chiến dịch xanh (ESG/bền vững).
- **Mục tiêu chiến dịch:** Xây dựng niềm tin về độ tươi sạch, lành mạnh và trách nhiệm môi trường.

## 2. Quy cách & Gấp (Format & Fold)
- **Định dạng:** Brochure gấp 3 (Tri-fold), in 2 mặt.
- **Kích thước chuẩn:** A4 ngang trải phẳng (297 × 210 mm), 3 panel (~99 × 210 mm/panel).
- **Gợi ý chất liệu:** Giấy mỹ thuật nhám (matte uncoated) hoặc giấy tái chế kraft trắng để tăng cảm giác organic.

## 3. Bảng màu (Color Palette)
| Vai trò | Tên màu | Mã Hex | Ứng dụng |
| :--- | :--- | :--- | :--- |
| Primary (Đậm) | Xanh rừng đậm | `#2E6B3E` | Nền đặc panel giữa, tiêu đề panel trái, vòng tròn logo bìa, icon lá |
| Accent (Tươi) | Xanh lá mạ / Lime | `#7CB342` | Mảng nền chéo nhấn bìa trước, lá trang trí điểm xuyết |
| Accent Soft | Xanh chanh sáng | `#8BC34A` | Chi tiết lá minh họa nhỏ, điểm nhấn tương phản trên nền xanh đậm |
| Surface | Trắng ngà sạch | `#F7F9F7` | Nền panel trái và phần góc vát bìa trước |
| Text On Dark | Trắng tinh | `#FFFFFF` | Chữ, đường nét minh họa cành lá trên nền `#2E6B3E` |
| Text On Light | Xám xanh đậm | `#37474F` | Đoạn văn mô tả trên nền sáng |

## 4. Hệ chữ (Typography)
- **Tiêu đề chính / Tagline:** Sans-serif đậm, hiện đại (`Montserrat`, `Be Vietnam Pro` Bold/ExtraBold, uppercase, kèm gạch chân mảnh bên dưới).
- **Logo / Emblem:** Có thể kết hợp chữ viết tay/script thanh lịch (`Playfair Display Italic`, `Great Vibes` hoặc monogram tròn).
- **Nội dung:** Sans-serif gọn nhẹ, thoáng dòng (`line-height: 1.55`), cỡ chữ 8.5–9.5pt khi in.

## 5. Giải phẫu bố cục (Layout Anatomy)
1. **Panel trái (Nội dung điểm mạnh):**
   - Nền trắng ngà `#F7F9F7`.
   - Đỉnh: Tiêu đề `YOUR TAGLINE` đậm màu `#2E6B3E` kèm đường gạch ngang ngắn.
   - Giữa: Danh sách 3 mục đặc điểm xếp dọc, mỗi mục đi kèm **1 icon chiếc lá/thực vật** bên trái và đoạn mô tả ngắn bên phải.
   - Đáy: Ảnh thực phẩm/thiên nhiên **cắt chéo góc** tràn sát cạnh đáy và cạnh phải panel.
2. **Panel giữa (Mặt lưng / Về chúng tôi & Liên hệ):**
   - Phủ kín nền xanh rừng `#2E6B3E`.
   - Đỉnh: **Khung ảnh tròn** (cảnh quan/nguyên liệu) làm điểm neo, xung quanh rải nhẹ họa tiết hoa lá đơn sắc trắng và xanh lime `#8BC34A`.
   - Giữa: Đoạn giới thiệu thương hiệu + địa chỉ, email, số điện thoại căn lề trắng sạch sẽ.
   - Đáy: Cụm **họa tiết line-art cành lá trắng** vẽ mảnh tạo cảm giác thủ công, mềm mại.
3. **Panel phải (Bìa trước):**
   - Nửa trên-giữa: Ảnh hero tràn lề (món salad/rau củ/không gian xanh tươi) phủ rộng, bo góc chéo xuống dưới.
   - Điểm giao cắt: **Logo tròn nền xanh đậm `#2E6B3E` có viền trắng mảnh**, đặt chồng (overlap) lên biên ảnh và khối nền trắng.
   - Đáy bìa: **Khối đa giác trắng vát góc (angled polygon)** kết hợp mảng tam giác xanh lime `#7CB342` ở sườn phải, chứa tiêu đề ngắn + gạch chân xanh đậm.

## 6. Yếu tố đồ họa & Gợi ý CSS/SVG
- **Đường cắt chéo (Diagonal cut):** `clip-path: polygon(0 28%, 100% 0, 100% 100%, 0 100%);` cho ảnh đáy panel trái và polygon mũi tên ngược ở đáy bìa trước.
- **Line-art thực vật:** Sử dụng SVG đơn nét (`stroke: #FFFFFF; stroke-width: 1.2; fill: none;`) rải nhẹ không che chữ.
- **Emblem chồng lớp:** Vòng tròn logo `position: relative; z-index: 2; margin-top: -36px; border: 3px solid #fff; border-radius: 50%;`.

## 7. Nên & Không nên (Do's & Don'ts)
- **Nên:** Ưu tiên ảnh chụp ánh sáng tự nhiên với tông xanh lá, rau củ tươi hoặc vật liệu mộc để đồng bộ bảng màu.
- **Nên:** Giữ độ tương phản cao cho chữ trắng trên nền `#2E6B3E` (không dùng `#8BC34A` cho chữ body nhỏ).
- **Không nên:** Rải quá nhiều họa tiết lá đè sát vùng văn bản gây rối mắt khi in cỡ nhỏ.
- **Không nên:** Dùng ảnh stock màu neon hoặc quá tối/bão hòa nhân tạo.

## Preset thuộc tính hệ thống

- `spread_style`: `organic_wave`
- `layout_variant`: `editorial`
- `background_style`: `wave_bottom`
- `image_shape`: `arch`
- `image_placement`: `top`
- `information_style`: `plain`
- `shape_language`: `organic`
- `decorative_language`: `organic`
