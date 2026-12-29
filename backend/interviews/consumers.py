import asyncio
import json
import logging
from urllib.parse import parse_qs

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from django.conf import settings
from websockets.asyncio.client import connect
from websockets.exceptions import WebSocketException

from .models import Interview
from .speech import listen_url

logger = logging.getLogger(__name__)

# Deepgram hangs up after 10 seconds without audio, which happens whenever the
# interviewer is speaking and the browser holds the microphone back.
KEEPALIVE_SECONDS = 4
MAX_CHUNK = 64 * 1024


@database_sync_to_async
def _interview_topics(interview_id, user_id):
    """Topics in play for an active interview the user owns, else None."""
    interview = Interview.objects.filter(
        pk=interview_id, user_id=user_id, status=Interview.Status.ACTIVE
    ).first()
    if interview is None:
        return None
    return sorted(set(interview.items.values_list("topic", flat=True)))


class TranscriptionConsumer(AsyncWebsocketConsumer):
    """Relays microphone audio to Deepgram and transcripts back.

    The relay keeps the Deepgram key on the server. Audio is passed straight
    through and never stored. Submitting an answer is a separate REST call, so
    losing this socket costs the voice input but not the interview.
    """

    upstream = None
    tasks = ()

    async def connect(self):
        user = self.scope["user"]
        if not user.is_authenticated:
            await self.close(code=4401)
            return
        topics = await _interview_topics(self.scope["url_route"]["kwargs"]["pk"], user.pk)
        if topics is None:
            await self.close(code=4403)
            return
        try:
            rate = int(parse_qs(self.scope["query_string"].decode()).get("rate", ["16000"])[0])
        except ValueError:
            rate = 0
        if not 8000 <= rate <= 96000:
            await self.close(code=4400)
            return

        await self.accept()
        if not settings.DEEPGRAM_API_KEY:
            await self._fail()
            return
        try:
            self.upstream = await connect(
                listen_url(topics, rate),
                additional_headers={"Authorization": f"Token {settings.DEEPGRAM_API_KEY}"},
                open_timeout=10,
            )
        except (OSError, TimeoutError, WebSocketException) as exc:
            logger.warning("Deepgram connection failed: %s", type(exc).__name__)
            await self._fail()
            return
        self.tasks = (
            asyncio.create_task(self._relay_transcripts()),
            asyncio.create_task(self._keep_alive()),
        )
        await self._send(type="ready")

    async def receive(self, text_data=None, bytes_data=None):
        if self.upstream is None:
            return
        try:
            if bytes_data and len(bytes_data) <= MAX_CHUNK:
                await self.upstream.send(bytes_data)
            elif text_data == "finalize":
                await self.upstream.send(json.dumps({"type": "Finalize"}))
        except WebSocketException:
            pass  # _relay_transcripts sees the same closure and reports it

    async def disconnect(self, code):
        for task in self.tasks:
            task.cancel()
        if self.upstream is not None:
            await self.upstream.close()

    async def _relay_transcripts(self):
        try:
            async for raw in self.upstream:
                message = json.loads(raw)
                if message.get("type") != "Results":
                    continue
                await self._send(
                    type="transcript",
                    text=message["channel"]["alternatives"][0]["transcript"],
                    final=message["is_final"],
                    finalized=bool(message.get("from_finalize")),
                )
        except WebSocketException as exc:
            logger.warning("Deepgram stream dropped: %s", exc)
        await self._fail()

    async def _keep_alive(self):
        try:
            while True:
                await asyncio.sleep(KEEPALIVE_SECONDS)
                await self.upstream.send(json.dumps({"type": "KeepAlive"}))
        except WebSocketException:
            pass

    async def _send(self, **payload):
        await self.send(text_data=json.dumps(payload))

    async def _fail(self):
        await self._send(type="error", detail="Live transcription is unavailable. You can type instead.")
        await self.close(code=4502)
