# Pattern: Accordion Expand / Collapse (Mở rộng & Thu gọn lần lượt)
- **Khi dùng**: Phân tích 3–4 thành phần, đặc trưng, hoặc nhóm yếu tố.
- **Bố cục**: Đặt các panel cạnh nhau theo hàng ngang. Ban đầu tất cả ở trạng thái thu gọn nhẹ.
- **Chuyển động GSAP theo nhịp nói**:
  1. Beat 1: Panel 1 mở rộng `flex: 3` (chiếm ~60% chiều rộng), lộ giải thích ngắn + icon SVG lớn; các panel còn lại thu gọn `flex: 1` và giảm độ mờ (`opacity: 0.45`).
  2. Beat 2: Panel 1 thu gọn lại (`flex: 1, opacity: 0.45`) → Panel 2 mở rộng `flex: 3, opacity: 1` với thông tin & hình minh họa riêng.
  3. Beat 3: Panel 2 thu gọn → Panel 3 mở rộng `flex: 3, opacity: 1`.
  4. Kết cảnh: Cân bằng nhẹ tất cả panel (`flex: 1, opacity: 1`) để người học nhìn lại tổng thể.
