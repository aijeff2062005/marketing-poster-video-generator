import base64
import logging
from pathlib import Path
import litellm

from common.env import get_env, get_env_optional
from common.logging_utils import log_event

logger = logging.getLogger("edu_media.vlm")


class VLMDescriber:
    """Invokes self-hosted VLM API to describe the visual content of keyframes for each scene."""

    def __init__(self):
        self.api_base = get_env("VIDEO_LLM_BASE_URL")
        self.api_key = get_env_optional("VIDEO_LLM_API_KEY") or ""
        self.model_name = get_env("VIDEO_VLM_MODEL_NAME")

    def describe_scene(self, kf_5_path: Path, kf_50_path: Path, kf_90_path: Path) -> str:
        """Sends 3 keyframes representing 10%, 50%, and 90% of a scene's duration to the VLM for detailed analysis."""
        for p in (kf_5_path, kf_50_path, kf_90_path):
            if not p.exists():
                raise FileNotFoundError(f"Keyframe file not found: {p}")

        log_event(
            logger,
            logging.INFO,
            "vlm_request_started",
            model=self.model_name,
            keyframes=",".join((kf_5_path.name, kf_50_path.name, kf_90_path.name)),
        )

        images_b64 = []
        for p in (kf_5_path, kf_50_path, kf_90_path):
            with open(p, "rb") as f:
                images_b64.append(base64.b64encode(f.read()).decode("utf-8"))

        prompt = """
        Dưới đây là 3 ảnh ở mốc 5%, 50% và 90% của cùng một phân cảnh trong video quay tour/review cơ sở giáo dục.
        Hãy quan sát cả ba ảnh và mô tả khách quan:
        - Loại không gian đang xuất hiện, ví dụ: khuôn viên, lớp học, phòng thí nghiệm, thư viện, ký túc xá hoặc khu thể thao.
        - Bố trí, ánh sáng, bàn ghế, thiết bị, biển tên, hoạt động và các chi tiết thực sự nhìn thấy.
        - Những thay đổi từ ảnh 1 sang ảnh 3, hướng di chuyển của camera và khu vực mới được hé lộ.
        Không đoán tên trường, địa chỉ, công năng, quy mô, sức chứa, chất lượng đào tạo hoặc loại thiết bị khi hình ảnh không đủ căn cứ.
        Không viết lời quảng cáo và không biến cảnh quay thành nội dung giảng bài.
        Mô tả ngắn gọn trong 2-3 câu bằng tiếng Việt.
        """

        content_parts = [{"type": "text", "text": prompt}]
        for b64 in images_b64:
            content_parts.append({
                "type": "image_url",
                "image_url": {"url": f"data:image/jpeg;base64,{b64}"}
            })

        response = litellm.completion(
            model=f"openai/{self.model_name}",
            api_base=self.api_base,
            api_key=self.api_key,
            timeout=60.0,
            messages=[{"role": "user", "content": content_parts}],
        )

        description = response.choices[0].message.content.strip()
        log_event(logger, logging.INFO, "vlm_request_completed", model=self.model_name)
        return description
