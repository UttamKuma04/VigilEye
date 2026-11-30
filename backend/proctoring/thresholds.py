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

# YuNet detection confidence. Measured on a 640x480 JPEG-q70 frame (what the
# browser actually sends) across degraded conditions:
#
#   normal / dim / very dim / blurry / backlit .... 0.92 - 0.94
#   far + dim + blur ............................. 0.891   <- missed at 0.90
#   pure noise ................................... 0.112
#   flat grey, black ............................. 0.000
#
# 0.90 left almost no headroom and dropped the hardest real frame entirely;
# a dropped frame is invisible to the whole pipeline, so the student simply
# looks absent. 0.70 detects every real case with a wide margin over noise.
FACE_DETECT_SCORE_THRESHOLD = 0.7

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
# Evidence density around an event ------------------------------------------
#
# Normal capture is 1 fps, which is right for all-day inference but leaves a
# flip-book too sparse to tell "reached for a phone" from "scratched an ear".
# When an event opens, the client is asked to capture faster for a few
# seconds. The frame cap has to rise with the rate, or a faster rate just
# fills the same five slots in a third of the time and the window gets
# *shorter* rather than denser.
EVIDENCE_BOOST_FPS = 3
EVIDENCE_POST_EVENT_SECONDS = 6
EVIDENCE_POST_FRAMES = 15

# Lead-in is selected by time rather than count, so the window before an event
# stays about this long whatever rate was in force when those frames arrived.
EVIDENCE_PRE_SECONDS = 5
EVIDENCE_PRE_FRAMES = 5
