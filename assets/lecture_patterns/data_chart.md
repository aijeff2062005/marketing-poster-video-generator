# Pattern: Animated Data Chart (Biểu đồ & Số liệu động)
- **Khi dùng**: Kinh tế, Tài chính, Marketing, thống kê xu hướng.
- **Bố cục**: Trái là biểu đồ cột hoặc vòng tròn SVG sắc nét; Phải là con số lớn nổi bật + 2–3 ý diễn giải ngắn.
- **Chuyển động GSAP theo nhịp nói**:
  1. Các cột biểu đồ mọc lên từ đáy (`scaleY: 0 -> 1`) hoặc vòng tròn vẽ dần (`DrawSVG`).
  2. Con số chính chạy tăng dần (`count-up`) và nhấn sáng cột dữ liệu quan trọng nhất bằng màu vàng `#D4A017`.
