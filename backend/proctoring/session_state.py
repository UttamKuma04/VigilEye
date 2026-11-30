"""In-memory per-connection state for an active exam session.

Nothing here needs to be in the database — it lives only as long as the
WebSocket connection, and is rebuilt on reconnect.
"""

import time
from collections import deque


class SessionState:
    def __init__(self, session_id, student_id):
        self.session_id = session_id
        self.student_id = student_id

        self.connected_at = time.monotonic()
        self.last_frame_at = None
        self.last_audio_at = None
        self.last_heartbeat_at = time.monotonic()
        self.last_frame = None  # raw JPEG bytes, kept for evidence capture
        # Ring buffer for evidence lead-in (A4). Sized for the boosted rate, so a
        # back-to-back event still has a few seconds of history to draw on
        # rather than the 1.7s that five slots hold at 3 fps.
        self.recent_frames = deque(maxlen=20)  # (monotonic_ts, jpeg_bytes)

        self.busy = False  # True while a frame is being processed by the inference pool

        # Face / identity
        self.enrolled_embedding = None
        self.last_identity_check = 0.0
        self.face_missing_since = None
        self.face_missing_event_open = False
        self.identity_fail_streak = 0

        # Gaze
        self.calibrating = False
        self.calibration_started_at = None
        self.calibration_samples = []  # list of (yaw, pitch)
        self.calibration_baseline = None  # {"yaw": .., "pitch": ..} once set
        self.looking_away_since = None
        self.looking_away_open = False
        self.looking_away_direction = None

        # Objects (recent YOLO hits per class, newest last)
        self.last_yolo_check = 0.0
        self.recent_object_hits = {"cell phone": deque(maxlen=3), "book": deque(maxlen=3), "person": deque(maxlen=3)}
        self.recent_face_counts = deque(maxlen=3)
        self.phone_event_open = False
        self.book_event_open = False
        self.face_multi_active = False
        self.yolo_multi_active = False
        self.multiple_persons_open = False

        # Audio
        self.audio_leftover = b""
        self.audio_second_speech = 0
        self.audio_second_total = 0
        self.audio_second_started_at = None
        self.speaking_seconds_streak = 0
        self.silent_seconds_streak = 0
        self.speech_event_open = False

        # Open events kept in memory by event_type -> db id (Phase 9)
        self.open_events = {}

        # Last computed score (Phase 9)
        self.current_score = 0

        self.camera_disabled = False
        self.mic_disabled = False

        # Browser monitoring (Phase 8 dedup)
        self.window_blur_open = False
        self.recent_browser_event = None
        self.browser_merge_seen = set()
        self.browser_merge_task = None
        self.browser_cooldowns = {}  # event_type -> {"count": int, "last_at": float}

        # A3 — pre-exam camera-quality check
        self.quality_checking = False
        self.quality_samples = []
        self.quality_timeout_task = None

        # Boosted-fps sampling window, shared by A1 (lips) and A2 (liveness) —
        # only one can run at a time to keep the single inference thread free.
        self.boost_mode = None  # None | "lips" | "liveness"
        self.boost_started_at = None
        self.boost_samples = []  # list of gaze dicts collected during the window
        self.boost_timeout_task = None
        self.liveness_done_at_start = False
        self.liveness_next_random_at = None  # monotonic time of the mid-exam challenge
        self.liveness_sequence = None  # e.g. ["LEFT", "RIGHT"]

    def touch_frame(self, payload):
        self.last_frame_at = time.monotonic()
        self.last_frame = payload
        self.recent_frames.append((self.last_frame_at, payload))

    def touch_audio(self):
        self.last_audio_at = time.monotonic()

    def touch_heartbeat(self):
        self.last_heartbeat_at = time.monotonic()

    def seconds_since_frame(self):
        if self.last_frame_at is None:
            return time.monotonic() - self.connected_at
        return time.monotonic() - self.last_frame_at

    def seconds_since_audio(self):
        if self.last_audio_at is None:
            return time.monotonic() - self.connected_at
        return time.monotonic() - self.last_audio_at


# session_id -> SessionState, shared across all consumer instances in this process
ACTIVE_SESSIONS: dict[int, SessionState] = {}
