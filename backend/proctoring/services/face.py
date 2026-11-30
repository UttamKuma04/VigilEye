import cv2
import numpy as np


class FaceService:
    """OpenCV YuNet (detection) + SFace (recognition/embedding)."""

    def __init__(self, yunet_path, sface_path, score_threshold=0.7):
        self.detector = cv2.FaceDetectorYN.create(
            str(yunet_path), "", (640, 480), score_threshold, 0.3, 5000
        )
        self.recognizer = cv2.FaceRecognizerSF.create(str(sface_path), "")

    def detect(self, img):
        """Returns a list of face rows (box, landmarks, score) — largest first."""
        h, w = img.shape[:2]
        self.detector.setInputSize((w, h))
        _, faces = self.detector.detect(img)
        if faces is None:
            return []
        faces = list(faces)
        faces.sort(key=lambda f: f[2] * f[3], reverse=True)  # by box area, descending
        return faces

    def embedding(self, img, face):
        aligned = self.recognizer.alignCrop(img, face)
        emb = self.recognizer.feature(aligned).flatten()
        norm = np.linalg.norm(emb)
        if norm == 0:
            return emb
        return emb / norm

    @staticmethod
    def similarity(a, b):
        return float(np.dot(np.asarray(a), np.asarray(b)))
