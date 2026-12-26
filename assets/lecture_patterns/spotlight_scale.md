# Pattern: Spotlight Dim-and-Scale (Chiếu sáng & Phóng to từng vùng)
- **Khi dùng**: Giải thích mô hình, sơ đồ cấu trúc hoặc nhóm thẻ kiến thức cần dẫn mắt chính xác.
- **Bố cục**: Các khối kiến thức sắp xếp gọn trên lưới thoáng; có lớp mờ nhẹ cho các khối chưa nói tới.
- **Chuyển động GSAP theo nhịp nói**:
  1. Hiện toàn bộ sơ đồ tổng quan ở mức `opacity: 0.35, scale: 0.96`.
  2. Lần lượt chiếu sáng từng khối (`opacity: 1, scale: 1.08`, viền vàng `#D4A017`, đổ bóng rõ) kết hợp vẽ đường `DrawSVG` chỉ dẫn tới khối đó, rồi làm mờ lại khi chuyển sang khối tiếp theo.
