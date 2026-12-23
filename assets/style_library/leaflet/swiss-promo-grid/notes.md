# Swiss Promo Grid Leaflet (`swiss-promo-grid`)

> **Nguồn:** Nghiên cứu xu hướng leaflet khuyến mãi hiện đại (Swiss Grid × High-Conversion Promo).

## 1. Tổng quan & Ứng dụng phù hợp
- **Phong cách:** Kết hợp sức mạnh chuyển đổi của tờ rơi khuyến mãi (giá sốc, ưu đãi lớn, hạn chót rõ ràng) với kỷ luật sạch sẽ của **lưới Thụy Sĩ (Swiss Grid)** — giúp chương trình sale trông **tinh tế, hiện đại, không bị "rẻ tiền" hay rối mắt**.
- **Ngành hàng phù hợp:** Bán lẻ, thời trang, điện máy, khóa học/tuyển sinh ưu đãi sớm (Early Bird), sự kiện/workshop, ra mắt sản phẩm, Flash Sale.
- **Tệp tham chiếu kèm theo:** `template.html`.

## 2. Quy cách (Format)
- **Định dạng:** Tờ rơi dọc 1 mặt hoặc 2 mặt.
- **Kích thước chuẩn:** A5 dọc (148 × 210 mm), A4 dọc (210 × 297 mm), hoặc khổ DL (99 × 210 mm).

## 3. Bảng màu (Color Palette)
| Vai trò | Tên màu | Mã Hex | Ứng dụng |
| :--- | :--- | :--- | :--- |
| Primary Flash | Đỏ cam rực / Vermilion | `#E63926` | Khối giảm giá chính, CTA band, nhãn `HOT` |
| Neutral Black | Đen tuyền mực in | `#111111` | Tiêu đề siêu lớn, khung viền lưới `1.5px`, footer |
| Surface | Trắng / Kem sáng | `#F9F8F4` | Nền các ô nội dung |
| Highlight Soft | Vàng chanh nhẹ (tùy chọn) | `#FDE047` | Tag thời hạn khuyến mãi hoặc mã coupon |

## 4. Hệ chữ (Typography)
- **Con số ưu đãi (`-50%`, `199K`):** Sans-serif siêu đậm, cỡ cực lớn (`Barlow Condensed`, `Anton`, `Montserrat` Black, `line-height: 0.9`).
- **Tiêu đề phụ & mô tả:** Grotesk sạch sẽ (`Inter`, `Be Vietnam Pro`).

## 5. Giải phẫu bố cục (Layout Anatomy)
1. **Top Ticker / Meta Row:** Thanh kẻ ngang viền đen gồm ngày hiệu lực | tên chiến dịch | địa điểm/online.
2. **Hero Offer Block:** Khối chia đôi bất đối xứng: ô lớn tô đỏ `#E63926` chứa con số khuyến mãi cực đại (`-40%`) + ô trắng bên cạnh chứa tiêu đề ngắn gọn, rõ lợi ích.
3. **3-Tier Offer / Benefit Grid:** Lưới 3 cột đóng khung bằng đường kẻ đen sắc nét (`border: 1.5px solid #111111`), mỗi ô gồm: nhãn số `01/02/03`, tên gói/món, giá cũ gạch ngang + giá mới nổi bật.
4. **Coupon / QR Action Row:** Dải nét đứt (dashed border) giống cuống vé chứa mã giảm giá (`SUMMER26`) + QR quét ngay.
5. **Footer Band:** Nền đen chữ trắng chứa hotline, địa chỉ, điều kiện áp dụng ngắn gọn.

## 6. Yếu tố đồ họa & Gợi ý CSS/SVG
- **Exposed structural borders:** `border: 1.5px solid #111111;` và `border-radius: 0;` tạo cảm giác poster/tờ rơi hiện đại.
- **Dashed voucher strip:** `border: 2px dashed #111111; background: #FDE047;`.

## 7. Nên & Không nên (Do's & Don'ts)
- **Nên:** Mỗi ô lưới chỉ truyền tải 1 ý duy nhất; giữ khoảng đệm (`padding`) đều đặn bên trong khung kẻ.
- **Không nên:** Dùng quá 1 con số khuyến mãi cỡ khổng lồ cạnh tranh nhau trên cùng 1 trang.

## Preset thuộc tính hệ thống

- `layout_variant`: `split`
- `background_style`: `swiss_grid`
- `image_shape`: `square`
- `image_placement`: `center`
- `information_style`: `numbered`
- `shape_language`: `angular`
- `decorative_language`: `geometric`
