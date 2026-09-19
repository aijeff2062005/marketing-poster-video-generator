import base64
import os
from urllib.request import urlopen

import cv2
import numpy as np
from litellm import image_generation

IMAGE_SIZE = "1152x928"


def generate_art(prompt, timeout):
    response = image_generation(
        model=os.environ["POSTER_IMAGE_MODEL"],
        prompt=prompt,
        size=IMAGE_SIZE,
        api_key=os.environ["POSTER_LLM_API_KEY"],
        api_base=os.environ["POSTER_LLM_BASE_URL"],
        custom_llm_provider="litellm_proxy",
        timeout=timeout,
    )
    item = response.data[0]
    image_base64 = getattr(item, "b64_json", None)

    if image_base64:
        raw = base64.b64decode(image_base64.split(",", 1)[-1])
    else:
        with urlopen(item.url, timeout=timeout) as response_file:
            raw = response_file.read()

    image = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise RuntimeError("API trả về dữ liệu ảnh không hợp lệ")
    return image
