"""Pre-exam camera-quality check (A3).

Poor lighting, backlighting, and bad camera angle are the most common
causes of face-detection false positives (Respondus documents this in its
own guidance). Measuring and coaching the student before the exam starts
reduces false positives at the source rather than filtering them downstream.
"""

import cv2
import numpy as np

FACE_DARK_THRESHOLD = 60
BACKLIT_DIFF_THRESHOLD = 50
BLUR_THRESHOLD = 50
MIN_FACE_WIDTH_RATIO = 0.18
MAX_OFFCENTER_RATIO = 0.25


def measure(bgr, face_box):
    h_img, w_img = bgr.shape[:2]
    x, y, w, h = [int(v) for v in face_box[:4]]
    x = max(0, min(x, w_img - 1))
    y = max(0, min(y, h_img - 1))
    w = max(1, min(w, w_img - x))
    h = max(1, min(h, h_img - y))

    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    face = gray[y:y + h, x:x + w]
    mask = np.ones_like(gray, dtype=bool)
    mask[y:y + h, x:x + w] = False

    face_center_x, face_center_y = x + w / 2, y + h / 2
    offcenter_ratio = max(
        abs(face_center_x - w_img / 2) / w_img,
        abs(face_center_y - h_img / 2) / h_img,
    )

    return {
        "face_brightness": float(face.mean()) if face.size else 0.0,
        "background_brightness": float(gray[mask].mean()) if mask.any() else 0.0,
        "sharpness": float(cv2.Laplacian(face, cv2.CV_64F).var()) if face.size else 0.0,
        "face_width_ratio": w / w_img,
        "offcenter_ratio": offcenter_ratio,
    }


def evaluate(measurements):
    """measurements: a list of per-frame measure() dicts; averaged to reduce
    single-frame noise before judging each condition."""
    keys = measurements[0].keys()
    avg = {k: sum(m[k] for m in measurements) / len(measurements) for k in keys}

    issues = []
    if avg["face_brightness"] < FACE_DARK_THRESHOLD:
        issues.append({"check": "too_dark", "message": "Your face is hard to see. Put a light in front of you."})
    if avg["background_brightness"] - avg["face_brightness"] > BACKLIT_DIFF_THRESHOLD:
        issues.append({"check": "backlit", "message": "There's a bright light behind you. Turn to face it."})
    if avg["sharpness"] < BLUR_THRESHOLD:
        issues.append({"check": "blurry", "message": "The picture is blurry. Wipe the camera lens."})
    if avg["face_width_ratio"] < MIN_FACE_WIDTH_RATIO:
        issues.append({"check": "too_far", "message": "Move closer to the camera."})
    if avg["offcenter_ratio"] > MAX_OFFCENTER_RATIO:
        issues.append({"check": "off_centre", "message": "Move so your face is in the middle of the picture."})

    return {"measurements": avg, "issues": issues, "passed": len(issues) == 0}
