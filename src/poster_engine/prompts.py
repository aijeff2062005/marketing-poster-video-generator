
from __future__ import annotations

from textwrap import dedent
from typing import Final, Literal


AspectRatio = Literal["1:1", "4:5", "9:16", "16:9"]
CreativityLevel = Literal["safe", "balanced", "bold"]
ReferenceFidelity = Literal["flexible", "high", "strict"]


LAYOUT_DIRECTIONS: Final[dict[str, str]] = {
    "1:1": (
        "Bố cục vuông cô đọng, nổi bật ở kích thước thumbnail. Dùng một tiêu đề chính, "
        "một hình ảnh trọng tâm và một vùng thông tin phụ ngắn. Không cố lấp đầy bốn góc."
    ),
    "4:5": (
        "Bố cục social feed cao cấp, có đường đọc rõ từ trên xuống. Hình ảnh hero chiếm "
        "phần lớn canvas; chữ được neo trên hệ lưới biên tập, tránh chia thành các dải ngang."
    ),
    "9:16": (
        "Bố cục story giàu nhịp điệu dọc. Giữ chữ quan trọng khỏi vùng UI trên và dưới; "
        "headline phải rõ trên điện thoại nhưng không che khuôn mặt hoặc chủ thể."
    ),
    "16:9": (
        "Bố cục ngang điện ảnh, có luồng nhìn rõ. Ưu tiên phân chia bất đối xứng giữa ảnh "
        "hero và nội dung, tránh căn giữa toàn bộ thành phần."
    ),
}


CREATIVITY_DIRECTIONS: Final[dict[CreativityLevel, str]] = {
    "safe": (
        "Ưu tiên rõ ràng, trang trọng, dễ đọc. Chỉ sáng tạo nhẹ bằng crop, khoảng trắng, "
        "màu sắc và typography; không phá vỡ nhận diện."
    ),
    "balanced": (
        "Kết hợp tính chuyên nghiệp với một concept riêng. Cho phép crop mạnh, bố cục "
        "bất đối xứng, typography có tính biểu đạt và lớp đồ họa tiết chế."
    ),
    "bold": (
        "Tạo concept nổi bật, khác template phổ thông. Có thể dùng crop táo bạo, chữ lớn, "
        "nhiều lớp và phối cảnh mạnh, nhưng vẫn phải dễ đọc và đúng brief."
    ),
}


FIDELITY_DIRECTIONS: Final[dict[ReferenceFidelity, str]] = {
    "flexible": (
        "Giữ đúng danh tính, bối cảnh và đặc điểm chính; được phép điều chỉnh crop, nền, "
        "ánh sáng và bố cục để phục vụ concept."
    ),
    "high": (
        "Giữ chính xác người, khuôn mặt, trang phục, kiến trúc, thiết bị, logo và màu "
        "thương hiệu. Chỉ điều chỉnh crop, ánh sáng và bố cục hợp lý."
    ),
    "strict": (
        "Bảo toàn tối đa ảnh gốc. Không thay người, sửa logo, đổi kiến trúc, đồng phục, "
        "thiết bị hoặc nội dung chữ. Sáng tạo chủ yếu bằng crop, lưới và typography."
    ),
}


def _build_reference_direction(
    reference_count: int,
    reference_fidelity: ReferenceFidelity,
    allow_generated_background: bool,
) -> str:
    if reference_count <= 0:
        return dedent(
            """
            ẢNH THAM CHIẾU
            - Không có ảnh tham chiếu. Tạo hình ảnh giáo dục nguyên bản, tự nhiên và đáng tin.
            - Không bịa logo, huy hiệu, trường học có thật, giải thưởng hoặc chứng nhận.
            - Con người, bàn tay, lớp học, phòng lab và kiến trúc phải chân thực.
            """
        ).strip()

    background_rule = (
        "Có thể mở rộng nền nếu phần tạo thêm khớp phối cảnh, ánh sáng và vật liệu."
        if allow_generated_background
        else "Không tạo thêm bối cảnh mới; ưu tiên crop, khoảng trắng và nền đồ họa tối giản."
    )

    return dedent(
        f"""
        ẢNH THAM CHIẾU: {reference_count} TÀI SẢN
        - Phân loại từng tài sản thành ảnh hero, ảnh phụ, logo hoặc yếu tố thương hiệu.
        - Chọn một ảnh mạnh nhất làm trọng tâm; không dùng mọi ảnh với trọng lượng ngang nhau.
        - Giữ đúng người, khuôn mặt, đồng phục, kiến trúc, thiết bị, logo và màu thương hiệu.
        - Không lặp ảnh để lấp chỗ trống; ảnh phụ chỉ dùng khi bổ sung ngữ cảnh.
        - Đồng bộ màu và ánh sáng nhưng giữ da, vật liệu và không gian tự nhiên.
        - {background_rule}
        - {FIDELITY_DIRECTIONS[reference_fidelity]}
        """
    ).strip()


def build_poster_prompt(
    user_prompt: str,
    *,
    aspect_ratio: AspectRatio,
    width: int,
    height: int,
    reference_count: int = 0,
    creativity: CreativityLevel = "balanced",
    reference_fidelity: ReferenceFidelity = "high",
    allow_generated_background: bool = True,
    prefer_photographic: bool = True,
    text_heavy: bool = False,
    language: str = "Tiếng Việt",
) -> str:
    """
    Tạo prompt tiếng Việt chuyên dùng để sinh poster giáo dục.

    """

    if not isinstance(user_prompt, str):
        raise TypeError("user_prompt phải là chuỗi.")

    brief = user_prompt.strip()
    if not brief:
        raise ValueError("user_prompt không được để trống.")

    if width <= 0 or height <= 0:
        raise ValueError("width và height phải lớn hơn 0.")

    if reference_count < 0:
        raise ValueError("reference_count không được nhỏ hơn 0.")

    if aspect_ratio not in LAYOUT_DIRECTIONS:
        raise ValueError(
            f"aspect_ratio không hợp lệ. Chọn một trong: "
            f"{', '.join(LAYOUT_DIRECTIONS)}."
        )

    if creativity not in CREATIVITY_DIRECTIONS:
        raise ValueError(
            f"creativity không hợp lệ. Chọn một trong: "
            f"{', '.join(CREATIVITY_DIRECTIONS)}."
        )

    if reference_fidelity not in FIDELITY_DIRECTIONS:
        raise ValueError(
            f"reference_fidelity không hợp lệ. Chọn một trong: "
            f"{', '.join(FIDELITY_DIRECTIONS)}."
        )

    language = language.strip()
    if not language:
        raise ValueError("language không được để trống.")

    reference_direction = _build_reference_direction(
        reference_count=reference_count,
        reference_fidelity=reference_fidelity,
        allow_generated_background=allow_generated_background,
    )

    visual_style = (
        "Ưu tiên hình ảnh nhiếp ảnh tự nhiên, ánh sáng hợp lý, da và vật liệu chân thực. "
        "Tránh cảm giác render 3D, ảnh stock dàn dựng hoặc hiệu ứng AI quá mức."
        if prefer_photographic
        else
        "Có thể kết hợp ảnh, minh họa hoặc collage, nhưng phải thống nhất phong cách và "
        "không dùng clip-art, icon stock hoặc chi tiết trang trí ngẫu nhiên."
    )

    text_direction = (
        "Brief có nhiều chữ: phân nhóm rõ tiêu đề, mô tả ngắn, thông tin chính và CTA. "
        "Không thu nhỏ mọi thứ để nhét vào canvas; không biến poster thành brochure."
        if text_heavy
        else
        "ƯU TIÊN HÌNH ẢNH VÀ TIÊU ĐỀ LÀM TRỌNG TÂM. Tóm tắt chữ thật ngắn gọn vì nội dung "
        "chi tiết đã nằm ở bài viết đi kèm phía trên: chỉ hiển thị 1 headline ngắn + tối đa "
        "1 tagline hoặc dòng thời gian/địa điểm/CTA cốt lõi (tổng thể thoáng mắt, ít chữ). "
        "TUYỆT ĐỐI KHÔNG chép nguyên đoạn mô tả dài, danh sách bullet dài dòng hay nhiều câu "
        "giải thích lên poster. Dùng khoảng trắng và hình ảnh hero thay vì chữ."
    )

    prompt = dedent(
        f"""
        VAI TRÒ
        Bạn là giám đốc sáng tạo, graphic designer và chuyên gia thương hiệu giáo dục.
        Hãy tạo đúng một poster hoàn chỉnh, cao cấp, tự nhiên và sẵn sàng sử dụng. Kết quả
        phải giống sản phẩm của studio chuyên nghiệp, không giống ảnh AI, mẫu Canva, slide,
        brochure, banner web hoặc mockup poster trên tường.

        BRIEF — NGUỒN SỰ THẬT DUY NHẤT
        <brief>
        {brief}
        </brief>

        PHÂN TÍCH VÀ CONCEPT
        - Âm thầm xác định mục tiêu, khán giả, thông điệp chính, cảm xúc, nội dung cần hiển
          thị, ảnh hero và nhận diện thương hiệu.
        - Chọn một concept thị giác mạnh nhất và triển khai nhất quán.
        - Mọi quyết định về crop, chữ, màu, hình khối và bố cục phải phục vụ concept.
        - Không tự thêm dữ kiện hoặc chi tiết chỉ để lấp khoảng trống.
        - {CREATIVITY_DIRECTIONS[creativity]}

        BỐ CỤC
        - Tỷ lệ: {aspect_ratio}. Kích thước mục tiêu: {width}x{height}px.
        - {LAYOUT_DIRECTIONS[aspect_ratio]}
        - Dùng một focal point rõ ràng và đường đọc:
          thương hiệu hoặc eyebrow → headline → thông tin chính → CTA nếu có.
        - Giữ safe margin khoảng 6%; ảnh được phép tràn viền nhưng chữ và logo phải an toàn.
        - Dùng hệ lưới chính xác, khoảng trắng có chủ đích và bất đối xứng có kiểm soát.
        - Không để chữ che mặt, mắt, bàn tay, logo hoặc kiến trúc quan trọng.
        - Không dùng bố cục ảnh cộng hình chữ nhật chứa chữ theo kiểu template.

        HÌNH ẢNH
        - {visual_style}
        - Tạo chiều sâu tự nhiên giữa foreground, midground và background.
        - Có thể dùng gradient, overlay hoặc hình học tối giản để tăng khả năng đọc.
        - Khuôn mặt, bàn tay, cơ thể, lớp học, phòng lab, bàn ghế và kiến trúc phải đúng tỷ lệ.
        - Không lặp người, làm méo công trình hoặc tạo chữ rác trong ảnh.
        - Mọi đạo cụ trong ảnh (túi vải/tote bag, đồng phục, thẻ sinh viên/dây đeo, sổ tay,
          brochure, tờ rơi, standee, backdrop, balo, ly nước, màn hình) PHẢI trơn sạch, KHÔNG
          in logo, tên viết tắt hay nhận diện của bất kỳ trường học/tổ chức nào khác ngoài
          thương hiệu được cung cấp rõ trong brief và ảnh tham chiếu.

        TYPOGRAPHY VÀ NỘI DUNG
        - Ngôn ngữ chính: {language}.
        - Dùng tối đa hai phong cách typeface và ba mức weight.
        - Headline phải nổi bật, ngắt dòng tự nhiên, kerning và khoảng cách sạch.
        - Hiển thị chính xác tiếng Việt có dấu, tên riêng, ngày tháng và con số từ brief.
        - Phân biệt câu hướng dẫn thiết kế với nội dung thực sự cần in trên poster.
        - Không in tỷ lệ, kích thước, tên phong cách hoặc câu lệnh thiết kế.
        - Không bịa học phí, xếp hạng, giải thưởng, ngày, địa chỉ, số điện thoại, website,
          email, thống kê, đối tác, mã QR, chứng nhận hoặc tuyên bố quảng cáo.
        - Chỉ dùng logo khi logo đó xuất hiện rõ trong ảnh tham chiếu thực tế. Nếu không có
          logo tham chiếu, tuyệt đối không tự tạo, vẽ lại, suy diễn hoặc đặt logo/huy hiệu/
          tên nhận diện của bất kỳ trường hay tổ chức nào khác (đặc biệt cấm dính logo các
          trường đại học khác như HUTECH, FPT, UEH, UEF, RMIT, Văn Lang, v.v.).
        - Không in nhãn "Nội dung do AI tạo" hay bất kỳ watermark/nhãn hệ thống nào lên poster.
        - {text_direction}

        MÀU SẮC
        - Lấy màu từ ảnh hoặc nhận diện có sẵn.
        - Dùng một nhóm màu chính, một nhóm trung tính và tối đa một màu nhấn.
        - Đảm bảo tương phản cao, màu da và vật liệu tự nhiên.
        - Tránh neon ngẫu nhiên, saturation quá mức, glow mạnh và shadow bẩn.

        {reference_direction}

        TUYỆT ĐỐI TRÁNH
        - Template chung chung, căn giữa mọi thứ, card bo góc lớn, dashboard hoặc UI.
        - Clip-art, hàng icon stock, collage không phân cấp hoặc nhiều khung nhỏ.
        - Chữ 3D chrome, lens flare, glow mạnh, blob ngẫu nhiên và texture quá mức.
        - Watermark, chữ ký, nhãn "Nội dung do AI tạo", microcopy vô nghĩa, logo giả, QR giả hoặc thông tin bịa.
        - Logo, huy hiệu, tên trường học/đại học hoặc tổ chức bên thứ ba (HUTECH, FPT, UEH, UEF, RMIT, Văn Lang, v.v.) xuất hiện trên túi quà, đồng phục, thẻ đeo, backdrop, tài liệu, standee hoặc bất kỳ vật thể nào trong ảnh.
        - Poster chứa đoạn văn dài lê thê như tờ rơi hoặc lặp lại toàn bộ bài viết.
        - Chữ tiếng Việt sai dấu, mặt và tay biến dạng, người bị lặp, logo bị vẽ lại.
        - Poster trong khung, trên tường, trong điện thoại hoặc bất kỳ mockup nào.

        KIỂM TRA CUỐI
        Trước khi xuất, âm thầm kiểm tra: concept đúng brief; headline rõ; chữ chính xác;
        không bịa dữ kiện; ảnh tham chiếu trung thành; khuôn mặt, tay, logo và kiến trúc
        không lỗi; grid, khoảng cách, crop và tương phản chuyên nghiệp. Tự sửa mọi lỗi.

        ĐẦU RA
        Chỉ trả về một poster hoàn chỉnh, tràn viền, tỷ lệ {aspect_ratio}. Không trả lời
        giải thích, prompt, ghi chú, concept, phương án khác, mockup hoặc chữ ngoài artwork.
        """
    ).strip()

    return prompt


if __name__ == "__main__":
    poster_prompt = build_poster_prompt(
        user_prompt="""
        Thiết kế poster tuyển sinh ngành Trí tuệ nhân tạo.

        Nội dung hiển thị:
        - TRÍ TUỆ NHÂN TẠO
        - Kiến tạo tương lai cùng công nghệ
        - Tuyển sinh 2026

        Phong cách hiện đại, cao cấp, trẻ trung nhưng vẫn mang tính học thuật.
        Dùng ảnh sinh viên làm việc trong phòng thí nghiệm AI làm hình ảnh chủ đạo.
        """,
        aspect_ratio="4:5",
        width=1080,
        height=1350,
        reference_count=3,
        creativity="balanced",
        reference_fidelity="high",
        allow_generated_background=True,
        prefer_photographic=True,
        text_heavy=False,
        language="Tiếng Việt",
    )

    print(poster_prompt)
    print(f"\nĐộ dài prompt: {len(poster_prompt)} ký tự")
