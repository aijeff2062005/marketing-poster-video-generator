# Promo Inverted Pyramid Email (`promo-inverted-pyramid`)

> **Nguồn:** Nghiên cứu chuẩn thiết kế Email Marketing chuyển đổi cao (Inverted Pyramid Layout, Mobile-first, <102KB, Dark-mode safe).

## 1. Tổng quan & Ứng dụng phù hợp
- **Phong cách:** Tập trung tối đa vào **1 thông điệp và 1 hành động duy nhất (single CTA)**. Mắt người đọc đi theo hình phễu ngược: *Tiêu đề lớn → Hình ảnh/Ưu đãi → 2–3 dòng giá trị → Nút CTA tương phản cao*.
- **Ngành hàng phù hợp:** Flash sale, thông báo học bổng/hạn chót đăng ký, sự kiện webinar, voucher kích hoạt lại khách hàng cũ.
- **Tệp tham chiếu kèm theo:** `template.html` (chuẩn 600px table-based, inline CSS, tối ưu Gmail/Outlook/Apple Mail).

## 2. Cấu trúc & Kỹ thuật bắt buộc
- **Độ rộng chuẩn:** `600px` max-width, căn giữa, nền ngoài sáng dịu `#F4F5F7`.
- **Live Text 100%:** Toàn bộ tiêu đề, ưu đãi, CTA đều là HTML text thật (không nhét chữ vào ảnh để AI Summary / Apple Mail / Gmail preview đọc đúng).
- **Dung lượng HTML:** Giữ gọn nhẹ dưới `102KB` để tránh Gmail cắt chân email (clipping).
- **Dark Mode Friendly:** Khai báo `color-scheme: light dark`, đặt màu nền rõ ràng theo mã hex.

## 3. Bảng màu (Color Palette)
| Vai trò | Mã Hex | Ứng dụng |
| :--- | :--- | :--- |
| Outer BG | `#F4F5F7` | Nền khung email |
| Card BG | `#FFFFFF` | Thân email chính |
| Primary CTA | `#E63926` (hoặc màu brand) | Nút hành động chính + badge ưu đãi |
| Heading Dark | `#111827` | Tiêu đề lớn |
| Body Gray | `#4B5563` | Mô tả ngắn |

## 4. Giải phẫu bố cục
1. **Logo / Header nhỏ** (căn giữa).
2. **Pre-heading badge** (`ƯU ĐÃI CÓ HẠN`).
3. **Headline lớn + phụ đề 2 dòng** (căn giữa tạo hình tam giác ngược).
4. **Banner / Hero Block** (hoặc khối số giảm giá bằng live text).
5. **1 Nút CTA nổi bật** (`padding: 14px 32px`, `border-radius: 8px`, dễ bấm bằng ngón tay trên mobile ≥44px).
6. **Footer tuân thủ:** Địa chỉ, link hủy đăng ký (`Unsubscribe`), lý do nhận email.

## 5. Nên & Không nên
- **Nên:** Giữ duy nhất 1 CTA chính để tối đa tỷ lệ click (CTR).
- **Không nên:** Nhét thêm thanh menu điều hướng 5–6 link hoặc nhiều chương trình khác nhau gây phân tán.
