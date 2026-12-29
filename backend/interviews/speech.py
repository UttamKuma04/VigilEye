"""Speaking the interviewer's lines, and the live-transcription URL."""

import logging
import re
import time
from urllib.parse import urlencode

import requests
from django.conf import settings

logger = logging.getLogger(__name__)

SARVAM_URL = "https://api.sarvam.ai/text-to-speech/stream"
SARVAM_MODEL = "bulbul:v4-flash"
PCM_RATE = 24000
SPEAK_URL = "https://api.deepgram.com/v1/speak"
LISTEN_URL = "wss://api.deepgram.com/v1/listen"
# How long to go straight to Deepgram after Sarvam refuses: a used-up balance
# lasts until someone tops it up, a rate limit or an outage usually does not.
SARVAM_REST_SECONDS = {401: 900, 402: 900, 403: 900}
SARVAM_REST_DEFAULT = 60
# Silence that closes a phrase. Short values chop sentences at every breath.
PHRASE_SILENCE_MS = 1000
MAX_SPOKEN_CHARS = 1900  # Deepgram rejects requests over 2000

# Nova-3 mishears backend jargon without a nudge ("jango", "gill").
KEYTERMS = {
    "python": ["GIL", "asyncio", "decorator", "generator", "kwargs", "__init__", "MRO", "pytest"],
    "django": ["Django", "ORM", "select_related", "prefetch_related", "queryset", "middleware"],
    "drf": ["Django REST Framework", "DRF", "serializer", "viewset", "ModelSerializer", "JWT"],
    "sql": ["SQL", "GROUP BY", "HAVING", "LEFT JOIN", "window function", "CTE", "PostgreSQL"],
    "general": ["Redis", "Celery", "Kafka", "RabbitMQ", "Nginx", "Gunicorn", "idempotent", "CORS"],
}


class SpeechUnavailable(Exception):
    pass


_sarvam_back_at = 0.0  # monotonic time; per process, which is all it needs


def _headers():
    return {"Authorization": f"Token {settings.DEEPGRAM_API_KEY}"}


def spoken_text(text):
    """What a person would say aloud: no code blocks, no markup."""
    text = re.sub(r"```.*?```", " ", text, flags=re.DOTALL)
    text = text.replace("`", "")
    text = re.sub(r"__(\w+?)__", lambda m: f"dunder {m.group(1).replace('_', ' ')}", text)
    text = re.sub(r"\*+(\w+)", r"\1", text)
    text = re.sub(r"(?<=\w)_+(?=\w)", " ", text)  # select_related
    text = text.replace("()", "").replace("==", "double equals")
    text = re.sub(r"\bvs\b\.?", "versus", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text[:MAX_SPOKEN_CHARS]


def indian_voice(text, codec):
    """An open audio stream from Sarvam, the default voice, or None when the
    caller should use Deepgram: no key, credits used up, rate limited or down."""
    global _sarvam_back_at
    if not settings.SARVAM_API_KEY or time.monotonic() < _sarvam_back_at:
        return None
    try:
        response = requests.post(
            SARVAM_URL,
            headers={"api-subscription-key": settings.SARVAM_API_KEY},
            json={
                "text": spoken_text(text),
                "language_code": "en-IN",
                "model": SARVAM_MODEL,
                "speaker": settings.SARVAM_VOICE,
                "speech_sample_rate": PCM_RATE,
                "output_audio_codec": codec,
            },
            stream=True,
            timeout=10,
        )
        response.raise_for_status()
    except requests.RequestException as exc:
        status = exc.response.status_code if exc.response is not None else None
        rest = SARVAM_REST_SECONDS.get(status, SARVAM_REST_DEFAULT)
        _sarvam_back_at = time.monotonic() + rest
        logger.warning("Sarvam voice failed, using Deepgram's for %ss: %s", rest, exc)
        return None
    return response


def synthesize(text):
    """MP3 bytes for an interviewer line."""
    stream = indian_voice(text, "mp3")
    if stream:
        try:
            return stream.content
        except requests.RequestException as exc:
            logger.warning("Sarvam voice broke off, using Deepgram's: %s", exc)
    if not settings.DEEPGRAM_API_KEY:
        raise SpeechUnavailable
    try:
        response = requests.post(
            SPEAK_URL,
            params={"model": settings.DEEPGRAM_VOICE, "encoding": "mp3"},
            headers=_headers(),
            json={"text": spoken_text(text)},
            timeout=20,
        )
        response.raise_for_status()
    except requests.RequestException as exc:
        raise SpeechUnavailable from exc
    return response.content


def listen_url(topics, sample_rate):
    terms = [t for topic in topics for t in KEYTERMS.get(topic, [])]
    params = [
        ("model", "nova-3"),
        ("language", settings.DEEPGRAM_LANGUAGE),
        ("encoding", "linear16"),
        ("sample_rate", sample_rate),
        ("channels", 1),
        ("interim_results", "true"),
        ("smart_format", "true"),
        ("endpointing", PHRASE_SILENCE_MS),
    ] + [("keyterm", t) for t in terms]
    return f"{LISTEN_URL}?{urlencode(params)}"
