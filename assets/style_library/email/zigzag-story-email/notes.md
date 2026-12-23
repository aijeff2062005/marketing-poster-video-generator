# Zig-Zag Story Email (`zigzag-story-email`)

> **Nguồn:** Nghiên cứu chuẩn bố cục Email 2025–2026 (Modern Z-Pattern / Alternating Highlight Architecture — chống mỏi mắt khi quét nội dung).

## 1. Tổng quan & Ứng dụng phù hợp
- **Phong cách:** Dẫn dắt mắt người đọc theo **hình chữ Z xen kẽ trái–phải** giữa các khối nội dung và huy hiệu số thứ tự (`01`, `02`, `03`), kết hợp hộp trích dẫn căn giữa và 1 CTA tập trung.
- **Ngành hàng phù hợp:** Giới thiệu lộ trình học, thông tin sự kiện nhiều hoạt động, chiến dịch tuyển sinh, kể câu chuyện thương hiệu/cựu sinh viên.

## 2. Bảng màu (Color Palette)
| Vai trò | Mã Hex | Ứng dụng |
| :--- | :--- | :--- |
| Outer BG | `#F8FAFC` | Nền sáng sạch |
| Card BG | `#FFFFFF` | Thân email chính |
| Primary | `#0F172A` | Tiêu đề đậm |
| Accent | `#2563EB` | Huy hiệu số xen kẽ, trích dẫn & CTA |

## 3. Giải phẫu bố cục
1. **Clean Header:** Logo GDU + dải nhấn mảnh phía trên.
2. **Intro Block:** Tiêu đề lớn + đoạn mở đầu dẫn dắt câu chuyện.
3. **Zig-Zag Story Rows:** Các mục `key_points` xếp xen kẽ (hàng lẻ: badge trái / chữ phải; hàng chẵn: chữ trái / badge phải).
4. **Pull-Quote Closing:** Câu kết căn giữa kẹp 2 đường kẻ accent trên/dưới.
5. **CTA tập trung & Footer gọn.**

## 4. Nên & Không nên
- **Nên:** Giữ mỗi mục xen kẽ ngắn gọn 1–2 câu để nhịp đọc Z-pattern mượt trên cả desktop và mobile.
- **Không nên:** Nhồi quá 4–5 hàng xen kẽ làm email quá dài.
