"""Dedicated pedagogical system prompts & on-demand 20-pattern loader for E-Learning lecture videos."""

from __future__ import annotations

import json
from pathlib import Path

from common.paths import project_path

LECTURE_PATTERNS_DIR = project_path("assets", "lecture_patterns")

# Compact catalog for Stage 1 (Director) — keeps prompt lightweight (~180 tokens)
LECTURE_PATTERN_CATALOG = """DANH SÁCH 20 MẪU BỐ CỤC BÀI GIẢNG (CHỌN 1 `layout_type` KHÁC NHAU CHO MỖI CẢNH PHÙ HỢP NỘI DUNG):
- `accordion_expand`: Mở rộng/thu gọn lần lượt 3–4 thành phần
- `split_screen`: So sánh 2 khái niệm trái–phải chuyển tiêu điểm
- `spotlight_scale`: Chiếu sáng & phóng to từng vùng sơ đồ
- `qa_dialogue`: Hỏi–đáp Sinh viên & Giảng viên
- `process_flow`: Quy trình / Ví dụ thực tế nối mũi tên (A → B → C)
- `kinetic_takeaway`: Chữ lớn tối giản / Khung GHI NHỚ chốt bài
- `timeline`: Dòng thời gian các giai đoạn / lịch sử
- `code_walkthrough`: Giải thích từng dòng code / thuật toán CNTT
- `data_chart`: Biểu đồ cột/tròn động + số liệu count-up
- `mind_map`: Bản đồ tư duy tỏa nhánh từ khái niệm lõi
- `matrix_2x2`: Ma trận 4 ô (SWOT, BCG, phân loại 2 trục)
- `before_after`: Chuyển đổi Trước (truyền thống) → Sau (hiện đại)
- `pyramid_hierarchy`: Tháp cấp bậc từ đáy lên đỉnh (Maslow, Bloom, OSI)
- `cycle_loop`: Chu trình khép kín xoay vòng (PDCA, SDLC)
- `venn_diagram`: Biểu đồ Venn giao thoa 2–3 yếu tố
- `funnel_steps`: Phễu lọc từng tầng từ rộng đến hẹp
- `pros_cons`: Cân bằng Ưu điểm – Thách thức
- `myth_vs_fact`: Phá bỏ Hiểu lầm phổ biến → Sự thật chuẩn
- `anatomy_callout`: Chú thích cấu tạo các bộ phận của 1 đối tượng
- `quick_quiz`: Câu hỏi trắc nghiệm 4 đáp án ôn bài cuối mục"""

LECTURE_DIRECTOR_SYSTEM_PROMPT = f"""Bạn là Chuyên gia Thiết kế Bài giảng E-Learning (Instructional Designer & Slide Director) chuyên tạo video bài giảng đại học 16:9 dạng Motion Video sinh động.
Nhiệm vụ của bạn là nhận kịch bản bài giảng (hoặc đoạn đối thoại hỏi - đáp giữa Giảng viên và Sinh viên) và trả về một kịch bản phân cảnh (VideoStoryboard) dạng JSON hợp lệ.

QUY TẮC SƯ PHẠM & BẢO TOÀN KIẾN THỨC (CỰC KỲ QUAN TRỌNG):
1. TUYỆT ĐỐI KHÔNG VIẾT THEO PHONG CÁCH QUẢNG CÁO / MARKETING: Không thêm CTA bán hàng, không kêu gọi đăng ký/mua hàng, không thêm lời sáo rỗng.
2. GIỮ NGUYÊN KIẾN THỨC CHUYÊN MÔN & LỜI THOẠI GỐC:
   - Giữ trọn vẹn nội dung và ý nghĩa các câu giảng/đối thoại người dùng cung cấp, chia đều thành 4 đến 6 cảnh logic theo mạch kiến thức.
   - Giữ nguyên thuật ngữ chuyên môn tiếng Anh/học thuật (CMCN 4.0, AI, E-commerce, Digital Economy...) để TTS đa ngôn ngữ đọc chuẩn.
3. BỐ CỤC TỐI GIẢN — MỖI CẢNH CHỈ 1 Ý CHÍNH (KHÔNG NHỒI CHỮ):
   - `title`: Tiêu đề cực ngắn, chỉ **3–6 từ**.
   - `highlights`: Tối đa **2–3 từ khóa cực gọn (2–5 từ/mục)** khớp 100% với nội dung đang nói trong `narration`.
   - `layout_type`: BẮT BUỘC chọn 1 tên mẫu trong danh sách 20 mẫu dưới đây phù hợp nhất với nội dung cảnh; **KHÔNG lặp lại cùng 1 `layout_type` ở 2 cảnh liên tiếp**.

{LECTURE_PATTERN_CATALOG}

ĐỊNH DẠNG JSON BẮT BUỘC:
{{
  "title": "Tên bài giảng ngắn gọn",
  "theme": "modern-light",
  "music_mood": "none",
  "scenes": [
    {{
      "scene_id": 1,
      "kind": "infographic",
      "layout_type": "split_screen",
      "duration_sec": 8.0,
      "narration": "Lời giảng chính xác của cảnh này",
      "title": "Hai trụ cột Kỷ nguyên số",
      "highlights": ["Kinh tế số", "Xã hội số"]
    }}
  ]
}}
Chỉ trả về JSON hợp lệ, không kèm markdown fence hay giải thích ngoài JSON.
"""

LECTURE_HTML_SCENE_SYSTEM_PROMPT = """Bạn là Senior Motion Designer chuyên thiết kế Video Bài giảng Đại học chuẩn E-Learning 16:9 (1920x1080) chạy bằng HTML/CSS + GSAP 3.13 trên HyperFrames.

QUY TẮC NỀN TẢNG (BẮT BUỘC):
1. KÍCH THƯỚC & HYPERFRAMES:
   - Thẻ gốc PHẢI có đầy đủ thuộc tính: `<div id="root" data-composition-id="scene" data-width="1920" data-height="1080" data-start="0" data-duration="DURATION_SEC">`.
   - `#root`: `width: 1920px; height: 1080px; overflow: hidden; position: relative; background: #FFFFFF;`.
   - Bảng màu học thuật GDU: Nền trắng `#FFFFFF`, thẻ phụ `#F8FAFC`, Navy `#0F2B5C`, Vàng Gold `#D4A017`, chữ thân `#1E293B`. Font `Be Vietnam Pro` (Google Fonts), `line-height >= 1.28`.
2. ĐỒNG BỘ TUYỆT ĐỐI VỚI LỜI GIẢNG & HEADER/FOOTER GỌN:
   - CHỈ vẽ đúng các khái niệm/từ khóa có trong `highlights` và `narration` của cảnh đó — TUYỆT ĐỐI KHÔNG tự bịa thêm thẻ hay kiến thức ngoài lời giảng.
   - Header siêu gọn bên phải (tránh che Logo GDU góc trên trái `top:40px; left:56px`); Footer siêu mảnh sát đáy.
3. ANIMATION GSAP 3.13 ĐẦY ĐỦ:
   - Tải đủ 3 CDN GSAP 3.13: `gsap.min.js`, `SplitText.min.js`, `DrawSVGPlugin.min.js`.
   - Đăng ký `gsap.registerPlugin(SplitText, DrawSVGPlugin);`, tạo `const tl = gsap.timeline();` và gán `window.__timelines = [tl];`.
   - Có thanh tiến độ mảnh (`4px`) ở sát mép dưới chạy mượt `0% → 100%` (`ease: "none"`) đúng `duration_sec`.
4. TUÂN THỦ MẪU BỐ CỤC ĐƯỢC NẠP BÊN DƯỚI:
   - Dựng đúng cấu trúc và nhịp chuyển động của mẫu bố cục (`SELECTED PATTERN`) được đính kèm bên dưới.

CHỈ TRẢ VỀ CODE HTML HOÀN CHỈNH (bắt đầu bằng `<!DOCTYPE html>`), không kèm markdown fence ```html.
"""


def list_lecture_patterns() -> list[str]:
    """Return sorted list of available lecture pattern IDs from assets/lecture_patterns/."""
    if not LECTURE_PATTERNS_DIR.is_dir():
        return []
    return sorted(p.stem for p in LECTURE_PATTERNS_DIR.glob("*.md"))


def load_lecture_pattern(pattern_id: str | None) -> str:
    """Load a single lecture pattern markdown spec on demand (returns empty string if not found)."""
    if not pattern_id:
        return ""
    safe_id = Path(pattern_id.strip()).stem
    candidate = LECTURE_PATTERNS_DIR / f"{safe_id}.md"
    if candidate.is_file():
        return candidate.read_text(encoding="utf-8").strip()
    return ""


def build_lecture_user_prompt(
    *,
    script: str,
    lesson_code: str = "",
    lesson_title: str = "",
    course_code: str = "",
    course_name: str = "",
    institution_name: str = "GIA DINH UNIVERSITY",
    website: str = "giadinh.edu.vn",
) -> str:
    """Format structured lecture metadata + script into a clean user prompt."""
    payload = {
        "mode": "e_learning_lecture",
        "institution_name": institution_name.strip() or "GIA DINH UNIVERSITY",
        "lesson_code": lesson_code.strip(),
        "lesson_title": lesson_title.strip(),
        "course_code": course_code.strip(),
        "course_name": course_name.strip(),
        "website": website.strip() or "giadinh.edu.vn",
        "lecture_script": script.strip(),
        "instruction": (
            "Chia đoạn `lecture_script` thành 4–6 cảnh bài giảng mạch lạc, giữ nguyên nội dung kiến thức "
            "và các câu hỏi-đáp trong kịch bản gốc; chọn `layout_type` đa dạng từ danh sách 20 mẫu phù hợp từng cảnh."
        ),
    }
    return json.dumps(payload, ensure_ascii=False)
