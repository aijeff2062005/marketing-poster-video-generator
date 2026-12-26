# Pattern: Asymmetrical Split Screen (So sánh 2 chiều chuyển tiêu điểm)
- **Khi dùng**: So sánh 2 khái niệm song hành hoặc đối lập (vd: Kinh tế số vs Xã hội số).
- **Bố cục**: 2 nửa màn hình trái – phải phân tách bởi đường dọc hoặc mũi tên vàng `#D4A017` ở giữa.
- **Chuyển động GSAP theo nhịp nói**:
  1. Beat 1: Nửa trái mở rộng (`width: 66%`) nổi bật với tiêu đề, từ khóa & minh họa SVG; nửa phải thu gọn mờ (`width: 34%, opacity: 0.35`).
  2. Beat 2: Đảo tiêu điểm mượt — nửa trái thu về `34%, opacity: 0.35`, nửa phải mở rộng `66%, opacity: 1`.
  3. Beat 3 (kết): Cả hai cân bằng `50% / 50%` (`opacity: 1`) và dùng `DrawSVGPlugin` vẽ mũi tên tương tác 2 chiều ở giữa.
