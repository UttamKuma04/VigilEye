from django.utils import timezone

from .thresholds import BROWSER_SCORE_CAP, FUSION_WINDOW_SECONDS, SCORE_WINDOW_SECONDS

EVENT_WEIGHTS = {
    "IDENTITY_MISMATCH": 50,
    "LIVENESS_FAILED": 40,
    "MULTIPLE_PERSONS": 40,
    "CAMERA_DISABLED": 40,
    "PHONE_DETECTED": 30,
    "OTHER_VOICE": 30,
    "VIRTUAL_CAMERA_SUSPECTED": 30,
    "MIC_DISABLED": 25,
    "MULTIPLE_MONITORS": 25,
    "SPEECH_DETECTED": 20,
    "FACE_NOT_DETECTED": 20,
    "BOOK_DETECTED": 20,
    "COPY": 20,
    "PASTE": 20,
    "LOOKING_AWAY": 15,
    "TAB_SWITCH": 15,
    "FULLSCREEN_EXIT": 15,
    "SCREENSHOT_KEY": 15,
    "PRINT_ATTEMPT": 15,
    "WINDOW_BLUR": 10,
    "SILENT_MOUTHING": 10,
    "RAPID_ANSWERS": 10,
}

DEFAULT_WEIGHT = 10

# Events whose combined contribution is capped — a determined browser-only
# attacker (no camera signal at all) should never reach HIGH on browser
# activity alone.
BROWSER_EVENTS = {
    "TAB_SWITCH", "WINDOW_BLUR", "COPY", "PASTE", "FULLSCREEN_EXIT",
    "MULTIPLE_MONITORS", "SCREENSHOT_KEY", "PRINT_ATTEMPT",
}

FUSION_RULES = [
    ({"PHONE_DETECTED", "LOOKING_AWAY"}, 15),
    ({"MULTIPLE_PERSONS", "SPEECH_DETECTED"}, 20),
    ({"FACE_NOT_DETECTED", "SPEECH_DETECTED"}, 10),
    ({"TAB_SWITCH", "SPEECH_DETECTED"}, 10),
    ({"OTHER_VOICE", "LOOKING_AWAY"}, 15),
    ({"OTHER_VOICE", "MULTIPLE_PERSONS"}, 15),
    ({"TAB_SWITCH", "RAPID_ANSWERS"}, 10),
]

# A9 — proctoring profiles. STANDARD uses EVENT_WEIGHTS unchanged; other
# profiles override specific weights. OPEN_BOOK exams, for example, should
# not penalise a visible book or looking down at printed notes.
PROFILE_OVERRIDES = {
    "PRACTICE": {},
    "STANDARD": {},
    "STRICT": {},
    "OPEN_BOOK": {"BOOK_DETECTED": 0, "LOOKING_AWAY": 0},
}


def weights_for_profile(profile):
    weights = dict(EVENT_WEIGHTS)
    weights.update(PROFILE_OVERRIDES.get(profile, {}))
    return weights


def weight_for(event_type, weights=None):
    table = weights if weights is not None else EVENT_WEIGHTS
    return table.get(event_type, DEFAULT_WEIGHT)


def severity_for_weight(weight):
    if weight >= 40:
        return "HIGH"
    if weight >= 20:
        return "MEDIUM"
    return "LOW"


def is_active(event, now, window_s):
    if event.ended_at is None:
        return True
    return (now - event.ended_at).total_seconds() <= window_s


def compute_score(events, now=None, weights=None):
    """Weights are looked up fresh from `weights` (falling back to the
    default table) rather than read from each event's stored `score`, so
    the same events can be replayed under a different profile (A9) without
    mutating history."""
    now = now or timezone.now()
    weights = weights if weights is not None else EVENT_WEIGHTS
    recent = [e for e in events if is_active(e, now, SCORE_WINDOW_SECONDS)]

    browser = sum(weight_for(e.event_type, weights) for e in recent if e.event_type in BROWSER_EVENTS)
    other = sum(weight_for(e.event_type, weights) for e in recent if e.event_type not in BROWSER_EVENTS)
    score = other + min(browser, BROWSER_SCORE_CAP)

    near = {e.event_type for e in events if is_active(e, now, FUSION_WINDOW_SECONDS)}
    for types, bonus in FUSION_RULES:
        if types <= near:
            score += bonus

    if any(e.event_type == "IDENTITY_MISMATCH" for e in recent):
        score = max(score, 60)

    return min(score, 100)


def risk_level(score):
    if score >= 60:
        return "HIGH"
    if score >= 30:
        return "MEDIUM"
    return "NORMAL"
