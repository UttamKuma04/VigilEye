"""Event lifecycle: open / reopen / close, plus session score recomputation.

A continuous condition (face missing, phone visible, ...) is stored as ONE
event with a start and an end, not as a new row every second. If the same
condition returns within EVENT_COOLDOWN_SECONDS of the previous one closing,
the existing row is reopened instead of creating a new one.

Core logic is plain, synchronous Django ORM code (`_sync` suffix) so it can
be called both from the async WebSocket consumer (via the
`database_sync_to_async`-wrapped functions below) and directly from
synchronous REST views — e.g. A5's rapid-answer detector, which fires from
the answer-autosave endpoint, not from the exam WebSocket.
"""

from datetime import timedelta

from channels.db import database_sync_to_async
from django.utils import timezone

from exams.models import ExamSession

from .models import SuspiciousEvent
from .scoring import compute_score, risk_level, severity_for_weight, weight_for, weights_for_profile
from .thresholds import EVENT_COOLDOWN_SECONDS, SCORE_WINDOW_SECONDS


def _recompute_session_score_sync(session_id):
    session = ExamSession.objects.select_related("exam").get(id=session_id)
    weights = weights_for_profile(session.exam.profile)
    events = list(SuspiciousEvent.objects.filter(session_id=session_id))
    now = timezone.now()
    score = compute_score(events, now, weights)
    level = risk_level(score)

    session.current_score = score
    session.peak_score = max(session.peak_score, score)
    session.risk_level = level
    session.event_count = len(events)
    session.save(update_fields=["current_score", "peak_score", "risk_level", "event_count"])

    return {"score": session.current_score, "peak_score": session.peak_score, "level": level}


def _open_or_reopen_sync(session_id, event_type, confidence=1.0, metadata=None):
    now = timezone.now()
    weight = weight_for(event_type)

    recent_closed = (
        SuspiciousEvent.objects.filter(
            session_id=session_id, event_type=event_type, ended_at__isnull=False
        )
        .order_by("-ended_at")
        .first()
    )
    created = False
    if recent_closed and (now - recent_closed.ended_at).total_seconds() <= EVENT_COOLDOWN_SECONDS:
        recent_closed.ended_at = None
        recent_closed.duration_seconds = None
        meta = recent_closed.metadata or {}
        meta["reopened"] = meta.get("reopened", 0) + 1
        recent_closed.metadata = meta
        recent_closed.confidence = confidence
        recent_closed.save(update_fields=["ended_at", "duration_seconds", "metadata", "confidence"])
        event = recent_closed
    else:
        event = SuspiciousEvent.objects.create(
            session_id=session_id,
            event_type=event_type,
            severity=severity_for_weight(weight),
            score=weight,
            confidence=confidence,
            metadata=metadata or {},
        )
        created = True

    score_info = _recompute_session_score_sync(session_id)
    return event, score_info, created


def _close_event_sync(session_id, event_type):
    event = (
        SuspiciousEvent.objects.filter(
            session_id=session_id, event_type=event_type, ended_at__isnull=True
        )
        .order_by("-started_at")
        .first()
    )
    if event is None:
        return None, _recompute_session_score_sync(session_id)

    now = timezone.now()
    event.ended_at = now
    event.duration_seconds = (now - event.started_at).total_seconds()
    event.save(update_fields=["ended_at", "duration_seconds"])

    score_info = _recompute_session_score_sync(session_id)
    return event, score_info


def _open_and_close_sync(session_id, event_type, confidence=1.0, metadata=None):
    """For momentary events (a tab switch, a single copy) that have no
    meaningful duration — open (or reopen) and immediately close."""
    now = timezone.now()
    weight = weight_for(event_type)

    recent_closed = (
        SuspiciousEvent.objects.filter(
            session_id=session_id, event_type=event_type, ended_at__isnull=False
        )
        .order_by("-ended_at")
        .first()
    )
    created = False
    if recent_closed and (now - recent_closed.ended_at).total_seconds() <= EVENT_COOLDOWN_SECONDS:
        meta = recent_closed.metadata or {}
        meta["reopened"] = meta.get("reopened", 0) + 1
        if metadata:
            meta.update(metadata)
        recent_closed.metadata = meta
        recent_closed.confidence = confidence
        recent_closed.ended_at = now
        recent_closed.save(update_fields=["metadata", "confidence", "ended_at"])
        event = recent_closed
    else:
        event = SuspiciousEvent.objects.create(
            session_id=session_id,
            event_type=event_type,
            severity=severity_for_weight(weight),
            score=weight,
            confidence=confidence,
            metadata=metadata or {},
            ended_at=now,
            duration_seconds=0,
        )
        created = True

    score_info = _recompute_session_score_sync(session_id)
    return event, score_info, created


def replay_peak_score(session_id, profile=None, step_s=5):
    """A9 — retroactively recompute what the peak score would have been had
    the session run under a different profile, without mutating any stored
    event. Used when a proctor changes an exam's profile after the fact."""
    session = ExamSession.objects.select_related("exam").get(id=session_id)
    weights = weights_for_profile(profile or session.exam.profile)
    events = list(SuspiciousEvent.objects.filter(session_id=session_id))
    if not events:
        return 0

    start = min(e.started_at for e in events)
    end = max((e.ended_at or e.started_at) for e in events) + timedelta(seconds=SCORE_WINDOW_SECONDS)

    peak, t = 0, start
    while t <= end:
        begun = [e for e in events if e.started_at <= t]
        peak = max(peak, compute_score(begun, t, weights))
        t += timedelta(seconds=step_s)
    return peak


# ---------------------------------------------------------------------------
# Async wrappers for the WebSocket consumer
# ---------------------------------------------------------------------------

def _annotate_sync(session_id, event_type, extra):
    """Merge findings into the most recent event of this type.

    Some evidence only becomes available after an event has already opened —
    the lips check, for instance, runs for several seconds *after* speech is
    first detected, and its verdict is the thing a proctor most needs. Without
    this the finding has nowhere to live and is discarded.
    """
    event = (
        SuspiciousEvent.objects.filter(session_id=session_id, event_type=event_type)
        .order_by("-started_at")
        .first()
    )
    if event is None:
        return None
    event.metadata = {**(event.metadata or {}), **extra}
    event.save(update_fields=["metadata"])
    return event


open_or_reopen = database_sync_to_async(_open_or_reopen_sync)
close_event = database_sync_to_async(_close_event_sync)
open_and_close = database_sync_to_async(_open_and_close_sync)
recompute_score = database_sync_to_async(_recompute_session_score_sync)
annotate = database_sync_to_async(_annotate_sync)
