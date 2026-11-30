import os

from asgiref.sync import sync_to_async
from channels.db import database_sync_to_async
from django.conf import settings
from django.core.files.base import ContentFile

from .models import Evidence

MAX_EVIDENCE_BYTES = 1_000_000  # 1 MB; a 640x480 JPEG is far smaller


@database_sync_to_async
def save_evidence(event_id, event_type, jpeg_bytes, order=0):
    if not jpeg_bytes or len(jpeg_bytes) > MAX_EVIDENCE_BYTES:
        return None
    evidence = Evidence(event_id=event_id, order=order)
    evidence.file.save(f"{event_type}_{event_id}_{order}.jpg", ContentFile(jpeg_bytes), save=True)
    return evidence


@sync_to_async
def save_live_snapshot(session_id, jpeg_bytes):
    live_dir = os.path.join(settings.MEDIA_ROOT, "live")
    os.makedirs(live_dir, exist_ok=True)
    with open(os.path.join(live_dir, f"session_{session_id}.jpg"), "wb") as f:
        f.write(jpeg_bytes)
