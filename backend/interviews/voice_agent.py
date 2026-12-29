"""The live voice call: a LiveKit agent that listens, spots the end of a turn
and speaks. It decides nothing about the interview.

What the candidate says goes to their browser, which submits it through the
same REST endpoint as a typed answer; the browser then asks for the new
interviewer lines to be spoken, by message id. So follow-ups, scoring and the
transcript have one implementation whether or not a call is in progress.

Costs are kept inside LiveKit's free plan: speech uses our own Deepgram key,
turn detection and interruption run on this machine rather than on LiveKit's
metered models, nothing is recorded, and a silent call hangs up.

Messages are JSON on the `interview` data topic:
  browser -> agent   speak {ids} | stop | finalize
  agent -> browser   ready | transcript {text, final} | turn | speaking {id} | finalized | idle
"""

import asyncio
import json
import logging
import time

import requests
from channels.db import database_sync_to_async
from django.conf import settings
from livekit import rtc
from livekit.agents import (
    Agent,
    AgentServer,
    AgentSession,
    JobContext,
    JobExecutorType,
    StopResponse,
    inference,
)
from livekit.agents.voice.room_io import RoomOptions
from livekit.plugins import deepgram  # must be imported on the main thread

from .models import Interview, InterviewMessage
from .speech import KEYTERMS, PCM_RATE, indian_voice, spoken_text
from .voice import TOPIC

logger = logging.getLogger(__name__)

IDLE_SECONDS = 300
MAX_SPOKEN_AT_ONCE = 5
SETTLE_SECONDS = 0.5
SETTLE_LIMIT_SECONDS = 1.5
MAX_CALLS = 5  # the free plan's own limit on concurrent agents

TURN_HANDLING = {
    # The full "v1" detector is a metered LiveKit service; "v1-mini" is local.
    "turn_detection": inference.TurnDetector(version="v1-mini"),
    # Slower than a chatty assistant on purpose: people stop to think mid-answer.
    "endpointing": {"min_delay": 1.0, "max_delay": 6.0},
    # "vad" is local too. Hush at the sound of a voice rather than waiting for
    # words; if none follow (a cough), the interviewer picks up where it stopped.
    "interruption": {"mode": "vad", "min_duration": 0.6, "resume_false_interruption": True},
}


@database_sync_to_async
def _topics(interview_id):
    interview = Interview.objects.get(pk=interview_id, status=Interview.Status.ACTIVE)
    return sorted(set(interview.items.values_list("topic", flat=True)))


@database_sync_to_async
def _lines(interview_id, message_ids):
    """Text of this interview's interviewer messages, and of nothing else."""
    return list(
        InterviewMessage.objects.filter(
            interview_id=interview_id,
            pk__in=message_ids,
            role=InterviewMessage.Role.INTERVIEWER,
        ).values_list("pk", "text")
    )


async def _frames(stream):
    """An open 16-bit mono stream as 100 ms frames, while it is still arriving."""
    step = PCM_RATE // 10 * 2
    chunks = stream.iter_content(step)
    buffer = b""
    try:
        while chunk := await asyncio.to_thread(next, chunks, b""):
            buffer += chunk
            while len(buffer) >= step:
                yield rtc.AudioFrame(buffer[:step], PCM_RATE, 1, step // 2)
                buffer = buffer[step:]
        if samples := len(buffer) // 2:
            yield rtc.AudioFrame(buffer[: samples * 2], PCM_RATE, 1, samples)
    except requests.RequestException as exc:
        logger.warning("Sarvam voice broke off mid-line: %s", exc)
    finally:
        stream.close()


class Listener(Agent):
    def __init__(self, on_turn):
        super().__init__(instructions="")
        self._on_turn = on_turn

    async def on_user_turn_completed(self, turn_ctx, new_message):
        if (new_message.text_content or "").strip():
            await self._on_turn()
        raise StopResponse  # the reply comes from the interview engine


class Call:
    def __init__(self, ctx, interview_id, session):
        self.ctx = ctx
        self.interview_id = interview_id
        self.session = session
        self.speech = None
        self.mid_phrase = False
        self.last_heard = 0.0
        self.tasks = set()

    def spawn(self, coroutine):
        task = asyncio.create_task(coroutine)
        self.tasks.add(task)
        task.add_done_callback(self._finished)
        return task

    def _finished(self, task):
        self.tasks.discard(task)
        if not task.cancelled() and task.exception():
            logger.error("Voice call task failed", exc_info=task.exception())

    async def send(self, **message):
        if self.ctx.room.isconnected():
            await self.ctx.room.local_participant.publish_data(json.dumps(message), topic=TOPIC)

    def on_data(self, packet):
        if packet.topic != TOPIC:
            return
        try:
            message = json.loads(packet.data)
            kind = message["type"]
        except (ValueError, KeyError, TypeError):
            return
        self.session.reset_away_timer()
        if kind == "speak":
            ids = [i for i in message.get("ids", []) if isinstance(i, int)]
            self.hush()
            self.speech = self.spawn(self.speak(ids[:MAX_SPOKEN_AT_ONCE]))
        elif kind == "stop":
            self.hush()
        elif kind == "finalize":
            self.spawn(self.finalize())

    def on_transcript(self, event):
        self.mid_phrase = bool(event.transcript) and not event.is_final
        self.last_heard = time.monotonic()
        self.spawn(self.send(type="transcript", text=event.transcript, final=event.is_final))

    def settled(self):
        return not self.mid_phrase and time.monotonic() - self.last_heard > SETTLE_SECONDS

    def hush(self):
        if self.speech and not self.speech.done():
            self.speech.cancel()
            self.session.interrupt()

    async def speak(self, message_ids):
        try:
            for pk, text in await _lines(self.interview_id, message_ids):
                await self.send(type="speaking", id=pk)
                stream = await asyncio.to_thread(indian_voice, text, "linear16")
                # Without audio of its own, say() uses the session's Deepgram voice.
                audio = {"audio": _frames(stream)} if stream else {}
                handle = self.session.say(spoken_text(text), add_to_chat_ctx=False, **audio)
                await handle.wait_for_playout()
                if handle.interrupted:
                    break
        except asyncio.CancelledError:
            return  # replaced by newer speech, which reports its own state
        await self.send(type="speaking", id=None)

    async def finalize(self):
        """Settles the last words when the candidate presses Send themselves."""
        already = self.settled() and self.session.user_state != "speaking"
        if already:
            await self.send(type="finalized")
        await self.session.commit_user_turn(
            skip_reply=True, transcript_timeout=1.5, stt_flush_duration=1.0
        )
        if already:
            return
        # The commit is satisfied by the first finished phrase, but the words
        # spoken just before Send are often in the one after it.
        deadline = time.monotonic() + SETTLE_LIMIT_SECONDS
        while not self.settled() and time.monotonic() < deadline:
            await asyncio.sleep(0.05)
        await self.send(type="finalized")

    async def hang_up(self):
        await self.send(type="idle")
        self.ctx.shutdown("idle")


async def entrypoint(ctx: JobContext):
    # Signed into the candidate's token by voice.create_call, so it is trusted.
    interview_id = json.loads(ctx.job.metadata)["interview"]
    topics = await _topics(interview_id)

    session = AgentSession(
        stt=deepgram.STT(
            model="nova-3",
            language=settings.DEEPGRAM_LANGUAGE,
            api_key=settings.DEEPGRAM_API_KEY,
            smart_format=True,
            filler_words=False,
            endpointing_ms=300,
            keyterm=[term for topic in topics for term in KEYTERMS.get(topic, [])],
        ),
        tts=deepgram.TTS(model=settings.DEEPGRAM_VOICE, api_key=settings.DEEPGRAM_API_KEY),
        turn_handling=TURN_HANDLING,
        user_away_timeout=IDLE_SECONDS,
        # Microphone audio is thrown away for this long into the first line, while
        # the browser's echo cancellation settles. The default 3s loses real words.
        aec_warmup_duration=1.0,
    )
    call = Call(ctx, interview_id, session)

    session.on("user_input_transcribed", call.on_transcript)
    session.on(
        "user_state_changed",
        lambda ev: call.spawn(call.hang_up()) if ev.new_state == "away" else None,
    )
    session.on("close", lambda ev: ctx.shutdown("session closed"))
    ctx.room.on("data_received", call.on_data)

    await session.start(
        Listener(lambda: call.send(type="turn")),
        room=ctx.room,
        # The browser already gets transcripts on our own topic, and deleting
        # the room is what stops the participant minutes.
        room_options=RoomOptions(text_input=False, text_output=False, delete_room_on_close=True),
        record=False,
    )
    await call.send(type="ready")


def build_server(host, port):
    server = AgentServer(
        ws_url=settings.LIVEKIT_URL,
        api_key=settings.LIVEKIT_API_KEY,
        api_secret=settings.LIVEKIT_API_SECRET,
        host=host,
        port=port,
        # Calls are mostly waiting on the network; a process each would cost
        # several hundred MB apiece for the turn-detection weights.
        job_executor_type=JobExecutorType.THREAD,
        num_idle_processes=1,
        # By default a worker turns calls away while the CPU is busy, which on a
        # shared machine means at random. Count calls instead.
        load_fnc=lambda server: len(server.active_jobs) / MAX_CALLS,
        load_threshold=0.99,
        drain_timeout=60,
    )
    server.rtc_session(entrypoint, agent_name=settings.INTERVIEW_AGENT_NAME)
    return server
