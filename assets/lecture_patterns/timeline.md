# Pattern: Animated Timeline (Dòng thời gian tiến hóa)
- **Khi dùng**: Lịch sử phát triển, các giai đoạn (vd: CMCN 1.0 → 2.0 → 3.0 → 4.0), lộ trình học tập.
- **Bố cục**: 1 trục ngang ở giữa với các chấm mốc tròn; phía trên/dưới là thẻ nội dung của từng mốc.
- **Chuyển động GSAP theo nhịp nói**:
  1. `DrawSVGPlugin` vẽ trục ngang chạy dần từ trái sang phải.
  2. Chạm tới mốc nào thì chấm mốc đó sáng vàng, thẻ thông tin của mốc đó mở rộng lên rõ nét trong khi mốc cũ thu nhỏ lại.
