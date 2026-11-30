"""Model loading and inference. Everything here runs inside the single
shared inference worker thread (INFERENCE_POOL) — models are loaded once,
in that thread, and are never touched from any other thread.
"""

import threading
from concurrent.futures import ThreadPoolExecutor

import cv2
import numpy as np
from django.conf import settings

from . import thresholds
from .services import quality
from .services.face import FaceService
from .services.gaze import GazeService
from .services.objects import ObjectService

INFERENCE_POOL = ThreadPoolExecutor(max_workers=1)

_face_service = None
_gaze_service = None
_object_service = None
_lock = threading.Lock()

MIN_FACE_WIDTH_PX = 120
ENROLL_AGREEMENT_THRESHOLD = 0.45  # enrollment frames must clearly be the same person


class EnrollmentError(Exception):
    pass


def get_face_service():
    global _face_service
    if _face_service is None:
        with _lock:
            if _face_service is None:
                _face_service = FaceService(settings.YUNET_MODEL, settings.SFACE_MODEL)
    return _face_service


def get_gaze_service():
    global _gaze_service
    if _gaze_service is None:
        with _lock:
            if _gaze_service is None:
                _gaze_service = GazeService(settings.FACE_LANDMARKER_MODEL)
    return _gaze_service


def get_object_service():
    global _object_service
    if _object_service is None:
        with _lock:
            if _object_service is None:
                _object_service = ObjectService(settings.YOLO_MODEL, thresholds.YOLO_CONFIDENCE)
    return _object_service


def decode_jpeg(payload: bytes):
    arr = np.frombuffer(payload, dtype=np.uint8)
    return cv2.imdecode(arr, cv2.IMREAD_COLOR)


def analyze_frame(payload: bytes, enrolled_embedding=None, run_gaze=False, run_quality=False):
    """Runs face presence detection, identity similarity (only when an
    enrolled embedding is supplied — the consumer supplies one every
    IDENTITY_INTERVAL_S seconds, to keep per-frame cost low), gaze (only
    once calibration has completed), and camera-quality measurement (only
    during the pre-exam quality check, A3)."""
    img = decode_jpeg(payload)
    if img is None:
        return {"face_count": 0, "similarity": None, "gaze": None, "quality": None}

    fs = get_face_service()
    faces = fs.detect(img)
    result = {"face_count": len(faces), "similarity": None, "gaze": None, "quality": None}

    if faces:
        largest = faces[0]
        result["box"] = [float(v) for v in largest[:4]]
        if enrolled_embedding is not None:
            emb = fs.embedding(img, largest)
            result["similarity"] = fs.similarity(emb, enrolled_embedding)

        if run_gaze:
            try:
                rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
                result["gaze"] = get_gaze_service().analyze(rgb)
            except Exception:
                result["gaze"] = None

        if run_quality:
            try:
                result["quality"] = quality.measure(img, largest[:4])
            except Exception:
                result["quality"] = None

    return result


def analyze_objects(payload: bytes):
    """Runs YOLOv8n on the given frame. Returns None if the frame can't be
    decoded or the model is unavailable — object detection is optional and
    must never take the rest of the session down with it."""
    img = decode_jpeg(payload)
    if img is None:
        return None
    try:
        counts, best = get_object_service().detect(img)
    except Exception:
        return None
    return {"counts": counts, "best": best}


def enroll(image_payloads):
    """Takes 3 raw JPEG byte strings captured ~1s apart, validates each has
    exactly one clear face, and returns the averaged, normalized embedding
    as a plain list of floats (JSON-serializable)."""
    fs = get_face_service()
    embeddings = []

    for payload in image_payloads:
        img = decode_jpeg(payload)
        if img is None:
            raise EnrollmentError("Could not read one of the captured images.")

        faces = fs.detect(img)
        if not faces:
            raise EnrollmentError("No face found. Please face the camera directly.")
        if len(faces) > 1:
            raise EnrollmentError("More than one face found. Make sure you are alone in frame.")

        face = faces[0]
        if face[2] < MIN_FACE_WIDTH_PX:
            raise EnrollmentError("Move closer to the camera.")

        embeddings.append(fs.embedding(img, face))

    for i in range(1, len(embeddings)):
        if fs.similarity(embeddings[0], embeddings[i]) < ENROLL_AGREEMENT_THRESHOLD:
            raise EnrollmentError(
                "The captured frames don't look consistent. Improve lighting and try again."
            )

    averaged = np.mean(embeddings, axis=0)
    averaged = averaged / np.linalg.norm(averaged)
    return averaged.tolist()
