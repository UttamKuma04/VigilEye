"""Structured-output calls to the interviewer model.

OpenAI answers normally. Groq serves the same request shape, so it stands in
when OpenAI is unreachable or out of quota rather than ending the interview.
"""

import json
import logging

import requests
from django.conf import settings

logger = logging.getLogger(__name__)

OPENAI_URL = "https://api.openai.com/v1/chat/completions"
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"


class LLMUnavailable(Exception):
    """No configured provider produced a usable reply."""


def _call(url, key, model, system, user, name, schema, timeout):
    response = requests.post(
        url,
        headers={"Authorization": f"Bearer {key}"},
        json={
            "model": model,
            "reasoning_effort": "low",
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": name, "strict": True, "schema": schema},
            },
        },
        timeout=timeout,
    )
    response.raise_for_status()
    data = json.loads(response.json()["choices"][0]["message"]["content"])
    missing = [field for field in schema["required"] if field not in data]
    if missing:
        raise ValueError(f"reply is missing {missing}")
    return data


def ask(system, user, name, schema, *, model=None, timeout=25):
    providers = [
        (OPENAI_URL, settings.OPENAI_API_KEY, model or settings.INTERVIEW_TURN_MODEL),
        (GROQ_URL, settings.GROQ_API_KEY, settings.INTERVIEW_FALLBACK_MODEL),
    ]
    for url, key, model_name in providers:
        if not key:
            continue
        try:
            return _call(url, key, model_name, system, user, name, schema, timeout)
        except (requests.RequestException, ValueError, KeyError, IndexError, TypeError) as exc:
            # Never log the request: it holds the candidate's answers and the key.
            status = getattr(getattr(exc, "response", None), "status_code", "")
            logger.warning("Interviewer model %s failed: %s %s", model_name, type(exc).__name__, status)
    raise LLMUnavailable


def strict_object(**properties):
    """Strict mode requires every property listed and extras forbidden."""
    return {
        "type": "object",
        "properties": properties,
        "required": list(properties),
        "additionalProperties": False,
    }
