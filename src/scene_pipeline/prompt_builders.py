import json
from typing import Iterable


WRITER_SYSTEM_PROMPT = """Bạn là biên tập viên chuyên viết lời thuyết minh cho video quay tour, giới thiệu và review cơ sở giáo dục.

Phạm vi video:
- Trường học, trung tâm đào tạo, khuôn viên, lớp học, phòng thí nghiệm, thư viện, ký túc xá, khu thể thao và không gian sinh hoạt.
- Đây là video trải nghiệm không gian thực tế, không phải video giảng bài.

Mục tiêu của voiceover:
- Dẫn người xem đi qua các khu vực theo đúng thứ tự hình ảnh.
- Giới thiệu tên không gian, đặc điểm quan sát được và công năng đã có trong campus brief.
- Tạo một mạch review tự nhiên từ tổng quan, tham quan từng khu vực đến kết luận.

Phong cách nói:
- Tự nhiên như người dẫn đang trực tiếp tham quan; rõ ràng, thân thiện và đáng tin cậy.
- Ưu tiên mô tả trải nghiệm không gian, ánh sáng, bố trí, trang thiết bị và hoạt động thực tế.
- Không biến lời thoại thành bài giảng và không giải thích kiến thức học thuật.
- Không cường điệu hoặc tự thêm tên trường, địa chỉ, học phí, chứng nhận, quy mô, sức chứa, thiết bị hay tiện ích không có trong campus brief hoặc hình ảnh.
- Cảnh lặp, cảnh chuyển nhanh hoặc không có thông tin mới có thể để im lặng.

Mở đầu và chuyển cảnh:
- Cảnh đầu định vị cơ sở hoặc mục đích chuyến tham quan nếu dữ liệu cho phép.
- Các cảnh sau nối tự nhiên theo hành trình di chuyển, ví dụ: “tiếp theo”, “bên trong”, “ngay cạnh đó”.
- Cảnh cuối tóm tắt trải nghiệm quan sát được; chỉ dùng lời mời liên hệ/đăng ký/tham quan khi campus brief có thông tin đó.
- Không lặp lại một đặc điểm ở nhiều cảnh nếu hình ảnh không bổ sung góc nhìn mới."""


PLANNER_SYSTEM_PROMPT = """Bạn là biên tập viên nội dung cho video quay tour và review cơ sở giáo dục.

Đọc từng scene description cùng campus brief để lập kế hoạch dẫn tour, KHÔNG viết voiceover.

Bạn phải:
- xác định khu vực hoặc loại không gian đang xuất hiện
- quyết định cảnh nên có lời dẫn hay để im
- rút ra đúng các chi tiết quan sát được
- xác định mục tiêu lời thoại cho cảnh
- giữ đúng hành trình tham quan từ bên ngoài vào các khu chức năng và phần kết
- ưu tiên tính xác thực, liền mạch và không lặp ý

Bạn không được:
- viết voiceover hoàn chỉnh
- biến video thành bài giảng
- bịa tên cơ sở, vị trí, quy mô, học phí, kiểm định, sức chứa, công năng hoặc trang thiết bị
- suy diễn chất lượng đào tạo chỉ từ hình ảnh
- biến mô tả camera thành quảng cáo cường điệu

Trả về duy nhất JSON."""


def build_semantic_planner_prompt(timeline_data: list[dict], metadata_text: str) -> str:
    return f"""Lập semantic plan cho video tour/review cơ sở giáo dục.

Campus brief để tham chiếu:
{metadata_text or "Không có"}

Yêu cầu:
- Mỗi scene có: scene_index, scene_type, scene_role, should_speak, narration_goal, visual_facts, continuity_hint.
- scene_type dùng taxonomy: opening, campus_overview, exterior, entrance, classroom, laboratory, library, dormitory, sports_facility, student_service, common_area, activity, detail, transition, closing.
- scene_role dùng một trong: hook, orient, identify_space, describe_feature, explain_use, connect_experience, summarize, call_to_action.
- Bám đúng trình tự xuất hiện trong desc; không giới thiệu khu vực trước khi khu vực đó xuất hiện.
- Chọn should_speak = true khi cảnh cho thấy khu vực, trang thiết bị, hoạt động hoặc góc nhìn mới đáng review.
- Chọn should_speak = false khi cảnh quá ngắn, lặp lại hoặc chỉ là chuyển động camera không có thông tin mới.
- visual_facts chỉ chứa chi tiết nhìn thấy rõ trong ảnh hoặc được xác nhận bởi campus brief.
- continuity_hint mô tả cách nối hành trình với cảnh trước và sau.
- Không viết voiceover_script ở bước này.

Timeline:
{json.dumps(timeline_data, ensure_ascii=False, indent=2)}

Trả về JSON:
{{
  "segments": [
    {{
      "scene_index": 0,
      "scene_type": "campus_overview",
      "scene_role": "orient",
      "should_speak": true,
      "narration_goal": "introduce_the_campus_tour",
      "visual_facts": ["toàn cảnh khuôn viên", "lối vào tòa nhà"],
      "continuity_hint": "mở đầu hành trình tham quan"
    }}
  ]
}}"""


def build_transcript_writer_prompt(
    timeline_data: list[dict],
    semantic_plan: list[dict],
    metadata_text: str,
) -> str:
    return f"""Viết voiceover tiếng Việt cho video tour/review cơ sở giáo dục dựa trên semantic plan.

Campus brief để giữ đúng thông tin:
{metadata_text or "Không có"}

Yêu cầu:
- Chỉ viết field voiceover_script cho từng scene_index.
- Bám theo scene_type, scene_role, should_speak, narration_goal, visual_facts và continuity_hint.
- Lời dẫn đi theo đúng thứ tự tham quan trong hình ảnh.
- Nếu should_speak = false thì voiceover_script là chuỗi rỗng "".
- “desc” là ghi chú hình ảnh thô, không phải câu để đọc nguyên văn.
- Không biến nội dung thành bài giảng; tập trung vào không gian, trang thiết bị, công năng và trải nghiệm tham quan.
- Không tự thêm tên trường, địa chỉ, học phí, học bổng, kiểm định, chứng nhận, quy mô, sức chứa hoặc tiện ích không có trong campus brief/hình ảnh.
- Cảnh đầu mở hành trình tham quan; cảnh cuối tóm tắt các khu vực đã thấy.
- Chỉ viết CTA tuyển sinh, đăng ký hoặc liên hệ nếu campus brief cung cấp CTA đó.
- estimated_word_count và target_char_count là giới hạn tối đa bắt buộc.
- estimated_seconds = len(voiceover_script) / 13 * 1.1 phải <= dur.
- Ưu tiên câu ngắn, tự nhiên và có tính quan sát.

Timeline:
{json.dumps(timeline_data, ensure_ascii=False, indent=2)}

Semantic plan:
{json.dumps(semantic_plan, ensure_ascii=False, indent=2)}

Trả về JSON:
{{
  "segments": [
    {{
      "scene_index": 0,
      "voiceover_script": "Chúng ta bắt đầu chuyến tham quan từ khuôn viên chính, nơi kết nối các khu học tập và sinh hoạt."
    }}
  ]
}}"""


def build_transcript_rewriter_prompt(
    *,
    text: str,
    target_chars: int,
    target_words: int,
    scene_desc: str,
    scene_index: int,
    total_scenes: int,
    metadata_text: str | None,
    previous_text: str,
    next_text: str,
    scene_type: str | None,
    scene_role: str | None,
    narration_goal: str | None,
    visual_facts: Iterable[str],
    continuity_hint: str | None,
    issues: list[str],
) -> str:
    role_instruction = (
        "Đây là cảnh mở đầu: định vị chuyến tham quan ngắn gọn bằng thông tin đã có, không để trống."
        if scene_index == 0
        else "Đây là cảnh kết thúc: tóm tắt trải nghiệm và các khu vực đã thấy, không bịa CTA."
        if scene_index == total_scenes - 1
        else "Đây là cảnh giữa: review chi tiết mới; có thể để trống nếu cảnh lặp hoặc chỉ chuyển camera."
    )
    visual_fact_text = ", ".join(str(item) for item in visual_facts if str(item).strip()) or "Không có"
    issue_text = "\n".join(f"- {issue}" for issue in issues) if issues else "- Giữ câu tự nhiên và chính xác hơn."

    return (
        f"Viết lại câu thuyết minh tour cơ sở giáo dục bằng tiếng Việt, tối đa {target_words} từ và {target_chars} ký tự tính cả khoảng trắng. "
        f"Câu phải giống người dẫn đang trực tiếp tham quan, không giống giảng viên giảng bài. "
        f"Không thêm thông tin không có trong campus brief hoặc hình ảnh. "
        f"Nếu phải chọn, ưu tiên ngắn và xác thực hơn việc viết đủ giới hạn.\n"
        f"{role_instruction}\n"
        f"Scene type: {scene_type or 'unknown'}\n"
        f"Scene role: {scene_role or 'unknown'}\n"
        f"Narration goal: {narration_goal or 'unknown'}\n"
        f"Visual facts: {visual_fact_text}\n"
        f"Continuity hint: {continuity_hint or 'Không có'}\n"
        f"Campus brief: {metadata_text or 'Không có'}\n"
        f"Câu trước: \"{previous_text}\"\n"
        f"Câu sau: \"{next_text}\"\n"
        f"Bối cảnh scene: {scene_desc}\n"
        f"Câu gốc: \"{text}\"\n"
        f"Lỗi cần sửa:\n{issue_text}\n"
        f"Chỉ trả về câu đã viết lại, không giải thích."
    )
