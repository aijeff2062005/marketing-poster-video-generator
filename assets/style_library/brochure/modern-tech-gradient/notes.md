# Modern Tech Gradient & Phygital Brochure (`modern-tech-gradient`)

> **Nguồn:** Nghiên cứu xu hướng Brochure công nghệ & Phygital (Print-to-Digital QR/AR) 2025–2026.

## 1. Tổng quan & Ứng dụng phù hợp
- **Phong cách:** Hiện đại, sắc sảo, đậm chất công nghệ với nền dark slate sâu hoặc tương phản sáng-tối, dải mesh gradient mềm, thẻ bento kính mờ (glassmorphic cards) và cầu nối QR/AR nổi bật.
- **Ngành hàng phù hợp:** SaaS, AI/Data, Fintech, EdTech, Smart CRM/Marketing Automation, phần cứng công nghệ, startup gọi vốn, hội nghị chuyển đổi số.
- **Tệp tham chiếu kèm theo:** `template.html`.

## 2. Quy cách & Gấp (Format & Fold)
- **Định dạng:** Bi-fold hoặc Brochure điện tử (PDF tương tác gửi qua email / in trình bày tại booth sự kiện).
- **Kích thước chuẩn:** A4 ngang gấp đôi hoặc định dạng Landscape 16:9 (khi trình chiếu kết hợp gửi kèm).

## 3. Bảng màu (Color Palette)
| Vai trò | Tên màu | Mã Hex | Ứng dụng |
| :--- | :--- | :--- | :--- |
| Background | Đêm Slate sâu | `#0B1120` | Nền chính tạo cảm giác hiện đại, nổi bật ánh gradient |
| Surface Card | Kính mờ tối | `rgba(255,255,255,0.06)` | Thẻ bento tính năng, khối thống kê (`border: 1px solid rgba(255,255,255,0.12)`) |
| Primary Accent | Xanh Indigo/Blue | `#3B82F6` / `#6366F1` | Điểm nhấn gradient, pill danh mục, icon công nghệ |
| Secondary Accent | Tím Violet / Cyan | `#22D3EE` / `#A855F7` | Ánh glow nền (radial gradient mờ), số liệu tăng trưởng |
| Text Primary | Trắng dịu | `#F8FAFC` | Tiêu đề, con số chính |
| Text Secondary | Xám xanh nhạt | `#94A3B8` | Mô tả phụ, caption |

## 4. Hệ chữ (Typography)
- **Tiêu đề & Số liệu:** Sans-serif hiện đại đậm (`Plus Jakarta Sans`, `Inter`, `Be Vietnam Pro` Bold/ExtraBold, `letter-spacing: -0.02em`).
- **Badge / Mã phiên bản / Tag:** Monospace gọn (`JetBrains Mono`, uppercase, 10–11px).

## 5. Giải phẫu bố cục (Layout Anatomy)
1. **Top Glow Header:** Pill badge nhỏ (`PLATFORM OVERVIEW 2026`), tiêu đề lớn có từ khóa tô **gradient text** (`#22D3EE → #818CF8`), phụ đề ngắn.
2. **Bento Metric & Feature Grid:** 2–3 hàng thẻ bo góc `16px` kích thước bất đối xứng (1 thẻ hero rộng 2 cột + 2 thẻ số liệu KPI + 3 thẻ tính năng gọn).
3. **Phygital QR Bridge Card:** Khối nổi bật ở cuối trang với lời mời rõ ràng (*"Quét để xem Demo trực tiếp / Nhận báo giá"*), khung QR nền trắng tương phản cao + URL rút gọn.

## 6. Yếu tố đồ họa & Gợi ý CSS/SVG
- **Mesh Glow:** `background: radial-gradient(circle at 80% 10%, rgba(99,102,241,0.35), transparent 45%), radial-gradient(circle at 10% 90%, rgba(34,211,238,0.25), transparent 40%), #0B1120;`.
- **Gradient Headline:** `background: linear-gradient(90deg, #22D3EE, #818CF8); -webkit-background-clip: text; color: transparent;`.

## 7. Nên & Không nên (Do's & Don'ts)
- **Nên:** Nếu đem **in offset/kỹ thuật số**, giữ độ tương phản chữ sáng thật rõ và xuất PDF kiểm tra lại dải gradient tránh bị sọc (banding); có thể chèn 1% noise nhẹ.
- **Nên:** Dùng phiên bản sáng (nền trắng `#F8FAFC`, accent `#2563EB`) nếu khách hàng muốn tiết kiệm mực in số lượng lớn.
- **Không nên:** Quá lạm dụng glow sặc sỡ ở mọi góc làm mất độ chuyên nghiệp B2B.

## Preset thuộc tính hệ thống

- `spread_style`: `tech_grid`
- `layout_variant`: `hero`
- `background_style`: `tech_grid`
- `image_shape`: `hexagon`
- `image_placement`: `background`
- `information_style`: `tiles`
- `shape_language`: `angular`
- `decorative_language`: `geometric`
