# Pattern: Cycle / Feedback Loop (Chu trình khép kín)
- **Khi dùng**: Chu trình PDCA, vòng đời sản phẩm/phần mềm (SDLC), tương tác thúc đẩy lẫn nhau.
- **Bố cục**: 3–4 nút sắp xếp theo vòng tròn có mũi tên cong khép kín ở trung tâm.
- **Chuyển động GSAP theo nhịp nói**:
  1. `DrawSVG` vẽ từng đoạn cung tròn kết nối lần lượt các giai đoạn.
  2. Tiêu điểm sáng chạy xoay vòng qua từng nút theo đúng nhịp giảng.
