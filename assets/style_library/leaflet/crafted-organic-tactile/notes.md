# Crafted Organic & Tactile Leaflet (`crafted-organic-tactile`)

> **Nguồn:** Nghiên cứu xu hướng in ấn 2025–2026: *"Imperfect by Design" (The Human Touch)* & *Eco-Conscious Low-Ink Luxury*.

## 1. Tổng quan & Ứng dụng phù hợp
- **Phong cách:** Ấm áp, chân thật, mang đậm dấu ấn thủ công (artisan/human touch) để đối trọng với hình ảnh AI quá bóng bẩy. Ưu tiên **mật độ mực thấp (low-ink coverage)** để tôn vẻ đẹp tự nhiên của mặt giấy nhám.
- **Ngành hàng phù hợp:** Bakery/tiệm bánh thủ công, nông sản địa phương, cà phê rang xay, gốm/decor, mỹ phẩm thuần chay, spa thảo mộc, workshop thủ công, thương hiệu bền vững.

## 2. Quy cách (Format)
- **Định dạng:** A5 dọc, bưu thiếp (Postcard A6) hoặc tờ rơi giấy kraft/giấy tái chế có sớ.
- **Chất liệu gợi ý:** Giấy tái chế không tẩy trắng, giấy cotton, giấy bã mía hoặc giấy đá (stone paper), in mực đậu nành (soy-based ink).

## 3. Bảng màu (Color Palette)
| Vai trò | Tên màu | Mã Hex | Ứng dụng |
| :--- | :--- | :--- | :--- |
| Paper Base | Kem yến mạch / Giấy mộc | `#F5F0E8` | Nền mô phỏng giấy nhám tự nhiên |
| Primary Warm | Đất nung (Terracotta) | `#C05D42` | Tiêu đề nhấn, khung nhãn dán, họa tiết vẽ tay |
| Secondary Earth | Xanh xô thơm (Sage Green) | `#5F7464` | Nền badge, icon lá/cành minh họa, tiêu đề phụ |
| Ink Dark | Nâu than đậm (Espresso) | `#2D2621` | Chữ chính (mềm hơn đen tuyệt đối) |
| Soft Clay | Be đất nhạt | `#E6DCCD` | Khung nền nhẹ, vệt cọ/nhãn phụ |

## 4. Hệ chữ (Typography)
- **Tiêu đề:** Serif ấm áp, nét hơi tròn (`Fraunces`, `Lora`, `Merriweather` — hoặc viết tay chọn lọc cho 1 cụm từ nhỏ).
- **Nội dung:** Sans-serif thân thiện (`DM Sans`, `Be Vietnam Pro`, `Nunito Sans` Regular).

## 5. Giải phẫu bố cục (Layout Anatomy)
1. **Top Stamp / Badge:** Con dấu tròn/oval viền nét đứt (`HANDCRAFTED • EST. 2026`) ở góc trên.
2. **Organic Framed Visual:** Ảnh chụp thật (ánh sáng cửa sổ tự nhiên) đặt trong khung **vòm (arch)** hoặc khung bo góc bất đối xứng kiểu giấy xé.
3. **Human-Centered Story:** Tiêu đề ấm áp + 2–3 dòng chia sẻ nguồn gốc/nguyên liệu thật.
4. **Simple Bullet List / Menu:** Liệt kê gọn 3–4 điểm nổi bật ngăn cách bằng đường gạch chấm nhẹ.
5. **Earthy Footer:** Thông tin địa chỉ/giờ mở cửa + mã QR màu nâu than `#2D2621` trên nền sáng (giữ độ tương phản cao để máy ảnh vẫn quét tốt).

## 6. Yếu tố đồ họa & Gợi ý CSS/SVG
- **Arch photo frame:** `border-radius: 160px 160px 8px 8px; overflow: hidden;`.
- **Stamp border:** `border: 1.5px dashed #C05D42; border-radius: 999px; transform: rotate(-6deg);`.
- **Low-ink rule:** Giữ nền giấy `#F5F0E8` thoáng >60% diện tích khi in thực tế trên giấy mỹ thuật màu kem/kraft (lúc đó bỏ lớp nền màu để mực bám thẳng lên giấy thật).

## 7. Nên & Không nên (Do's & Don'ts)
- **Nên:** Dùng họa tiết nét mảnh/chấm tròn đơn giản hoặc khung vòm mềm mại; giữ hình ảnh chân thực, gần gũi.
- **Không nên:** Đổ bóng kỹ thuật số đậm hoặc dùng hiệu ứng kim loại/neon phá vỡ chất mộc tự nhiên.

## Preset thuộc tính hệ thống

- `layout_variant`: `timeline`
- `background_style`: `framed_band`
- `image_shape`: `pill`
- `image_placement`: `bottom`
- `information_style`: `timeline`
- `shape_language`: `organic`
- `decorative_language`: `editorial`
