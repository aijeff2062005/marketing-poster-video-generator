# Dark Mode Native Email (`dark-mode-native`)

> **Nguồn:** Nghiên cứu chuẩn thiết kế Email 2025–2026 (Dark Mode as a Baseline — chống vỡ màu, tối ưu tương phản trên nền tối di động).

## 1. Tổng quan & Ứng dụng phù hợp
- **Phong cách:** Giao diện nền tối than (`#121212` / `#1E293B`), chữ sáng sắc nét `#F8FAFC`, tự động dùng **logo vàng GDU** để nổi bật, hạn chế lóa mắt khi đọc trên điện thoại.
- **Ngành hàng phù hợp:** Sự kiện công nghệ, workshop AI/dev, thông báo đặc biệt buổi tối, ra mắt sản phẩm cao cấp, cộng đồng sinh viên IT.

## 2. Bảng màu (Color Palette)
| Vai trò | Mã Hex | Ứng dụng |
| :--- | :--- | :--- |
| Outer BG | `#121212` | Nền ngoài tối dịu (không dùng `#000000` gắt) |
| Card BG | `#1E293B` | Thân email chính |
| Primary Text | `#F8FAFC` | Tiêu đề & nội dung sáng rõ |
| Muted Text | `#CBD5E1` | Chữ phụ & footer |
| Accent | `#F59E0B` | Huy hiệu & nút CTA tương phản cao |

## 3. Giải phẫu bố cục
1. **Dark Header:** Logo vàng GDU + pill badge nổi bật.
2. **Headline + Body sáng rõ** trên thẻ `#1E293B` bo góc `10px`.
3. **Danh sách điểm nhấn** phân cách bằng kẻ mảnh `#334155`.
4. **Nút CTA đặc (solid fill)** đảm bảo không bị chìm khi email client đảo màu.
5. **Footer tối gọn nhẹ** kèm link hủy đăng ký.

## 4. Nên & Không nên
- **Nên:** Giữ độ rộng `600px`, live text 100%, màu nền khai báo hex rõ ràng.
- **Không nên:** Dùng logo chữ tối trên nền trong suốt vì sẽ biến mất ở Dark Mode.
