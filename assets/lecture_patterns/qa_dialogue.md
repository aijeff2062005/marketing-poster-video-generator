# Pattern: Q&A Dialogue Reveal (Đối thoại Hỏi – Đáp Giảng viên & Sinh viên)
- **Khi dùng**: Cảnh có câu hỏi của sinh viên và câu trả lời giải thích của giảng viên.
- **Bố cục**: Trên cùng là thẻ câu hỏi sinh viên (nhãn `CÂU HỎI` màu vàng `#D4A017`, nền xanh nhạt); bên dưới là khung giải thích của giảng viên (nền trắng viền Navy `#0F2B5C`).
- **Chuyển động GSAP theo nhịp nói**:
  1. Beat 1: Thẻ câu hỏi sinh viên bật lên nổi bật ở giữa màn hình (`SplitText` chữ câu hỏi).
  2. Beat 2: Thẻ câu hỏi thu gọn và trượt mượt lên phía trên (`y: -180, scale: 0.85`).
  3. Beat 3: Khung trả lời của giảng viên mở rộng ở trung tâm kèm các từ khóa `highlights` bật lần lượt.
