# Tri-fold Corporate Ribbon (`trifold-corporate-ribbon`)

> **Nguồn:** Mẫu do người dùng cung cấp (`preview.png`)

## 1. Tổng quan & Ứng dụng phù hợp
- **Phong cách:** Doanh nghiệp B2B vững chãi, tin cậy, kỹ thuật – công nghiệp chuyên nghiệp.
- **Ngành hàng phù hợp:** Xây dựng, kiến trúc, kỹ thuật cơ điện (MEP), bất động sản công nghiệp, logistics, sản xuất, bảo hiểm/dịch vụ doanh nghiệp.
- **Mục tiêu chiến dịch:** Khẳng định uy tín, năng lực thi công/triển khai, liệt kê chi nhánh và thông tin liên hệ nhanh.

## 2. Quy cách & Gấp (Format & Fold)
- **Định dạng:** Brochure gấp 3 (Tri-fold), trải phẳng có **dải ruy-băng cong liên hoàn (continuous sweeping ribbon)** chạy liền mạch qua cả 3 panel.
- **Kích thước chuẩn:** A4 ngang trải phẳng (297 × 210 mm), mỗi panel ~99 × 210 mm.
- **Lưu ý in ấn:** Kiểm tra kỹ vùng gập (fold line) để chữ và logo không bị cắt ngang; dải ruy-băng chảy xuyên qua nếp gấp là điểm nhấn chủ đạo.

## 3. Bảng màu (Color Palette)
| Vai trò | Tên màu | Mã Hex | Ứng dụng |
| :--- | :--- | :--- | :--- |
| Primary (Đậm) | Xanh Navy doanh nghiệp | `#1B3B6F` | Toàn bộ nửa dưới của 3 panel (thông tin dịch vụ, chi nhánh, slogan bìa) |
| Accent (Chính) | Vàng xây dựng / Amber | `#F4B400` | Dải ruy-băng cong trên, tiêu đề nổi bật (`BUILDING ON TRUST`, `Build with us`), thanh viền trên |
| Accent Warm | Vàng cam đậm | `#E68A00` | Dải ruy-băng song song thứ hai bên dưới tạo chiều sâu chuyển sắc |
| Background | Trắng tinh | `#FFFFFF` | Nền panel giữa phía trên, chữ thông tin trên nền navy |
| Muted Text | Xanh xám nhạt | `#DCE4F0` | Đoạn văn bản nhỏ trên nền navy |

## 4. Hệ chữ (Typography)
- **Tiêu đề / Slogan:** Sans-serif khỏe, chắc chắn (`Montserrat`, `Barlow`, `Roboto Condensed` Bold/ExtraBold, uppercase).
- **Nội dung:** Sans-serif trung tính, sắc nét (`Inter`, `Roboto` Regular/Medium, dễ đọc cả chữ trắng trên nền navy).
- **Phân cấp:**
  - Slogan bìa trước (`BUILDING ON TRUST`): Màu vàng `#F4B400`, đậm, căn phải hoặc trái gọn gàng.
  - Hotline ở panel giữa trên: Chữ xanh navy `#1B3B6F` nổi trên nền trắng sạch, đi kèm tiêu đề vàng cam nhỏ phía trên.

## 5. Giải phẫu bố cục (Layout Anatomy)
1. **Dải liên kết xuyên suốt 3 panel (Signature Element):**
   - Một **dải ruy-băng cong đa lớp** (vàng `#F4B400` + đường trắng mảnh tách lớp + cam vàng `#E68A00`) đi từ cao ở cạnh trái, uốn thoai thoải xuống thấp về cạnh phải bìa trước.
   - Đỉnh toàn bộ ấn phẩm có viền mỏng vàng/navy giữ khung cứng cáp.
2. **Panel trái:**
   - Nửa trên: Ảnh cận cảnh dụng cụ / tay nghề thực tế (nền sáng).
   - Nửa dưới (nền navy `#1B3B6F`): Tiêu đề vàng nhỏ (`Build with us`), đoạn văn giới thiệu năng lực màu trắng/xám nhạt, góc dưới trái có icon ngành nghề tối giản (cọc tiêu/biểu tượng xây dựng) + website.
3. **Panel giữa (Mặt lưng / Liên hệ):**
   - Nửa trên (nền trắng sạch): Logo thương hiệu ở chính giữa trên, bên dưới là dòng lời kêu gọi + số hotline nổi bật (`+123-456-7890`).
   - Nửa dưới (nền navy `#1B3B6F`): Danh sách địa chỉ chi nhánh (`BRANCH LOCATIONS`) trình bày dạng 2–3 cụm rõ ràng.
4. **Panel phải (Bìa trước):**
   - Nửa trên–giữa: Ảnh hero nhân sự kỹ sư / lãnh đạo đội mũ bảo hộ trao đổi bản vẽ, tạo cảm giác tin cậy & chuyên nghiệp.
   - Góc dưới (nền navy `#1B3B6F`): Logo phiên bản trắng (trái) + slogan vàng đậm 2 dòng `BUILDING ON TRUST` (phải).

## 6. Yếu tố đồ họa & Gợi ý CSS/SVG
- **Ruy-băng cong liên hoàn:** Dùng SVG `<path>` dạng cubic Bezier phủ ngang `width: 100%` (hoặc chia đúng `viewBox` 3 panel), gồm 2 đường song song (`#F4B400` và `#E68A00`) cách nhau 1 đường hở trắng/navy mảnh.
- **Độ tương phản trên nền navy:** Chỉ dùng `#FFFFFF` cho body copy và `#F4B400` cho headline/label ngắn; tránh chữ mảnh màu vàng cam trên nền trắng vì dễ mờ.

## 7. Nên & Không nên (Do's & Don'ts)
- **Nên:** Đảm bảo đường cong ruy-băng chảy liền mạch không bị gãy khớp khi dàn 3 panel cạnh nhau.
- **Nên:** Dùng ảnh nhân sự thực tế, ánh sáng rõ, có trang phục ngành nghề đồng bộ với màu vàng/navy.
- **Không nên:** Dùng quá nhiều đoạn chữ dày đặc trên nền navy (giữ cỡ tối thiểu 8pt và tăng `line-height` lên ~1.45 để tránh lem mực khi in).
- **Không nên:** Đổi màu dải ruy-băng sang tông pastel làm mất vẻ vững chãi đặc trưng của ngành B2B/kỹ thuật.

## Preset thuộc tính hệ thống

- `spread_style`: `horizontal_band`
- `layout_variant`: `split`
- `background_style`: `ribbon_header`
- `image_shape`: `soft`
- `image_placement`: `top`
- `information_style`: `numbered`
- `shape_language`: `soft`
- `decorative_language`: `linework`
