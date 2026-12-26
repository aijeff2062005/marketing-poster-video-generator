# Pattern: Process / Flow Diagram (Sơ đồ luồng & Ví dụ thực tế)
- **Khi dùng**: Quy trình từng bước, quan hệ nhân–quả, hoặc minh họa ví dụ thực tế (A → B → C).
- **Bố cục**: 2–4 nút bước nằm theo hàng ngang có mũi tên SVG nối liền nhau.
- **Chuyển động GSAP theo nhịp nói**:
  1. Hiện Bước 1 nổi bật (`scale: 1.04`, viền vàng).
  2. Dùng `DrawSVGPlugin` vẽ mũi tên từ Bước 1 → Bước 2, rồi bật sáng Bước 2 (giảm nhấn Bước 1).
  3. Tiếp tục vẽ mũi tên sang Bước 3 / Kết quả tổng hợp ở cuối.
