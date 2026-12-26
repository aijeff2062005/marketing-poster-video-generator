# Pattern: Mind-Map / Hub-and-Spoke (Bản đồ tư duy tỏa nhánh)
- **Khi dùng**: Tổng quan chương học, hệ sinh thái, các yếu tố cấu thành 1 hệ thống trung tâm.
- **Bố cục**: 1 nút lõi tròn/bo góc màu Navy `#0F2B5C` ở tâm; 3–4 nút nhánh con xung quanh.
- **Chuyển động GSAP theo nhịp nói**:
  1. Nút lõi trung tâm bật lên trước.
  2. Lần lượt dùng `DrawSVG` bắn tia nối ra từng nhánh con; nói nhánh nào thì phóng to & sáng viền vàng nhánh đó.
