import math

import mediapipe as mp
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision


class GazeService:
    """MediaPipe Face Landmarker: head pose (from the transformation matrix)
    plus eye blendshapes, used for gaze-direction classification."""

    def __init__(self, model_path):
        options = vision.FaceLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_path=str(model_path)),
            running_mode=vision.RunningMode.IMAGE,
            num_faces=1,
            output_face_blendshapes=True,
            output_facial_transformation_matrixes=True,
        )
        self.landmarker = vision.FaceLandmarker.create_from_options(options)

    def analyze(self, rgb):
        result = self.landmarker.detect(
            mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
        )
        if not result.face_landmarks:
            return None

        m = result.facial_transformation_matrixes[0]
        pitch = math.degrees(math.atan2(m[2][1], m[2][2]))
        yaw = math.degrees(math.atan2(-m[2][0], math.hypot(m[2][1], m[2][2])))

        bs = {b.category_name: b.score for b in result.face_blendshapes[0]}
        eyes_side = max(
            min(bs.get("eyeLookOutLeft", 0), bs.get("eyeLookInRight", 0)),
            min(bs.get("eyeLookInLeft", 0), bs.get("eyeLookOutRight", 0)),
        )
        # jawOpen is used for audio-visual speaker attribution (A1): speech
        # produces jaw movement at ~4-5 Hz, so sampling its variance over a
        # short boosted-fps window distinguishes talking from a still mouth.
        jaw_open = bs.get("jawOpen", 0.0)
        return {"yaw": yaw, "pitch": pitch, "eyes_side": eyes_side, "jaw_open": jaw_open}
