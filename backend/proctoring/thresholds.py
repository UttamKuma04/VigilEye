"""Every tunable number for the proctoring engine lives here."""

# Processing intervals (seconds)
FRAME_INTERVAL_S = 1
YOLO_INTERVAL_S = 2
IDENTITY_INTERVAL_S = 10
SNAPSHOT_INTERVAL_S = 5

# Face
FACE_MISSING_SECONDS = 5
SFACE_COSINE_THRESHOLD = 0.363
IDENTITY_FAIL_CONSECUTIVE = 2

# Gaze / head pose (relative to calibration baseline)
CALIBRATION_SECONDS = 5
YAW_LIMIT_DEG = 25
PITCH_LIMIT_DEG = 20
GAZE_BLENDSHAPE_LIMIT = 0.55
LOOK_AWAY_MONITOR_SECONDS = 2
LOOK_AWAY_EVENT_SECONDS = 5

# Audio
VAD_AGGRESSIVENESS = 2
SPEECH_RATIO_PER_SECOND = 0.5
SPEECH_EVENT_SECONDS = 5

# Objects
YOLO_CONFIDENCE = 0.50
OBJECT_HITS_REQUIRED = 2

# Browser
BROWSER_DEDUP_SECONDS = 2

# Events and scoring
EVENT_COOLDOWN_SECONDS = 30
SCORE_WINDOW_SECONDS = 60
FUSION_WINDOW_SECONDS = 15
BROWSER_SCORE_CAP = 50

# Connection
HEARTBEAT_INTERVAL_S = 5
MEDIA_GAP_SECONDS = 10

# A1 — audio-visual speaker attribution
LIPS_BOOST_FPS = 4
LIPS_BOOST_SECONDS = 5
LIPS_JAW_OPEN_STD_THRESHOLD = 0.04

# A2 — active liveness challenge
LIVENESS_BOOST_FPS = 4
LIVENESS_BOOST_SECONDS = 6
LIVENESS_YAW_TURN_DEG = 20
LIVENESS_RANDOM_CHECK_MIN_S = 120   # earliest a random mid-exam challenge may fire
LIVENESS_RANDOM_CHECK_MAX_S = 600   # latest a random mid-exam challenge may fire

# A3 — pre-exam camera-quality check
QUALITY_CHECK_FRAMES = 3
# The check can only sample frames that contain a face, so a covered lens,
# an unlit room or a camera that never streams would otherwise leave the
# student on a spinner for ever. Always answer within this window.
QUALITY_CHECK_TIMEOUT_S = 15
CAMERA_TOO_LOW_PITCH_DEG = 25

# A4 — evidence strips (short flip-book around each new event, not one frame)
EVIDENCE_STRIP_FRAMES = 5
EVIDENCE_POST_EVENT_SECONDS = 6
