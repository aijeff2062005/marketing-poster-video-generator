import argparse
import json
import sys
from pathlib import Path

import cv2
import numpy as np

RATIO = 5 / 4
WINDOW = "Chon vung dan anh 5:4"


def read_image(path):
    return cv2.imdecode(np.fromfile(path, dtype=np.uint8), cv2.IMREAD_COLOR)


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser()
    p.add_argument("image", help="Ảnh template cần chọn vùng")
    p.add_argument("--output", default="box.json")
    args = p.parse_args()

    image = read_image(args.image)
    if image is None:
        raise FileNotFoundError(args.image)
    height, width = image.shape[:2]
    scale = min(1.0, 1400 / width, 850 / height)
    view = cv2.resize(image, (round(width * scale), round(height * scale)))
    state = {"start": None, "box": None, "dragging": False}

    def update_box(x, y):
        sx, sy = state["start"]
        dx, dy = max(1, x - sx), max(1, y - sy)
        box_w = max(dx, round(dy * RATIO))
        box_w = min(box_w, view.shape[1] - sx)
        box_h = round(box_w / RATIO)
        if sy + box_h > view.shape[0]:
            box_h = view.shape[0] - sy
            box_w = round(box_h * RATIO)
        state["box"] = (sx, sy, sx + box_w, sy + box_h)

    def mouse(event, x, y, flags, param):
        if event == cv2.EVENT_LBUTTONDOWN:
            state.update(start=(x, y), box=None, dragging=True)
        elif event == cv2.EVENT_MOUSEMOVE and state["dragging"]:
            update_box(x, y)
        elif event == cv2.EVENT_LBUTTONUP and state["dragging"]:
            update_box(x, y)
            state["dragging"] = False

    cv2.namedWindow(WINDOW, cv2.WINDOW_AUTOSIZE)
    cv2.setMouseCallback(WINDOW, mouse)
    while True:
        canvas = view.copy()
        cv2.putText(canvas, "Keo tu goc trai tren | Enter: luu | R: chon lai | Esc: thoat",
                    (20, 32), cv2.FONT_HERSHEY_SIMPLEX, .7, (0, 255, 255), 2)
        if state["box"]:
            x1, y1, x2, y2 = state["box"]
            cv2.rectangle(canvas, (x1, y1), (x2, y2), (0, 0, 255), 3)
        cv2.imshow(WINDOW, canvas)
        key = cv2.waitKey(20) & 0xFF
        if key in (27, ord("q")):
            break
        if key == ord("r"):
            state.update(start=None, box=None, dragging=False)
        if key in (10, 13) and state["box"]:
            box = [round(value / scale) for value in state["box"]]
            result = {"image": args.image, "ratio": "5:4", "box": box}
            Path(args.output).write_text(json.dumps(result, indent=2), encoding="utf-8")
            print(f"Đã lưu {args.output}: {box}")
            break
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
