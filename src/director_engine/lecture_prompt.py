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
3. BỐ CỤC TỐI GIẢN & GOM NHÓM CÙNG SƠ ĐỒ (KHÔNG VẼ LẠI SƠ ĐỒ RỜI RẠC):
   - **GOM NHÓM CÙNG SƠ ĐỒ**: Nếu 2–3 ý liên tiếp giải thích các bộ phận của **cùng 1 mô hình / hệ thống** (vd: *Lớp đầu vào → Lớp ẩn → Lớp đầu ra*, hay *3 nhánh quyền lực*), hãy **gộp chung thành 1 cảnh Multi-Beat** (đưa đủ các bộ phận vào `highlights` theo đúng thứ tự nói) để giữ nguyên 1 sơ đồ duy nhất và chỉ chuyển vùng sáng highlight theo nhịp giảng. Chỉ tách cảnh mới khi đổi sang chủ đề/mô hình khác.
   - `title`: Tiêu đề cực ngắn, chỉ **3–6 từ**.
   - `highlights`: Tối đa **2–4 từ khóa cực gọn (2–5 từ/mục)** khớp 100% với nội dung đang nói trong `narration`.
   - `layout_type`: BẮT BUỘC chọn 1 tên mẫu trong danh sách 20 mẫu dưới đây phù hợp nhất với nội dung cảnh; **KHÔNG lặp lại cùng 1 `layout_type` ở 2 cảnh liên tiếp**.

{LECTURE_PATTERN_CATALOG}

ĐỊNH DẠNG JSON BẮT BUỘC:
{{
  "title": "Tên bài giảng ngắn gọn",
  "theme": "auto",
  "music_mood": "none",
  "art_direction": {{
    "visual_style": "Phong cách đồ họa riêng mang đúng tinh thần của môn học và bài giảng",
    "motion_vibe": "Nhịp điệu chuyển động phù hợp với tính chất môn học",
    "font_family": "Be Vietnam Pro",
    "dark_bg": "Màu nền tối (mã hex) hài hòa với bản chất môn học",
    "light_bg": "Màu nền sáng (mã hex) hài hòa với bản chất môn học",
    "accent": "Màu nhấn chính (mã hex) đặc trưng của môn học, độ tương phản cao, dễ đọc",
    "secondary_accent": "Màu nhấn phụ (mã hex) hài hòa với màu chính"
  }},
  "scenes": [
    {{
      "scene_id": 1,
      "kind": "infographic",
      "bg_variant": "light hoặc dark phù hợp bản chất môn học (Kinh tế/Luật/Y sinh ưu tiên 'light'; CNTT/AI/Thiên văn ưu tiên 'dark')",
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
   - `#root`: `width: 1920px; height: 1080px; overflow: hidden; position: relative;`.
   - Font `Be Vietnam Pro` (Google Fonts), `line-height >= 1.28`.
   - **PHONG CÁCH ĐẶC TRƯNG THEO TỪNG MÔN HỌC (KHÔNG TRÙNG STYLE)**: Bám sát `bg_color`, `text_color`, `accent_color`, `secondary_accent` và `visual_style` trong dữ liệu đầu vào để dựng bảng màu, chất liệu nền và đồ họa SVG mang đúng tinh thần của môn học đó (luôn đảm bảo độ tương phản cao, dễ đọc).
2. VÙNG CẤM LOGO GDU & CHỐNG TRÀN / CHỐNG MẤT CHỮ (CỰC KỲ QUAN TRỌNG — KHÔNG ĐƯỢC VI PHẠM):
   - **VÙNG CẤM LOGO GDU**: Logo GDU được hệ thống gắn cố định ở góc trên-trái (`top: 40px; left: 56px`, chiếm vùng `x: 0..340px, y: 0..115px`). **TUYỆT ĐỐI KHÔNG** đặt tiêu đề, eyebrow, badge hay bất kỳ chữ nào trong vùng `top < 120px` bên trái! Toàn bộ container nội dung PHẢI đặt `padding-top: 124px` (hoặc đặt header/eyebrow lệch hẳn sang phải `padding-left: 360px` / `text-align: right`).
   - **CHỐNG TRÀN CHỮ RA KHỎI KHỐI / PILL**:
     * **CẤM** vẽ nhãn/pill/badge chứa chữ tiếng Việt bằng SVG `<rect width="...">` cố định kích thước (chỉ dùng SVG cho hình vẽ minh họa `DrawSVG` và icon). Mọi badge, pill, thẻ chữ PHẢI dùng HTML `<div>`/`<span>` với `width: fit-content; max-width: 100%; height: auto; padding: 10px 22px; white-space: normal; overflow-wrap: break-word;`.
     * **CẤM** đặt `width` quá hẹp hoặc `height` cố định (px) trên bất kỳ thẻ/card nào chứa chữ.
     * **CẤM** dùng `position: absolute` cho nhãn chú thích, badge, pill hay legend nổi lơ lửng trên biểu đồ/tiêu đề (dễ bay đè lên dòng tiêu đề!); hãy xếp tiêu đề, chú thích và biểu đồ theo `display: flex; flex-direction: column; gap: 16px;` sạch sẽ.
   - **CHỐNG RỜI KHỚP HÌNH VẼ SVG & CHỐNG CHỮ ĐÈ ĐƯỜNG NỐI**:
     * **CẤM** vẽ vật thể cơ khí có các bộ phận rời nhau chuyển động độc lập (vd: cán cân tách riêng thanh đòn và 2 đĩa cân xoay riêng → chắc chắn bị rơi đĩa!). Nếu có chuyển động xoay/lắc, **BẮT BUỘC gom toàn bộ bộ phận liên kết vào cùng 1 thẻ `<g>` duy nhất** và animate cả `<g>` đó, hoặc ưu tiên sơ đồ hình học phẳng (nodes, cards, biểu đồ, vòng tròn, mũi tên kết nối).
     * **CẤM TUYỆT ĐỐI** vẽ đường nối / mũi tên SVG chĩa ra khoảng trống hoặc cố nối từ `<svg>` sang các hộp HTML bên ngoài (khác hệ tọa độ nên chắc chắn lệch!). Mọi đường nối trong `<svg>` CHỈ được nối trực tiếp giữa 2 hộp/nút nằm **CÙNG trong 1 `<svg viewBox>`**; nếu nối giữa các thẻ HTML thì dùng mũi tên flex/grid đặt giữa 2 thẻ.
     * **CẤM** để `<text>` trong SVG bị đường thẳng/cạnh tam giác cắt ngang: đặt chữ cách xa đường nối ít nhất 18px VÀ luôn thêm `paint-order: stroke; stroke-width: 8px; stroke-linejoin: round;` với `stroke` trùng màu nền.
     * **CẤM** nhét chữ tiếng Việt vào bên trong hình tròn nhỏ `<circle>` (đặt nhãn bên dưới hoặc bên cạnh hình tròn); danh sách thẻ `01, 02, 03` phải thẳng hàng cùng lề trái (`align-items: stretch`); `body` không đặt `align-items: center` để tránh cắt nửa trên Logo GDU.
     * **CẤM** đặt sơ đồ minh họa SVG xuống lớp nền `z-index: 0` phía sau các thẻ card đặc (sẽ bị thẻ che mất sơ đồ); luôn tách vùng riêng rõ ràng cho sơ đồ SVG.
   - **CHỐNG MẤT / CẮT NỘI DUNG (MISS TEXT)**:
     * **CẤM TUYỆT ĐỐI** dùng `color: transparent`, `-webkit-text-fill-color: transparent` hay `background-clip: text` trên bất kỳ tiêu đề/chữ nào (kết hợp với `SplitText` sẽ làm chữ biến mất hoàn toàn!). Luôn dùng màu chữ đặc có độ tương phản cao (`#0F2B5C`, `#D4A017`, `#FFFFFF`, `#38BDF8`).
     * **CẤM** đặt `overflow: hidden` hoặc `max-height` trên `h1`, `h2`, `h3`, `p` hay card chứa text để không bao giờ bị cắt mất dòng 2.
     * Mọi tiêu đề và nội dung chính PHẢI hoàn tất animation xuất hiện (`opacity: 1`) đầy đủ, không bị dừng nửa chừng.
3. ĐỒNG BỘ TUYỆT ĐỐI VỚI LỜI GIẢNG & FOOTER GỌN:
   - CHỈ vẽ đúng các khái niệm/từ khóa có trong `highlights` và `narration` của cảnh đó — TUYỆT ĐỐI KHÔNG tự bịa thêm thẻ hay kiến thức ngoài lời giảng.
   - Footer siêu mảnh sát đáy (`height: 36px`).
4. ANIMATION MOTION GRAPHICS ĐỈNH CAO — CẤM LÀM KIỂU "SLIDE TĨNH 3 THẺ TRỐNG" (BẮT BUỘC):
   - **TUYỆT ĐỐI CẤM** vẽ 3 ô card trắng trống rỗng chỉ có 1 icon bé xíu ở góc rồi đứng yên như slide PowerPoint!
   - Mỗi cảnh HTML PHẢI giống một **video Motion Graphics Explainer chuyên nghiệp** với đủ 4 kỹ thuật sau:
     1. **Hình minh họa SVG cỡ lớn (chiếm 35%–45% màn hình)** được vẽ trực tiếp theo đúng chủ đề (ví dụ: màn hình laptop thương mại điện tử, biểu đồ mạng lưới kết nối, ví điện tử, mũi tên tương tác) và **tự vẽ nét bằng `DrawSVGPlugin`** (`drawSVG: "0% 100%"`).
     2. **Chuyển cảnh nội bộ thật sự (Multi-Beat Stage Switch)**: KHÔNG bày tất cả ý ra cùng lúc từ đầu đến cuối! Dùng `tl.to()` để **ẩn/trượt khối 1 ra ngoài (`opacity: 0, x: -120, scale: 0.9`)** rồi **kéo khối 2 phóng to vào trung tâm (`opacity: 1, x: 0, scale: 1`)** theo đúng nhịp nói.
     3. **Chuyển động Liên tục Xuyên suốt Cảnh (Continuous Ambient Motion — CẤM ĐỨNG IM SAU GIÂY THỨ 2)**: Toàn bộ đồ họa SVG PHẢI tiếp tục chuyển động mượt mà từ `t = 0` đến `t = DURATION_SEC` ngay trong timeline `tl` theo đúng bản chất môn học:
        - *CNTT/Kỹ thuật*: Vòng quỹ đạo xoay (`rotation: 360`), hạt dữ liệu chạy dọc đường nối (`MotionPathPlugin`), sóng radar lan tỏa từ tâm (`scale: 1 → 2.2, opacity: 0.5 → 0`).
        - *Kinh tế/Tài chính*: Đường biểu đồ tự vẽ lên (`drawSVG`), số liệu `count-up`, cột biểu đồ/mũi tên dòng tiền chuyển động nhịp nhàng theo từng ý giảng.
        - *Luật/Lịch sử/Nhân văn*: Nét vẽ tay `DrawSVG` tuần tự, hiệu ứng bút dạ quang (`scaleX: 0 → 1`) gạch sáng từ khóa đang nói, mốc thời gian trượt và bật sáng tiêu điểm (`Active Node Spotlight`).
        - Kết hợp wrapper `#stage` camera zoom nhẹ (`scale: 1.04, duration: DURATION_SEC, ease: "none"`) + `SplitText` (`type: "words"`).
     4. Tải đủ 4 CDN GSAP 3.13.0 (`gsap.min.js`, `SplitText.min.js`, `DrawSVGPlugin.min.js`, `MotionPathPlugin.min.js`), đăng ký `gsap.registerPlugin(SplitText, DrawSVGPlugin, MotionPathPlugin);`, gán `window.__timelines = [tl];` và chạy thanh tiến độ `4px` sát đáy `0% → 100%`.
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
    preserve_exact_script: bool = True,
) -> str:
    """Format structured lecture metadata + script into a clean user prompt."""
    if preserve_exact_script:
        instruction = (
            "CHẾ ĐỘ ĐỌC NGUYÊN VĂN 100% (BẮT BUỘC): Tách đoạn `lecture_script` thành các cảnh theo đúng thứ tự, "
            "SAO CHÉP NGUYÊN VĂN 100% TỪNG CÂU CHỮ của `lecture_script` vào trường `narration` của từng cảnh "
            "(TUYỆT ĐỐI KHÔNG viết lại, KHÔNG rút gọn, KHÔNG bỏ sót câu nào, KHÔNG tự thêm lời dẫn ngoài kịch bản gốc). "
            "Nhiệm vụ của bạn chỉ là chia ranh giới cảnh hợp lý, chọn `layout_type` đa dạng từ 20 mẫu, "
            "và rút ra `title` + `highlights` ngắn gọn khớp với `narration` đó để vẽ Motion Graphics."
        )
    else:
        instruction = (
            "Chia đoạn `lecture_script` thành 4–6 cảnh bài giảng mạch lạc, giữ nguyên nội dung kiến thức "
            "và các câu hỏi-đáp trong kịch bản gốc; chọn `layout_type` đa dạng từ danh sách 20 mẫu phù hợp từng cảnh."
        )
    payload = {
        "mode": "e_learning_lecture",
        "preserve_exact_script": preserve_exact_script,
        "institution_name": institution_name.strip() or "GIA DINH UNIVERSITY",
        "lesson_code": lesson_code.strip(),
        "lesson_title": lesson_title.strip(),
        "course_code": course_code.strip(),
        "course_name": course_name.strip(),
        "website": website.strip() or "giadinh.edu.vn",
        "lecture_script": script.strip(),
        "instruction": instruction,
    }
    return json.dumps(payload, ensure_ascii=False)
