"""Django's side of the live voice call: can we take one, and the ticket to join."""

import json
import secrets
from datetime import timedelta

import requests
from django.conf import settings
from livekit.api import AccessToken, RoomAgentDispatch, RoomConfiguration, VideoGrants

TOPIC = "interview"


class VoiceUnavailable(Exception):
    pass


def _agent_is_up():
    try:
        return requests.get(settings.INTERVIEW_AGENT_URL, timeout=1).ok
    except requests.RequestException:
        return False


def create_call(interview):
    """A URL and token for a private room with the interviewer agent in it.

    Checks the agent first: joining a room nobody will answer wastes free
    minutes and leaves the candidate waiting.
    """
    configured = (
        settings.LIVEKIT_URL and settings.LIVEKIT_API_KEY and settings.LIVEKIT_API_SECRET
    )
    if not configured or not _agent_is_up():
        raise VoiceUnavailable

    # A fresh room each time: agents are only dispatched when a room is created.
    room = f"interview-{interview.pk}-{secrets.token_hex(4)}"
    token = (
        AccessToken(settings.LIVEKIT_API_KEY, settings.LIVEKIT_API_SECRET)
        .with_identity(f"candidate-{interview.user_id}")
        .with_ttl(timedelta(minutes=10))
        .with_grants(
            VideoGrants(room_join=True, room=room, can_publish_sources=["microphone"])
        )
        .with_room_config(
            RoomConfiguration(
                empty_timeout=30,
                departure_timeout=5,
                max_participants=2,
                agents=[
                    RoomAgentDispatch(
                        agent_name=settings.INTERVIEW_AGENT_NAME, metadata=json.dumps({"interview": interview.pk})
                    )
                ],
            )
        )
        .to_jwt()
    )
    return {"url": settings.LIVEKIT_URL, "token": token}
