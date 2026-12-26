# Pattern: Matrix 2x2 / Quadrant (Ma trận 4 ô)
- **Khi dùng**: Quản trị, Chiến lược (SWOT, BCG, Ma trận Eisenhower, phân loại 2 trục).
- **Bố cục**: Lưới 2×2 gọn gàng với 2 trục rõ ràng.
- **Chuyển động GSAP theo nhịp nói**:
  1. Hiện khung lưới 4 ô mờ (`opacity: 0.35`).
  2. Lần lượt chiếu sáng & phóng to (`scale: 1.05, opacity: 1`) từng ô một theo thứ tự giảng, cuối cảnh hiện đủ 4 ô cân bằng.
