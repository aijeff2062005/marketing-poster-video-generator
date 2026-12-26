# Pattern: Anatomy / Labeled Callout (Chú thích thành phần cấu tạo)
- **Khi dùng**: Giải thích cấu tạo 1 đối tượng, giao diện, hệ thống gồm nhiều bộ phận.
- **Bố cục**: 1 khối/biểu tượng lớn ở giữa; 2–4 nhãn chú thích đặt xung quanh nối bằng đường gấp khúc SVG.
- **Chuyển động GSAP theo nhịp nói**:
  1. Khối trung tâm hiện lên trước.
  2. Lần lượt vẽ đường chỉ dẫn `DrawSVG` tới từng bộ phận và bật nhãn giải thích tương ứng.
