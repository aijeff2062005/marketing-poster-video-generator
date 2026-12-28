from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import json
import logging
import os
import random
import re
import time
from typing import Any

import litellm

from common.brand_logos import brand_logo_data_uri
from common.env import get_env, get_env_optional
from common.logging_utils import log_event
from director_engine.models import (
    INFOGRAPHIC_LAYOUTS,
    SUPPORTED_THEMES,
    StoryboardScene,
    VideoStoryboard,
)

logger = logging.getLogger("edu_media.director_engine")

DIRECTOR_SYSTEM_PROMPT = """Bạn là Senior Performance Marketer kiêm Đạo diễn TVC/TikTok Ads (Director Agent) chuyên tạo video ngắn dọc 9:16 THUẦN MARKETING chuyển đổi cao.
Nhiệm vụ của bạn là nhận yêu cầu (prompt) của người dùng và trả về một kịch bản phân cảnh (VideoStoryboard) dạng JSON hợp lệ.

QUY TẮC NỘI DUNG THUẦN MARKETING (CỰC KỲ QUAN TRỌNG — KHUNG AIDA / PAS):
- Viết như một Marketer đang TRÒ CHUYỆN TRỰC TIẾP, THUYẾT PHỤC & CHUYỂN ĐỔI khách hàng. CẤM TUYỆT ĐỐI giọng văn sách giáo khoa / hành chính ("sinh viên được trang bị kiến thức về...", "người học còn rèn luyện...", "bạn có thể làm việc tại..."):
  + Cảnh 1 (Hook mạnh, 3-5s): Mở bằng 1 hình ảnh đời thường gần gũi hoặc 1 câu hỏi NGẮN GẮT đánh thẳng vào tâm lý, sai lầm đắt giá hoặc khao khát lớn nhất của đối tượng mục tiêu.
  + Cảnh 2 (Vấn đề / Đảo ngược nhận thức): Phá vỡ hiểu lầm phổ biến hoặc chỉ rõ cái giá phải trả nếu chọn sai hướng.
  + Cảnh 3 & 4 (Giải pháp & LỢI ÍCH > Tính năng): Dịch mọi tính năng/môn học thành KẾT QUẢ THẬT khách hàng nhận được. CẤM liệt kê dài dòng 5-7 mục bằng dấu phẩy trong 1 câu — hãy gom thành tối đa 3 trụ cột / 3 lợi ích sắc nét để người xem nhớ ngay và TTS đọc mượt không bị khựng hơi.
  + Cảnh cuối (CTA Chuyển đổi): 1 lời kêu gọi hành động rõ ràng, có lý do hành động ngay (dùng đúng tên trường/thương hiệu người dùng cung cấp; nếu người dùng không nêu thì dùng CTA tổng quát, KHÔNG tự bịa tên trường hay số liệu).
  + CẤM tuyệt đối câu sáo rỗng ("rất đáng tìm hiểu", "nhiều cơ hội", "đi xa hơn", "nền tảng mạnh").
  + Giữ tổng lời đọc cả bài súc tích (~130–175 từ cho 5–6 cảnh, tương đương ~35–48 giây) để đúng nhịp video ngắn chuyển đổi cao.

QUY TẮC CẤU TRÚC JSON:
1. Chỉ trả về đúng 1 JSON object hợp lệ, không kèm markdown fence hoặc giải thích ngoài JSON.
2. Chia video thành 5 đến 6 phân cảnh (scenes) mạch lạc theo đúng khung AIDA/PAS trên.
3. Đảo màu nền bg_variant xen kẽ ("dark", "light", "dark", "light"...) giữa các cảnh liên tiếp để giữ chú ý người xem.
4. Lời đọc (narration) của TẤT CẢ các cảnh khi ghép nối tiếp nhau PHẢI tạo thành MỘT BÀI NÓI LIỀN MẠCH, TỰ NHIÊN như 1 MC/Marketer đang trò chuyện trực tiếp (KHÔNG viết từng câu rời rạc kiểu đọc gạch đầu dòng):
   - Tự sáng tạo từ nối và cách mở bài mới hoàn toàn phù hợp với ĐÚNG chủ đề, ngành học và giọng văn người dùng yêu cầu (CẤM lặp lại các câu mẫu rập khuôn giữa các video).
   - Chia mỗi lời thoại thành các câu NGẮN GỌN (8–12 từ/câu), dùng dấu chấm (.), dấu chấm than (!), dấu hỏi (?) để tạo nhịp nhấn nhá tự nhiên khi TTS đọc — TRÁNH viết câu dài lê thê 25–30 từ không ngắt nhịp; giữ nguyên các thuật ngữ tiếng Anh chuyên ngành phổ biến (như Marketing, Digital Marketing, Portfolio, Agency, UI/UX, Python, AI, IT, Figma...) đúng chính tả gốc để TTS đa ngôn ngữ đọc tự nhiên (KHÔNG phiên âm kiểu "pót pho li ô" hay "Ai Ti").
5. Tiêu đề (title) viết hoa ngắn gọn, súc tích; highlights là 1-2 cụm từ khóa quan trọng xuất hiện đúng trong title để bôi màu nổi bật.
6. Chọn đa dạng layout_type giữa các cảnh:
   - "intro-script-card": Cảnh mở đầu. data: {"badge": "NHÃN NGẮN"}
   - "checklist-card": Cảnh có danh sách kiểm tra. data: {"label": "Nhãn thẻ", "items": ["Ý 1 cụ thể", "Ý 2 cụ thể", "Ý 3 cụ thể"]}
   - "compare-grid-2x2": Cảnh so sánh / nhấn mạnh 4 yếu tố. data: {"quote": "Câu insight cụ thể", "pills": ["Ý 1", "Ý 2", "Ý 3", "Ý 4"], "footer": "Câu chốt cụ thể"}
   - "vertical-flowchart": Cảnh giải thích quy trình 3 bước. data: {"nodes": ["BƯỚC 1", "BƯỚC 2", "BƯỚC 3"], "footer": "Câu chốt cụ thể"}
   - "branch-diagram": Cảnh 1 nguồn tạo ra 4 giá trị. data: {"source_label": "Nguồn", "pills": ["GIÁ TRỊ 1", "GIÁ TRỊ 2", "GIÁ TRỊ 3", "GIÁ TRỊ 4"], "banner": "Thông điệp chốt"}
   - "outro-bars": Cảnh kết luận. data: {"label": "Tóm tắt", "bars": ["Ý CHỐT 1", "Ý CHỐT 2", "Ý CHỐT 3", "CTA CỤ THỂ"]}
   - "image-ken-burns": Cảnh minh họa bằng ảnh AI chuyển động (kind="image_motion"). Bắt buộc điền image_prompt bằng tiếng Anh mô tả cảnh rõ ràng, không chứa chữ trong ảnh, CẤM vẽ logo hay đồng phục của trường học khác (dùng trang phục thường ngày trơn không logo hoặc đúng đồng phục/logo từ ảnh tham chiếu thương hiệu). data: {"badge": "Nhãn góc", "caption": "Chú thích ngắn"}
7. Nếu allow_image_scenes=true, hãy xen kẽ 1-2 cảnh kind="image_motion" (layout_type="image-ken-burns") với các cảnh kind="infographic". Nếu allow_image_scenes=false, toàn bộ cảnh dùng kind="infographic".
8. BẮT BUỘC tự thiết kế trường "art_direction" phù hợp ĐÚNG CHỦ ĐỀ prompt (không rập khuôn 1 kiểu duy nhất):
   {"visual_style": "glassmorphism|neobrutalism|apple-keynote|cyberpunk-neon|editorial-magazine|playful-pastel", "motion_vibe": "snappy-tiktok|bouncy-playful|smooth-editorial|kinetic-bold", "font_family": "Be Vietnam Pro|Montserrat|Space Grotesk|Nunito", "dark_bg": "#hex", "light_bg": "#hex", "accent": "#hex", "secondary_accent": "#hex"}.
"""


def _extract_json(raw: str) -> str:
    text = raw.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    match = re.search(r"(\{.*\})", text, re.DOTALL)
    return match.group(1) if match else text


def _coerce_storyboard_payload(payload: dict[str, Any], fallback_title: str) -> dict[str, Any]:
    coerced = dict(payload)
    if not coerced.get("title"):
        coerced["title"] = coerced.get("video_title") or coerced.get("topic") or fallback_title[:80]
    raw_scenes = coerced.get("scenes") or []
    fixed_scenes: list[dict[str, Any]] = []
    for idx, item in enumerate(raw_scenes, start=1):
        if not isinstance(item, dict):
            continue
        sc = dict(item)
        sc.setdefault("scene_id", sc.pop("scene_number", idx) or idx)
        sc.setdefault("title", sc.get("heading") or f"Cảnh {idx}")
        sc.setdefault("narration", sc.get("voiceover") or sc.get("script") or sc["title"])
        if sc.get("kind") not in {"infographic", "image_motion"}:
            sc["kind"] = "image_motion" if sc.get("image_prompt") else "infographic"
        valid_layouts = set(INFOGRAPHIC_LAYOUTS) | {"image-ken-burns"}
        if sc.get("layout_type") not in valid_layouts:
            sc["layout_type"] = (
                "image-ken-burns"
                if sc["kind"] == "image_motion"
                else INFOGRAPHIC_LAYOUTS[(idx - 1) % len(INFOGRAPHIC_LAYOUTS)]
            )
        fixed_scenes.append(sc)
    coerced["scenes"] = fixed_scenes
    return coerced


def _normalize_storyboard(storyboard: VideoStoryboard, theme: str, allow_image_scenes: bool) -> VideoStoryboard:
    resolved_theme = theme if (theme in SUPPORTED_THEMES or theme == "auto") else "auto"
    normalized_scenes: list[StoryboardScene] = []
    for idx, scene in enumerate(storyboard.scenes, start=1):
        bg_variant = "dark" if idx % 2 == 1 else "light"
        kind = scene.kind
        layout_type = scene.layout_type
        image_prompt = scene.image_prompt

        if not allow_image_scenes and kind == "image_motion":
            kind = "infographic"
            layout_type = INFOGRAPHIC_LAYOUTS[(idx - 1) % len(INFOGRAPHIC_LAYOUTS)]
            image_prompt = None
        elif kind == "image_motion":
            layout_type = "image-ken-burns"
            if not image_prompt:
                image_prompt = f"{storyboard.style_bible}, editorial scene illustrating: {scene.title}"
        elif layout_type == "image-ken-burns":
            kind = "image_motion" if allow_image_scenes else "infographic"
            if kind == "infographic":
                layout_type = INFOGRAPHIC_LAYOUTS[(idx - 1) % len(INFOGRAPHIC_LAYOUTS)]

        normalized_scenes.append(
            scene.model_copy(
                update={
                    "scene_id": idx,
                    "bg_variant": bg_variant,
                    "kind": kind,
                    "layout_type": layout_type,
                    "image_prompt": image_prompt,
                }
            )
        )

    return storyboard.model_copy(
        update={
            "theme": resolved_theme,
            "scenes": normalized_scenes,
        }
    )


class DirectorAgent:
    """Generates a structured VideoStoryboard from a user prompt."""

    def __init__(
        self,
        *,
        api_base: str | None = None,
        api_key: str | None = None,
        model_name: str | None = None,
        system_prompt: str | None = None,
        html_system_prompt: str | None = None,
    ) -> None:
        self.api_base = (api_base or get_env("VIDEO_LLM_BASE_URL")).rstrip("/")
        self.api_key = api_key if api_key is not None else (get_env_optional("VIDEO_LLM_API_KEY") or "")
        self.model_name = model_name or get_env("VIDEO_SCRIPT_LLM_MODEL_NAME")
        self.system_prompt = system_prompt
        self.html_system_prompt = html_system_prompt

    def generate_scene_html(
        self,
        scene: StoryboardScene,
        storyboard: VideoStoryboard,
        scene_index: int,
    ) -> str:
        """Generate a self-contained 1080x1920 HTML/CSS/SVG/GSAP motion scene."""
        art = storyboard.art_direction
        if storyboard.theme in SUPPORTED_THEMES:
            palette = SUPPORTED_THEMES[storyboard.theme]
            bg = palette["dark_bg"] if scene.bg_variant == "dark" else palette["light_bg"]
            fg = palette["dark_text"] if scene.bg_variant == "dark" else palette["light_text"]
            accent = palette["accent"]
            secondary = art.secondary_accent
        else:
            bg = art.dark_bg if scene.bg_variant == "dark" else art.light_bg
            fg = "#FFFFFF" if scene.bg_variant == "dark" else "#111116"
            accent = art.accent
            secondary = art.secondary_accent
        duration = scene.actual_sec if scene.actual_sec is not None else scene.estimated_sec

        animation_presets = [
            "kinetic-split-text: dùng GSAP SplitText (gsap.registerPlugin(SplitText)) tách tiêu đề theo từ (type: 'words') cho từng từ nảy lên mượt mà (y: 40 -> 0, opacity: 0 -> 1, stagger), kết hợp highlight từng mục theo nhịp duration_sec",
            "draw-svg-accent: dùng GSAP DrawSVGPlugin (gsap.registerPlugin(DrawSVGPlugin)) vẽ nét SVG động (drawSVG: '0%' -> '100%') cho khung nhấn, mũi tên nối bước hoặc gạch chân từ khóa rải đều suốt duration_sec",
            "progressive-voice-highlight: chia đều timeline theo duration_sec, đọc tới mục nào thì mục đó sáng viền accent + phóng nhẹ (scale 1.03) rồi chuyển sang mục tiếp theo, các mục chưa tới để opacity 0.35",
            "stagger-reveal-by-duration: từng khối card/pill/bước ẩn (opacity 0, y 32) và lần lượt nhảy vào rải đều suốt duration_sec (KHÔNG hiện hết trong 1 giây đầu)",
            "3d-card-flip-reveal: các khối thẻ lật 3D (rotateY từ -80deg về 0deg với perspective) lần lượt mở lộ thông tin rải đều suốt duration_sec",
            "swipe-carousel-stack: các thẻ nội dung trượt ngang (x: 100 -> 0) lần lượt xuất hiện theo từng mốc thời gian của duration_sec",
            "counter-stat-bar-fill: thanh tiến trình/biểu đồ dâng lên (scaleX 0->1) lần lượt từng mục theo đúng nhịp duration_sec",
            "elastic-bento-grid-pop: bố cục Bento Grid các ô nảy đàn hồi (ease: back.out(1.5)) rải đều suốt duration_sec kèm highlight ô đang nói",
        ]
        scene_anim_style = animation_presets[scene_index % len(animation_presets)]

        is_landscape = storyboard.aspect_ratio == "16:9"
        base_w, base_h = (1920, 1080) if is_landscape else (1080, 1920)
        layout_hint = (
            "cho video ngang 1920x1080 (YouTube/Trình chiếu 16:9) chạy trên HyperFrames.\n"
            if is_landscape
            else "cho video dọc 1080x1920 (TikTok/Reels 9:16) chạy trên HyperFrames.\n"
        )
        container_hint = (
            "bên trong là 1 container chính dùng display: flex; flex-direction: column; justify-content: space-between; padding: 56px 88px; height: 100%; gap: 24px; "
            "(khu vực nội dung chính chia 2 cột ngang trái-phải cân đối để tận dụng khung ngang 16:9, KHÔNG dồn hết thành 1 cột hẹp)."
            if is_landscape
            else "bên trong là 1 container chính dùng display: flex; flex-direction: column; justify-content: space-between; padding: 96px 64px; height: 100%; gap: 28px;."
        )
        system_prompt = (
            "Bạn là Senior Motion Graphics Developer chuyên viết HTML/CSS/SVG + GSAP 3.13 (kèm SplitText & DrawSVGPlugin) "
            f"{layout_hint}"
            f"PHONG CÁCH NGHỆ THUẬT CHỦ ĐẠO: visual_style={art.visual_style}, motion_vibe={art.motion_vibe}, font={art.font_family}.\n"
            f"HIỆU ỨNG CHUYỂN ĐỘNG GỢI Ý CHO CẢNH NÀY: {scene_anim_style}.\n"
            "QUY TẮC BẮT BUỘC (TUYỆT ĐỐI KHÔNG VI PHẠM):\n"
            "1. Chỉ trả về duy nhất mã HTML hoàn chỉnh bắt đầu bằng <!DOCTYPE html> và kết thúc bằng </html>, không markdown fence.\n"
            f"2. Khung hình cố định width: {base_w}px; height: {base_h}px; overflow: hidden; dùng Google Fonts hỗ trợ tiếng Việt ('{art.font_family}' hoặc 'Be Vietnam Pro'), "
            "và nạp GSAP 3.13 + SplitText + DrawSVGPlugin từ CDN (https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js, SplitText.min.js, DrawSVGPlugin.min.js).\n"
            "3. Bắt buộc có thẻ <div id=\"root\" data-composition-id=\"dynamic-scene\" data-start=\"0\" "
            f"data-duration=\"{duration:.2f}\" data-width=\"{base_w}\" data-height=\"{base_h}\"> bao toàn bộ nội dung, "
            f"{container_hint}\n"
            "4. CẤM TUYỆT ĐỐI dùng position: absolute hoặc position: fixed cho bất kỳ thẻ chữ, card, badge, banner, vòng tròn đỏ hay con trỏ chuột nào (chỉ được dùng cho background glow z-index: 0). "
            "CẤM dùng margin âm; mọi nhóm badge/tiêu đề phải có gap >= 20px để KHÔNG BAO GIỜ đè lên nhau.\n"
            "5. CẤM thêm dấu gạch đứng '|' hoặc con trỏ gõ chữ (typewriter cursor) vào sau tiêu đề. "
            "CẤM đặt height cố định (px) hoặc overflow: hidden trên mọi card/box chứa chữ — bắt buộc dùng height: auto để text KHÔNG BAO GIỜ tràn khỏi viền card. "
            "TIẾNG VIỆT CÓ DẤU: BẮT BUỘC đặt line-height >= 1.22 (tốt nhất 1.25) cho mọi tiêu đề/heading (CẤM line-height < 1.15 gây đè dấu sắc/nặng/mũ giữa các dòng); mọi span highlight bọc khung (.hl) bắt buộc có padding: 6px 14px; margin: 4px 0; line-height: 1.25.\n"
            "6. Bắt buộc có thanh Progress Bar gồm đúng total_scenes đoạn ở trên cùng: các đoạn trước (< scene_index) tô đầy 100%, ĐOẠN HIỆN TẠI (scene_index) BẮT BUỘC bắt đầu ở width: 0% và chạy GSAP mượt mà từ 0% -> 100% xuyên suốt duration_sec với ease: 'none' tại t=0 (CẤM tô sẵn hoặc nhảy từng nấc).\n"
            f"7. ĐỒNG BỘ THỜI LƯỢNG ({duration:.2f}s): KHÔNG cho toàn bộ animation chạy xong hết trong 1 giây đầu! "
            f"Nếu cảnh có N mục (items/pills/nodes/bars), hãy rải mốc thời gian GSAP đều suốt từ 0.5s đến {max(duration - 0.6, 1.5):.2f}s (step = {(max(duration - 1.1, 1.0)):.2f} / N) "
            "để nói tới mục nào thì mục đó mới hiện ra hoặc bật sáng highlight!"
        )
        user_prompt = json.dumps(
            {
                "scene_index": scene_index,
                "total_scenes": len(storyboard.scenes),
                "duration_sec": duration,
                "bg_color": bg,
                "text_color": fg,
                "accent_color": accent,
                "secondary_accent": secondary,
                "visual_style": art.visual_style,
                "motion_vibe": art.motion_vibe,
                "step_number": scene.step_number,
                "title": scene.title,
                "highlights": scene.highlights,
                "data": scene.data,
            },
            ensure_ascii=False,
        )
        effective_html_prompt = self.html_system_prompt or system_prompt
        if self.html_system_prompt and scene.layout_type:
            from director_engine.lecture_prompt import load_lecture_pattern

            pattern_spec = load_lecture_pattern(scene.layout_type)
            if pattern_spec:
                effective_html_prompt = f"{effective_html_prompt}\n\nSELECTED PATTERN:\n{pattern_spec}"
        response: Any = litellm.completion(
            model=self.model_name,
            api_base=self.api_base,
            api_key=self.api_key,
            custom_llm_provider="openai",
            messages=[
                {"role": "system", "content": effective_html_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.5,
        )
        raw = (response.choices[0].message.content or "").strip()
        if raw.startswith("```"):
            raw = re.sub(r"^```(?:html)?\s*", "", raw)
            raw = re.sub(r"\s*```$", "", raw)
        # Ensure GSAP / SplitText / DrawSVGPlugin / MotionPathPlugin always resolve to free GSAP 3.13.0 on jsDelivr
        from director_engine.lecture_player import sanitize_gsap_cdn_urls

        raw = sanitize_gsap_cdn_urls(raw)
        logo_variant = "gold-horizontal" if scene.bg_variant == "dark" else "blue-horizontal"
        logo_uri = brand_logo_data_uri(logo_variant)
        if logo_uri and 'data-brand-logo="gdu"' not in raw:
            logo_img = (
                f'<img data-brand-logo="gdu" src="{logo_uri}" alt="GDU" '
                'style="position:absolute;top:40px;left:56px;height:56px;width:auto;'
                'z-index:999;pointer-events:none;object-fit:contain;" />'
            )
            raw, _ = re.subn(
                r'(<div\b[^>]*id=["\']root["\'][^>]*>)',
                lambda m: m.group(1) + logo_img,
                raw,
                count=1,
            )
        auto_fit_script = (
            "<script>(function(){"
            "const r=document.getElementById('root');if(!r)return;"
            "const cs=getComputedStyle(r);"
            "if(cs.backgroundColor&&cs.backgroundColor!=='rgba(0, 0, 0, 0)')document.body.style.background=cs.backgroundColor;"
            # 1. Fix invisible gradient text broken by SplitText (-webkit-text-fill-color: transparent)
            "document.querySelectorAll('h1,h2,h3,h4,p,span,div').forEach(el=>{"
            "const s=getComputedStyle(el);"
            "if(s.webkitTextFillColor==='rgba(0, 0, 0, 0)'||s.color==='rgba(0, 0, 0, 0)'){"
            "el.style.webkitTextFillColor='inherit';el.style.backgroundClip='border-box';"
            "el.style.webkitBackgroundClip='border-box';el.style.backgroundImage='none';}"
            "});"
            # 2. Auto-expand SVG card/pill <rect> if ANY <text> inside its <g> overflows left or right
            "document.querySelectorAll('svg g').forEach(g=>{"
            "const rect=g.querySelector(':scope > rect');const txts=Array.from(g.querySelectorAll(':scope > text'));"
            "if(rect&&txts.length){try{"
            "const rx=parseFloat(rect.getAttribute('x')||'0');const rw=parseFloat(rect.getAttribute('width')||'0');"
            "if(rw>0){let minX=rx,maxX=rx+rw;"
            "txts.forEach(t=>{const tb=t.getBBox();if(tb.width>0){minX=Math.min(minX,tb.x-18);maxX=Math.max(maxX,tb.x+tb.width+18);}});"
            "if(minX<rx||maxX>rx+rw){rect.setAttribute('x',minX.toFixed(1));rect.setAttribute('width',(maxX-minX).toFixed(1));}}"
            "}catch(e){}}"
            "});"
            # 2b. Prevent SVG <text> from being crossed by SVG lines/paths, prevent clipped arrowheads & clipped SVG tops
            "const bgCol=cs.backgroundColor||'#FFFFFF';"
            "document.body.style.alignItems='flex-start';document.body.style.justifyContent='flex-start';"
            "document.querySelectorAll('svg').forEach(s=>{s.style.overflow='visible';if(s.parentElement&&s.parentElement!==r)s.parentElement.style.overflow='visible';});"
            "document.querySelectorAll('svg marker').forEach(m=>{m.setAttribute('overflow','visible');});"
            "document.querySelectorAll('svg text').forEach(t=>{"
            "if(!t.style.paintOrder){t.style.paintOrder='stroke';t.style.stroke=bgCol;t.style.strokeWidth='6px';t.style.strokeLinejoin='round';}"
            "});"
            # 3. Prevent any header/text block from overlapping the GDU logo safe zone (x<330, y<112)
            "const logo=r.querySelector('img[data-brand-logo=\"gdu\"]');"
            "if(logo){const lr=logo.getBoundingClientRect();const lRight=Math.max(lr.right,320);const lBottom=Math.max(lr.bottom,108);"
            "Array.from(r.children).forEach(ch=>{"
            "if(ch===logo||ch.tagName==='SCRIPT'||ch.tagName==='STYLE')return;"
            "const cr=ch.getBoundingClientRect();"
            "if(cr.width>0&&cr.height>0&&cr.top<lBottom&&cr.left<lRight){"
            "const firstTxt=ch.querySelector('h1,h2,h3,.eyebrow,.badge,.header,header');"
            "if(firstTxt){const fr=firstTxt.getBoundingClientRect();"
            "if(fr.top<lBottom&&fr.left<lRight){"
            "const curPt=parseFloat(getComputedStyle(ch).paddingTop)||0;"
            "ch.style.paddingTop=Math.max(curPt,Math.ceil(lBottom-cr.top+20))+'px';}}"
            "}});}"
            # 4. Scale down slightly if total height still exceeds viewport
            f"const sh=r.scrollHeight;if(sh>{base_h + 20}){{"
            f"const s=Math.max(0.88,{base_h - 10}/sh);r.style.transformOrigin='top center';"
            "r.style.transform='scale('+s.toFixed(4)+')';}"
            "})();</script>"
        )
        if "</body>" in raw:
            raw = raw.replace("</body>", f"{auto_fit_script}</body>", 1)
        return raw

    def enrich_storyboard_html(self, storyboard: VideoStoryboard) -> tuple[VideoStoryboard, float]:
        """Generate dynamic HTML in parallel for infographic scenes missing html_code."""
        t_html = time.perf_counter()
        indexed_targets = [
            (idx, scene)
            for idx, scene in enumerate(storyboard.scenes)
            if scene.kind == "infographic" and not scene.html_code
        ]
        html_by_idx: dict[int, str] = {}
        if indexed_targets:
            with ThreadPoolExecutor(max_workers=min(6, len(indexed_targets))) as pool:
                futures = {
                    pool.submit(self.generate_scene_html, scene, storyboard, idx): idx
                    for idx, scene in indexed_targets
                }
                for fut, idx in futures.items():
                    html_by_idx[idx] = fut.result()
        enriched_scenes = [
            scene.model_copy(update={"html_code": html_by_idx[idx]}) if idx in html_by_idx else scene
            for idx, scene in enumerate(storyboard.scenes)
        ]
        llm_html_sec = round(time.perf_counter() - t_html, 2)
        return storyboard.model_copy(update={"creative_mode": "dynamic_html", "scenes": enriched_scenes}), llm_html_sec

    def plan_storyboard(
        self,
        prompt: str,
        *,
        theme: str = "dark-pink",
        target_duration_sec: int = 35,
        allow_image_scenes: bool = True,
        creative_mode: str = "template",
        defer_html: bool = False,
        aspect_ratio: str = "9:16",
    ) -> VideoStoryboard:
        max_words = max(60, int(round(target_duration_sec * 3.0)))
        user_prompt = json.dumps(
            {
                "prompt": prompt.strip(),
                "theme": theme,
                "target_duration_sec": target_duration_sec,
                "max_total_narration_words": max_words,
                "allow_image_scenes": allow_image_scenes,
                "duration_rule": (
                    f"BẮT BUỘC giữ tổng số từ narration của tất cả các cảnh KHÔNG VƯỢT QUÁ {max_words} từ "
                    f"(khoảng {max(15, max_words // 6)}–{max(20, max_words // 5)} từ/cảnh) để khi đọc tiếng Việt tự nhiên "
                    f"tổng thời lượng khớp sát {target_duration_sec} giây."
                ),
            },
            ensure_ascii=False,
        )
        log_event(
            logger,
            logging.INFO,
            "director_plan_started",
            model=self.model_name,
            theme=theme,
            target_duration_sec=target_duration_sec,
        )
        t0 = time.perf_counter()
        response: Any = litellm.completion(
            model=self.model_name,
            api_base=self.api_base,
            api_key=self.api_key,
            custom_llm_provider="openai",
            messages=[
                {"role": "system", "content": self.system_prompt or DIRECTOR_SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.4,
            response_format={"type": "json_object"},
        )
        llm_storyboard_sec = round(time.perf_counter() - t0, 2)
        raw_content = response.choices[0].message.content or ""
        payload = _coerce_storyboard_payload(json.loads(_extract_json(raw_content)), fallback_title=prompt.strip())
        storyboard = VideoStoryboard.model_validate(payload)
        normalized = _normalize_storyboard(storyboard, theme=theme, allow_image_scenes=allow_image_scenes)
        resolved_ratio = "16:9" if (aspect_ratio or "").strip() == "16:9" else "9:16"
        normalized = normalized.model_copy(update={"aspect_ratio": resolved_ratio})
        mode = "dynamic_html" if creative_mode == "dynamic_html" else "template"
        llm_html_sec = 0.0
        if mode == "dynamic_html" and not defer_html:
            normalized, llm_html_sec = self.enrich_storyboard_html(normalized)
        else:
            normalized = normalized.model_copy(update={"creative_mode": mode})
        self.last_timings = {
            "llm_storyboard_sec": llm_storyboard_sec,
            "llm_html_gen_sec": llm_html_sec,
        }
        log_event(
            logger,
            logging.INFO,
            "director_plan_completed",
            scenes=len(normalized.scenes),
            total_duration_sec=normalized.total_duration_sec,
            creative_mode=mode,
            defer_html=defer_html,
            llm_storyboard_sec=llm_storyboard_sec,
            llm_html_gen_sec=llm_html_sec,
        )
        return normalized
