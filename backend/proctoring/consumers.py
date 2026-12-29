import asyncio
import json
import logging
import random
import statistics
import time

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer

from accounts.models import FaceProfile
from exams.models import ExamSession

from evidence.services import save_evidence, save_live_snapshot

from . import engine, events, thresholds
from .services import quality as quality_service
from .services.audio import AudioService
from .session_state import ACTIVE_SESSIONS, SessionState

logger = logging.getLogger(__name__)

# Once-only guard: the frame path runs at 1 fps, so an unconditional log
# would drown the output for a fault that is reported perfectly well once.
_frame_failure_logged = False

PROCTOR_GROUP = "proctors"

FRAME_BYTE = 0x01
AUDIO_BYTE = 0x02

BROWSER_MERGE_TYPES = {"TAB_SWITCH", "WINDOW_BLUR", "FULLSCREEN_EXIT"}
BROWSER_PRIORITY = {"FULLSCREEN_EXIT": 3, "TAB_SWITCH": 2, "WINDOW_BLUR": 1}
COOLDOWN_TYPES = {"COPY", "PASTE"}


@database_sync_to_async
def _get_active_session(session_id, user_id):
    try:
        return ExamSession.objects.select_related("exam", "student").get(
            id=session_id, student_id=user_id, status=ExamSession.Status.ACTIVE
        )
    except ExamSession.DoesNotExist:
        return None


@database_sync_to_async
def _set_connection_status(session_id, status):
    ExamSession.objects.filter(id=session_id).update(connection_status=status)


@database_sync_to_async
def _get_enrolled_embedding(user_id):
    profile = FaceProfile.objects.filter(user_id=user_id).first()
    return profile.embedding if profile else None


@database_sync_to_async
def _save_calibration(session_id, calibration):
    ExamSession.objects.filter(id=session_id).update(calibration=calibration)


@database_sync_to_async
def _save_environment_check(session_id, report):
    ExamSession.objects.filter(id=session_id).update(environment_check=report)


@database_sync_to_async
def _save_liveness_result(session_id, passed):
    session = ExamSession.objects.get(id=session_id)
    # Once failed, stays failed for the session — a later successful
    # challenge shouldn't erase an earlier replay/impersonation signal.
    if session.liveness_passed is False:
        return
    session.liveness_passed = passed
    session.save(update_fields=["liveness_passed"])


class ExamConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        user = self.scope["user"]
        if not user or not user.is_authenticated:
            await self.close(code=4401)
            return

        self.session_id = int(self.scope["url_route"]["kwargs"]["session_id"])
        session = await _get_active_session(self.session_id, user.id)
        if session is None:
            await self.close(code=4403)
            return

        await self.accept()

        self.state = ACTIVE_SESSIONS.setdefault(
            self.session_id, SessionState(self.session_id, user.id)
        )
        self.state.enrolled_embedding = await _get_enrolled_embedding(user.id)
        if self.state.liveness_next_random_at is None:
            self.state.liveness_next_random_at = time.monotonic() + random.uniform(
                thresholds.LIVENESS_RANDOM_CHECK_MIN_S, thresholds.LIVENESS_RANDOM_CHECK_MAX_S
            )
        self.audio_service = AudioService(thresholds.VAD_AGGRESSIVENESS)
        await _set_connection_status(self.session_id, ExamSession.ConnectionStatus.CONNECTED)
        await self._broadcast_connection("CONNECTED")

        self._monitor_task = asyncio.create_task(self._monitor_loop())

    async def disconnect(self, code):
        task = getattr(self, "_monitor_task", None)
        if task:
            task.cancel()

        merge_task = getattr(self.state, "browser_merge_task", None) if hasattr(self, "state") else None
        if merge_task:
            merge_task.cancel()

        boost_task = getattr(self.state, "boost_timeout_task", None) if hasattr(self, "state") else None
        if boost_task:
            boost_task.cancel()

        quality_task = getattr(self.state, "quality_timeout_task", None) if hasattr(self, "state") else None
        if quality_task:
            quality_task.cancel()

        if hasattr(self, "session_id"):
            ACTIVE_SESSIONS.pop(self.session_id, None)
            await _set_connection_status(
                self.session_id, ExamSession.ConnectionStatus.DISCONNECTED
            )
            await self._broadcast_connection("DISCONNECTED")

    async def receive(self, text_data=None, bytes_data=None):
        if bytes_data:
            kind, payload = bytes_data[0], bytes_data[1:]
            if kind == FRAME_BYTE:
                self.state.touch_frame(payload)
                await self._process_frame(payload)
            elif kind == AUDIO_BYTE:
                self.state.touch_audio()
                await self._process_audio(payload)
            return

        if text_data:
            try:
                message = json.loads(text_data)
            except json.JSONDecodeError:
                return
            await self._handle_json(message)

    async def _handle_json(self, message):
        msg_type = message.get("type")
        if msg_type == "heartbeat":
            self.state.touch_heartbeat()
        elif msg_type == "browser_event":
            await self._handle_browser_event(message.get("event"))
        elif msg_type == "calibration_start":
            state = self.state
            state.calibrating = True
            state.calibration_started_at = time.monotonic()
            state.calibration_samples = []
        elif msg_type == "quality_check_start":
            state = self.state
            state.quality_checking = True
            state.quality_samples = []
            # Quality is only measurable on frames that contain a face, so a
            # dark room, a covered lens or a camera that never streams would
            # leave the student watching a spinner with no way forward.
            # Calibration already guards itself with a timeout; this does the
            # same, so the check always answers.
            if state.quality_timeout_task:
                state.quality_timeout_task.cancel()
            state.quality_timeout_task = asyncio.create_task(
                self._quality_check_timeout(thresholds.QUALITY_CHECK_TIMEOUT_S)
            )

    # ---- event lifecycle helpers -----------------------------------------

    async def _emit_open(self, event_type, confidence=1.0, metadata=None):
        event, score_info, created = await events.open_or_reopen(
            self.session_id, event_type, confidence, metadata
        )
        await self._broadcast_new_event(event)
        await self._broadcast_score_update(score_info)
        if created:
            await self._capture_evidence_strip(event.id, event_type)

    async def _emit_close(self, event_type):
        event, score_info = await events.close_event(self.session_id, event_type)
        if event is not None:
            await self._broadcast_score_update(score_info)

    async def _emit_momentary(self, event_type, confidence=1.0, metadata=None):
        event, score_info, created = await events.open_and_close(
            self.session_id, event_type, confidence, metadata
        )
        await self._broadcast_new_event(event)
        await self._broadcast_score_update(score_info)
        if created:
            await self._capture_evidence_strip(event.id, event_type)

    async def _capture_evidence_strip(self, event_id, event_type):
        """A4 — a short flip-book of frames around the moment an event opened,
        rather than one single frame.

        Lead-in comes from the ring buffer (negative order), thinned to span
        EVIDENCE_PRE_SECONDS; the rest is recorded live as it arrives
        (positive order) while the client captures at EVIDENCE_BOOST_FPS.
        Roughly 5s of context before and 5s of detail after.

        The buffer is filled by touch_frame on receipt, before inference, so
        a busy worker dropping frames from analysis never thins the evidence.
        """
        state = self.state

        # Lead-in chosen by time, not by count: the buffer may hold frames from
        # 1 fps or from a boosted 3 fps, and the proctor wants the same few
        # seconds of context either way.
        cutoff = time.monotonic() - thresholds.EVIDENCE_PRE_SECONDS
        window = [(ts, f) for ts, f in state.recent_frames if ts and ts >= cutoff]
        if len(window) > thresholds.EVIDENCE_PRE_FRAMES:
            # Thin evenly rather than taking the most recent few, which would
            # collapse the lead-in to the instant before the event.
            step = len(window) / thresholds.EVIDENCE_PRE_FRAMES
            window = [window[int(i * step)] for i in range(thresholds.EVIDENCE_PRE_FRAMES)]

        n = len(window)
        for i, (_, frame) in enumerate(window):
            await save_evidence(event_id, event_type, frame, order=i - n)

        # Ask for denser capture over the window we are about to record. Note
        # this deliberately does not touch state.boost_mode: that flag drives
        # gaze sampling for the liveness and lip checks, and borrowing it here
        # would feed their sample buffers with frames they never asked for.
        if state.boost_mode is None:
            await self.send(text_data=json.dumps({
                "type": "boost_fps",
                "fps": thresholds.EVIDENCE_BOOST_FPS,
                "seconds": thresholds.EVIDENCE_POST_EVENT_SECONDS,
            }))

        asyncio.create_task(self._capture_post_event_frames(event_id, event_type))

    async def _capture_post_event_frames(self, event_id, event_type):
        state = self.state
        collected = []
        last_seen = state.last_frame_at
        deadline = time.monotonic() + thresholds.EVIDENCE_POST_EVENT_SECONDS
        # Poll faster than the boosted frame interval (~330ms) so a frame is
        # never missed between ticks.
        while len(collected) < thresholds.EVIDENCE_POST_FRAMES and time.monotonic() < deadline:
            await asyncio.sleep(0.12)
            if state.last_frame_at and state.last_frame_at != last_seen:
                last_seen = state.last_frame_at
                collected.append(state.last_frame)
        for i, frame in enumerate(collected, start=1):
            await save_evidence(event_id, event_type, frame, order=i)

    async def _broadcast_new_event(self, event):
        await self._broadcast_proctor_event("new_event", {
            "event_id": event.id,
            "event_type": event.event_type,
            "severity": event.severity,
            "score": event.score,
        })

    async def _broadcast_score_update(self, score_info):
        await self.channel_layer.group_send(
            PROCTOR_GROUP,
            {
                "type": "proctor.message",
                "payload": {
                    "kind": "score_update",
                    "session_id": self.session_id,
                    "score": score_info["score"],
                    "peak_score": score_info["peak_score"],
                    "level": score_info["level"],
                },
            },
        )

    # ---- browser events ----------------------------------------------------

    async def _handle_browser_event(self, event_type):
        if not event_type:
            return
        state = self.state
        now = time.monotonic()

        if event_type == "WINDOW_FOCUS":
            if state.window_blur_open:
                state.window_blur_open = False
                await self._emit_close("WINDOW_BLUR")
            return

        if event_type in COOLDOWN_TYPES:
            bucket = state.browser_cooldowns.setdefault(event_type, {"count": 0, "last_at": 0.0})
            if now - bucket["last_at"] > thresholds.EVENT_COOLDOWN_SECONDS:
                bucket["count"] = 1
            else:
                bucket["count"] += 1
            bucket["last_at"] = now
            await self._emit_momentary(event_type, metadata={"count": bucket["count"]})
            return

        if event_type in BROWSER_MERGE_TYPES:
            if event_type == "WINDOW_BLUR":
                state.window_blur_open = True

            if state.browser_merge_task is not None and not state.browser_merge_task.done():
                # Still inside an open merge window — upgrade the type if this one
                # outranks it, and let the pending flush report the final result.
                state.browser_merge_seen.add(event_type)
                if BROWSER_PRIORITY.get(event_type, 0) > BROWSER_PRIORITY.get(
                    state.recent_browser_event, 0
                ):
                    state.recent_browser_event = event_type
                return

            # First event of a new merge window — wait briefly for siblings
            # (one real "switch away" action often fires blur + visibilitychange +
            # fullscreenchange together) before reporting the highest-priority one.
            state.recent_browser_event = event_type
            state.browser_merge_seen = {event_type}
            state.browser_merge_task = asyncio.create_task(self._flush_browser_merge())
            return

        # CAMERA_DISABLED / MIC_DISABLED reported directly by the client
        # ('ended' track listener) — momentary; the authoritative, duration-
        # tracked version comes from the server-side media-gap check below.
        await self._emit_momentary(event_type)

    async def _flush_browser_merge(self):
        await asyncio.sleep(thresholds.BROWSER_DEDUP_SECONDS)
        state = self.state
        event_type = state.recent_browser_event
        # One "switch away" fires blur + visibilitychange + fullscreenchange
        # together and only the highest-priority name survives the merge.
        # Recording the rest is the difference between "switched tab" and
        # "switched tab, left the window, and dropped out of fullscreen".
        signals = sorted(state.browser_merge_seen or {event_type})
        state.recent_browser_event = None
        state.browser_merge_seen = set()
        state.browser_merge_task = None

        # The browser cannot tell us what is in another tab — no API exposes
        # that, by design — so what happened during the absence is recorded as
        # duration rather than content.
        metadata = {"signals": signals} if len(signals) > 1 else {}

        if event_type == "WINDOW_BLUR":
            await self._emit_open(event_type, metadata=metadata)  # until WINDOW_FOCUS
        else:
            await self._emit_momentary(event_type, metadata=metadata)

    # ---- vision (face / identity / multi-person) ---------------------------

    async def _process_frame(self, payload):
        state = self.state
        if state.busy:
            return
        state.busy = True
        try:
            now = time.monotonic()
            run_identity = (
                state.enrolled_embedding is not None
                and now - state.last_identity_check >= thresholds.IDENTITY_INTERVAL_S
            )
            embedding_arg = state.enrolled_embedding if run_identity else None
            run_gaze = (
                state.calibrating
                or state.calibration_baseline is not None
                or state.boost_mode is not None
            )
            run_quality = state.quality_checking
            run_yolo = now - state.last_yolo_check >= thresholds.YOLO_INTERVAL_S

            loop = asyncio.get_running_loop()
            try:
                result = await loop.run_in_executor(
                    engine.INFERENCE_POOL, engine.analyze_frame,
                    payload, embedding_arg, run_gaze, run_quality,
                )
            except Exception:
                # One bad frame must never take down the session, but a frame
                # path that fails every time means the student is effectively
                # unmonitored, so say so once instead of never.
                global _frame_failure_logged
                if not _frame_failure_logged:
                    _frame_failure_logged = True
                    logger.exception(
                        "Frame analysis failed; this session is not being "
                        "analysed. Reported once per process."
                    )
                return

            if run_identity:
                state.last_identity_check = now

            await self._handle_vision_result(result)

            if run_yolo:
                state.last_yolo_check = now
                try:
                    obj_result = await loop.run_in_executor(
                        engine.INFERENCE_POOL, engine.analyze_objects, payload
                    )
                except Exception:
                    obj_result = None
                if obj_result:
                    await self._handle_object_result(obj_result)
        finally:
            state.busy = False

    async def _handle_vision_result(self, result):
        state = self.state
        now = time.monotonic()
        face_count = result.get("face_count", 0)

        if face_count == 0:
            if state.face_missing_since is None:
                state.face_missing_since = now
            missing_for = now - state.face_missing_since
            if missing_for >= thresholds.FACE_MISSING_SECONDS:
                if not state.face_missing_event_open:
                    state.face_missing_event_open = True
                    await self._emit_open("FACE_NOT_DETECTED")
            else:
                # Tagged so the client can clear it the instant the face is
                # back, rather than waiting for the display timeout.
                await self.send(text_data=json.dumps({
                    "type": "warning",
                    "kind": "FACE_NOT_DETECTED",
                    "message": "We can't see your face. Move back in front of the camera.",
                }))
            await self.send(text_data=json.dumps({"type": "face_status", "face": "NOT_DETECTED"}))
        else:
            if state.face_missing_event_open:
                state.face_missing_event_open = False
                await self._emit_close("FACE_NOT_DETECTED")
            state.face_missing_since = None
            payload = {"type": "face_status", "face": "DETECTED"}
            look = self._gaze_offset(result.get("gaze"))
            if look is not None:
                payload["look"] = look
            await self.send(text_data=json.dumps(payload))

        state.recent_face_counts.append(face_count)
        state.face_multi_active = (
            len(state.recent_face_counts) == state.recent_face_counts.maxlen
            and all(c >= 2 for c in state.recent_face_counts)
        )
        await self._sync_multiple_persons()

        similarity = result.get("similarity")
        if similarity is not None:
            if similarity < thresholds.SFACE_COSINE_THRESHOLD:
                state.identity_fail_streak += 1
                if state.identity_fail_streak >= thresholds.IDENTITY_FAIL_CONSECUTIVE:
                    await self._emit_open("IDENTITY_MISMATCH", confidence=similarity)
            else:
                state.identity_fail_streak = 0

        await self._handle_gaze(result.get("gaze"))
        await self._handle_quality(result.get("quality"))

    def _gaze_offset(self, gaze):
        """Where the student is looking, relative to their own calibrated
        centre, as x/y in [-1, 1].

        1.0 is deliberately the point at which _handle_gaze would call this
        'looking away', so the on-screen watcher's eyes reach the edge at
        exactly the moment the system starts counting it against them. The
        student can therefore see what the detector sees, rather than being
        told about it afterwards on a report.

        Returns None before calibration establishes a baseline — with nothing
        to measure against, a centred gaze would be a guess presented as fact.
        """
        baseline = self.state.calibration_baseline
        if not gaze or not baseline:
            return None

        def unit(value, limit):
            return max(-1.0, min(1.0, value / limit))

        return {
            # Sign matches _handle_gaze: +yaw is RIGHT, +pitch is DOWN.
            "x": round(unit(gaze["yaw"] - baseline["yaw"], thresholds.YAW_LIMIT_DEG), 3),
            "y": round(unit(gaze["pitch"] - baseline["pitch"], thresholds.PITCH_LIMIT_DEG), 3),
        }

    async def _handle_quality(self, quality):
        state = self.state
        if not state.quality_checking:
            return
        if quality is not None:
            state.quality_samples.append(quality)
        if len(state.quality_samples) >= thresholds.QUALITY_CHECK_FRAMES:
            await self._finish_quality_check()

    async def _quality_check_timeout(self, seconds):
        """Backstop for the pre-exam camera check. Runs on its own task rather
        than off the frame path, because the worst case — no frames arriving at
        all — means the frame path never executes."""
        try:
            await asyncio.sleep(seconds)
        except asyncio.CancelledError:
            return
        if self.state.quality_checking:
            await self._finish_quality_check()

    async def _finish_quality_check(self):
        state = self.state
        if not state.quality_checking:
            return
        state.quality_checking = False

        # Detach first, and never cancel the task we are currently running on:
        # when the timeout itself calls this, cancelling self would raise
        # CancelledError at the next await and the report would never be sent.
        task = state.quality_timeout_task
        state.quality_timeout_task = None
        if task is not None and task is not asyncio.current_task():
            task.cancel()

        if state.quality_samples:
            report = quality_service.evaluate(state.quality_samples)
        else:
            # Nothing was measurable. Reporting a pass here would be a lie, and
            # reporting nothing strands the student, so name the likely cause
            # and let them act on it.
            report = {
                "measurements": {},
                "issues": [{
                    "check": "face_not_visible",
                    "message": (
                        "We couldn't see your face during the check. Make sure the "
                        "lens isn't covered, add some light in front of you, and "
                        "check the right camera is selected."
                    ),
                }],
                "passed": False,
            }

        state.quality_samples = []
        await _save_environment_check(self.session_id, report)
        await self.send(text_data=json.dumps({"type": "quality_check_result", **report}))

    async def _handle_object_result(self, obj_result):
        state = self.state
        counts = obj_result["counts"]

        await self._sync_persistent_object("cell phone", counts["cell phone"] > 0, "phone_event_open", "PHONE_DETECTED")
        await self._sync_persistent_object("book", counts["book"] > 0, "book_event_open", "BOOK_DETECTED")

        state.recent_object_hits["person"].append(counts["person"] >= 2)
        state.yolo_multi_active = (
            sum(state.recent_object_hits["person"]) >= thresholds.OBJECT_HITS_REQUIRED
        )
        await self._sync_multiple_persons()

    async def _sync_persistent_object(self, class_name, hit, open_flag_name, event_name):
        state = self.state
        state.recent_object_hits[class_name].append(hit)
        hits = sum(state.recent_object_hits[class_name])
        currently_open = getattr(state, open_flag_name)

        if hits >= thresholds.OBJECT_HITS_REQUIRED and not currently_open:
            setattr(state, open_flag_name, True)
            await self._emit_open(event_name)
        elif hits < thresholds.OBJECT_HITS_REQUIRED and currently_open:
            setattr(state, open_flag_name, False)
            await self._emit_close(event_name)

    async def _sync_multiple_persons(self):
        state = self.state
        active = state.face_multi_active or state.yolo_multi_active
        if active and not state.multiple_persons_open:
            state.multiple_persons_open = True
            await self._emit_open("MULTIPLE_PERSONS")
        elif not active and state.multiple_persons_open:
            state.multiple_persons_open = False
            await self._emit_close("MULTIPLE_PERSONS")

    # ---- gaze ---------------------------------------------------------------

    async def _handle_gaze(self, gaze):
        state = self.state

        if state.calibrating:
            if gaze is not None:
                state.calibration_samples.append((gaze["yaw"], gaze["pitch"]))

            elapsed = time.monotonic() - state.calibration_started_at
            if len(state.calibration_samples) >= thresholds.CALIBRATION_SECONDS:
                yaws = sorted(s[0] for s in state.calibration_samples)
                pitches = sorted(s[1] for s in state.calibration_samples)
                mid = len(yaws) // 2
                baseline = {"yaw": yaws[mid], "pitch": pitches[mid]}
                state.calibration_baseline = baseline
                state.calibrating = False
                await _save_calibration(self.session_id, baseline)
                await self.send(text_data=json.dumps({"type": "calibration_complete"}))

                if abs(baseline["pitch"]) > thresholds.CAMERA_TOO_LOW_PITCH_DEG:
                    await self.send(text_data=json.dumps({
                        "type": "warning",
                        "message": "Raise your laptop or tilt the camera until it's level with your eyes.",
                    }))

                if not state.liveness_done_at_start:
                    state.liveness_done_at_start = True
                    await self._start_liveness_challenge()
            elif elapsed > thresholds.CALIBRATION_SECONDS * 3:
                state.calibrating = False
                state.calibration_started_at = None
                await self.send(text_data=json.dumps(
                    {"type": "calibration_failed", "message": "Look straight at the camera with some light on your face, then try again."}
                ))
            return

        if state.boost_mode is not None:
            if gaze is not None:
                state.boost_samples.append(gaze)
            return

        baseline = state.calibration_baseline
        if baseline is None or gaze is None:
            return

        direction = "CENTER"
        if abs(gaze["yaw"] - baseline["yaw"]) > thresholds.YAW_LIMIT_DEG:
            direction = "RIGHT" if gaze["yaw"] > baseline["yaw"] else "LEFT"
        elif abs(gaze["pitch"] - baseline["pitch"]) > thresholds.PITCH_LIMIT_DEG:
            direction = "DOWN" if gaze["pitch"] > baseline["pitch"] else "UP"
        elif gaze["eyes_side"] > thresholds.GAZE_BLENDSHAPE_LIMIT:
            direction = "EYES_SIDE"

        now = time.monotonic()
        if direction != "CENTER":
            if state.looking_away_since is None:
                state.looking_away_since = now
                state.looking_away_direction = direction
            away_for = now - state.looking_away_since
            if away_for >= thresholds.LOOK_AWAY_EVENT_SECONDS and not state.looking_away_open:
                state.looking_away_open = True
                await self._emit_open("LOOKING_AWAY", metadata={"direction": direction})
        else:
            if state.looking_away_open:
                state.looking_away_open = False
                await self._emit_close("LOOKING_AWAY")
            state.looking_away_since = None
            state.looking_away_direction = None

    # ---- A2: active liveness challenge --------------------------------------

    async def _start_liveness_challenge(self):
        state = self.state
        if state.boost_mode is not None or state.calibration_baseline is None:
            return

        sequence = random.sample(["LEFT", "RIGHT"], 2)
        state.boost_mode = "liveness"
        state.boost_started_at = time.monotonic()
        state.boost_samples = []
        state.liveness_sequence = sequence

        await self.send(text_data=json.dumps({"type": "liveness_challenge", "sequence": sequence}))
        await self.send(text_data=json.dumps({
            "type": "boost_fps", "fps": thresholds.LIVENESS_BOOST_FPS,
            "seconds": thresholds.LIVENESS_BOOST_SECONDS,
        }))
        state.boost_timeout_task = asyncio.create_task(self._wait_and_finish_boost(
            thresholds.LIVENESS_BOOST_SECONDS, self._finish_liveness_challenge
        ))

    async def _finish_liveness_challenge(self):
        state = self.state
        baseline = state.calibration_baseline
        sequence = state.liveness_sequence or []
        samples = state.boost_samples

        passed = False
        if baseline is not None and samples:
            step = 0
            for s in samples:
                if step >= len(sequence):
                    break
                yaw_dev = s["yaw"] - baseline["yaw"]
                target = sequence[step]
                if target == "LEFT" and yaw_dev < -thresholds.LIVENESS_YAW_TURN_DEG:
                    step += 1
                elif target == "RIGHT" and yaw_dev > thresholds.LIVENESS_YAW_TURN_DEG:
                    step += 1
            passed = step >= len(sequence)

        state.boost_mode = None
        state.boost_samples = []
        state.liveness_sequence = None

        await self.send(text_data=json.dumps({"type": "liveness_result", "passed": passed}))
        await _save_liveness_result(self.session_id, passed)
        if not passed:
            await self._emit_momentary("LIVENESS_FAILED")

    # ---- A1: audio-visual speaker attribution --------------------------------

    async def _start_lips_check(self):
        state = self.state
        if state.boost_mode is not None:
            return

        state.boost_mode = "lips"
        state.boost_started_at = time.monotonic()
        state.boost_samples = []

        await self.send(text_data=json.dumps({
            "type": "boost_fps", "fps": thresholds.LIPS_BOOST_FPS,
            "seconds": thresholds.LIPS_BOOST_SECONDS,
        }))
        state.boost_timeout_task = asyncio.create_task(self._wait_and_finish_boost(
            thresholds.LIPS_BOOST_SECONDS, self._finish_lips_check
        ))

    async def _wait_and_finish_boost(self, seconds, finish_callback):
        await asyncio.sleep(seconds)
        await finish_callback()

    async def _finish_lips_check(self):
        state = self.state
        jaw_values = [s["jaw_open"] for s in state.boost_samples if "jaw_open" in s]

        state.boost_mode = None
        state.boost_samples = []

        if len(jaw_values) < 2:
            # Face was lost during the window, so there is no verdict to give.
            # Say so on the speech event rather than leaving a proctor to
            # assume the check ran and found nothing.
            await events.annotate(self.session_id, "SPEECH_DETECTED", {
                "lips_check": "inconclusive",
                "reason": "face not visible during the check",
            })
            return

        variance = statistics.pstdev(jaw_values)
        lips_moving = variance > thresholds.LIPS_JAW_OPEN_STD_THRESHOLD

        # Audio itself is never stored, so this verdict *is* the audio
        # evidence: it is the only thing that distinguishes "the student read
        # a question aloud" from "somebody else in the room was talking".
        # It was previously computed and thrown away.
        finding = {
            "lips_check": "moving" if lips_moving else "still",
            "jaw_variation": round(variance, 4),
            "threshold": thresholds.LIPS_JAW_OPEN_STD_THRESHOLD,
            "samples": len(jaw_values),
        }
        await events.annotate(self.session_id, "SPEECH_DETECTED", finding)

        if not lips_moving:
            await self._emit_momentary("OTHER_VOICE", metadata=finding)

    # ---- audio ----------------------------------------------------------------

    async def _process_audio(self, payload):
        state = self.state
        try:
            speech, n, leftover = self.audio_service.speech_frames(payload, state.audio_leftover)
        except Exception:
            return  # malformed audio chunk must never take down the session
        state.audio_leftover = leftover
        state.audio_second_speech += speech
        state.audio_second_total += n

        now = time.monotonic()
        if state.audio_second_started_at is None:
            state.audio_second_started_at = now
            return

        if now - state.audio_second_started_at < 1.0:
            return

        total = state.audio_second_total
        ratio = (state.audio_second_speech / total) if total else 0.0
        speaking = ratio > thresholds.SPEECH_RATIO_PER_SECOND

        state.audio_second_speech = 0
        state.audio_second_total = 0
        state.audio_second_started_at = now

        if speaking:
            state.speaking_seconds_streak += 1
            state.silent_seconds_streak = 0
            if (
                state.speaking_seconds_streak >= thresholds.SPEECH_EVENT_SECONDS
                and not state.speech_event_open
            ):
                state.speech_event_open = True
                await self._emit_open("SPEECH_DETECTED", metadata={
                    "voiced_ratio": round(ratio, 3),
                    "sustained_seconds": state.speaking_seconds_streak,
                })
                await self._start_lips_check()
        else:
            state.silent_seconds_streak += 1
            state.speaking_seconds_streak = 0
            if state.silent_seconds_streak >= 2 and state.speech_event_open:
                state.speech_event_open = False
                await self._emit_close("SPEECH_DETECTED")

    # ---- heartbeat / connection / media gap ------------------------------------

    async def _monitor_loop(self):
        try:
            while True:
                await asyncio.sleep(thresholds.HEARTBEAT_INTERVAL_S)
                await self._check_media_gap()
                score_info = await events.recompute_score(self.session_id)
                await self._broadcast_score_update(score_info)
                if self.state.last_frame:
                    await save_live_snapshot(self.session_id, self.state.last_frame)

                state = self.state
                if (
                    state.liveness_next_random_at is not None
                    and time.monotonic() >= state.liveness_next_random_at
                    and state.boost_mode is None
                    and state.calibration_baseline is not None
                ):
                    state.liveness_next_random_at = None
                    await self._start_liveness_challenge()
        except asyncio.CancelledError:
            pass

    async def _check_media_gap(self):
        state = self.state
        camera_gap = state.seconds_since_frame() > thresholds.MEDIA_GAP_SECONDS
        mic_gap = state.seconds_since_audio() > thresholds.MEDIA_GAP_SECONDS

        if camera_gap != state.camera_disabled:
            state.camera_disabled = camera_gap
            await self._broadcast_proctor_event(
                "device_status", {"device": "camera", "disabled": camera_gap}
            )
            if camera_gap:
                await self._emit_open("CAMERA_DISABLED")
                await self.send(text_data=json.dumps(
                    {"type": "warning", "message": "We're not getting a picture. Check your camera."}
                ))
            else:
                await self._emit_close("CAMERA_DISABLED")

        if mic_gap != state.mic_disabled:
            state.mic_disabled = mic_gap
            await self._broadcast_proctor_event(
                "device_status", {"device": "microphone", "disabled": mic_gap}
            )
            if mic_gap:
                await self._emit_open("MIC_DISABLED")
                await self.send(text_data=json.dumps(
                    {"type": "warning", "message": "We're not getting any sound. Check your microphone."}
                ))
            else:
                await self._emit_close("MIC_DISABLED")

        # Device health only. Face presence goes out as "face_status" — a
        # client must never have to guess which fields a message carries.
        await self.send(text_data=json.dumps({
            "type": "status",
            "camera": "DISABLED" if state.camera_disabled else "OK",
            "microphone": "DISABLED" if state.mic_disabled else "OK",
        }))

    async def _broadcast_connection(self, status):
        await self._broadcast_proctor_event("connection", {"status": status})

    async def _broadcast_proctor_event(self, kind, data):
        await self.channel_layer.group_send(
            PROCTOR_GROUP,
            {
                "type": "proctor.message",
                "payload": {"kind": kind, "session_id": self.session_id, **data},
            },
        )


class ProctorConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        user = self.scope["user"]
        if not user or not user.is_authenticated or user.role != "PROCTOR":
            await self.close(code=4403)
            return

        await self.accept()
        await self.channel_layer.group_add(PROCTOR_GROUP, self.channel_name)

    async def disconnect(self, code):
        await self.channel_layer.group_discard(PROCTOR_GROUP, self.channel_name)

    async def receive(self, text_data=None, bytes_data=None):
        pass  # the proctor dashboard only listens; no inbound control messages yet

    async def proctor_message(self, event):
        await self.send(text_data=json.dumps(event["payload"]))
