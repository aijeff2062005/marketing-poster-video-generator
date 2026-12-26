# Pattern: Myth vs. Fact (Hiểu lầm phổ biến vs Sự thật)
- **Khi dùng**: Phá bỏ quan niệm sai của sinh viên (vd: Có phải Xã hội số chỉ là dùng mạng xã hội?).
- **Bố cục**: Giữa màn hình là thẻ `HIỂU LẦM` (nhãn đỏ nhạt) → chuyển thành thẻ `SỰ THẬT` (nhãn xanh/vàng Navy).
- **Chuyển động GSAP theo nhịp nói**:
  1. Beat 1: Hiện thẻ `HIỂU LẦM` ở trung tâm.
  2. Beat 2: Vẽ đường gạch ngang (`DrawSVG`) gạch bỏ hiểu lầm, trượt thẻ sang trái mờ đi → thẻ `SỰ THẬT` bật sáng vào trung tâm kèm giải thích chuẩn.
