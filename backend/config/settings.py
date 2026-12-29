"""
Django settings for the VigilEye backend.
"""

from datetime import timedelta
from pathlib import Path

import environ

BASE_DIR = Path(__file__).resolve().parent.parent

env = environ.Env()
environ.Env.read_env(BASE_DIR / ".env")

SECRET_KEY = env("SECRET_KEY", default="django-insecure-dev-key-change-me")
DEBUG = env.bool("DEBUG", default=True)
ALLOWED_HOSTS = env.list("ALLOWED_HOSTS", default=["localhost", "127.0.0.1"])

# A placeholder SECRET_KEY in production would make every session cookie and
# password-reset token forgeable, so refuse to boot rather than run insecurely.
INSECURE_KEYS = {"django-insecure-dev-key-change-me", "change-me", ""}
if not DEBUG and SECRET_KEY in INSECURE_KEYS:
    raise RuntimeError(
        "SECRET_KEY is still the development placeholder. Set a real one "
        "(e.g. `python -c \"import secrets; print(secrets.token_urlsafe(64))\"`) "
        "before running with DEBUG=False."
    )

INSTALLED_APPS = [
    "daphne",
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "corsheaders",
    "channels",
    "accounts",
    "exams",
    "proctoring",
    "evidence",
    "interviews",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    # Serves Django's own static files (the admin CSS) with DEBUG=False, so a
    # single-box deployment needs no shared static volume between containers.
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# Database
if env("DATABASE_ENGINE", default="sqlite") == "postgres":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": env("DATABASE_NAME", default="vigileye"),
            "USER": env("DATABASE_USER", default="postgres"),
            "PASSWORD": env("DATABASE_PASSWORD", default=""),
            "HOST": env("DATABASE_HOST", default="localhost"),
            "PORT": env("DATABASE_PORT", default="5432"),
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

# Channel layer: in-memory for development, Redis when REDIS_URL is set
REDIS_URL = env("REDIS_URL", default="")
if REDIS_URL:
    CHANNEL_LAYERS = {
        "default": {
            "BACKEND": "channels_redis.core.RedisChannelLayer",
            "CONFIG": {"hosts": [REDIS_URL]},
        }
    }
else:
    CHANNEL_LAYERS = {"default": {"BACKEND": "channels.layers.InMemoryChannelLayer"}}

AUTH_USER_MODEL = "accounts.User"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {
        "BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"
        if not DEBUG
        else "django.contrib.staticfiles.storage.StaticFilesStorage"
    },
}

# Evidence and snapshots are deliberately NOT served as public media: they go
# through proctor-authenticated views in evidence/views.py. MEDIA_URL exists
# only for Django's internal file handling — the reverse proxy must never
# expose MEDIA_ROOT directly.
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# REST framework
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.IsAuthenticated",),
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(hours=4),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=1),
    "ROTATE_REFRESH_TOKENS": False,
    "AUTH_HEADER_TYPES": ("Bearer",),
}

# CORS
CORS_ALLOWED_ORIGINS = env.list(
    "CORS_ALLOWED_ORIGINS", default=["http://localhost:3000", "http://127.0.0.1:3000"]
)

# Behind a TLS-terminating proxy (CloudFront) --------------------------------
#
# CloudFront terminates HTTPS and forwards to the origin over HTTP, so without
# this header Django believes every request is insecure: it would refuse to set
# Secure cookies and reject admin logins as cross-origin. CloudFront always
# sets X-Forwarded-Proto, so trusting it here is correct — but only because the
# origin security group accepts traffic from CloudFront alone.
if env.bool("BEHIND_TLS_PROXY", default=False):
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# Django 4+ requires the scheme-qualified origin for any unsafe request that
# carries a CSRF token, which includes logging into /admin/.
CSRF_TRUSTED_ORIGINS = env.list("CSRF_TRUSTED_ORIGINS", default=[])

if not DEBUG:
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    X_FRAME_OPTIONS = "DENY"
    # Left off by default: with the origin reachable only over HTTP, a stray
    # redirect here locks the site out. Enable once a real cert is on the box.
    SECURE_SSL_REDIRECT = env.bool("SECURE_SSL_REDIRECT", default=False)

# ML model paths (used from Phase 4 onward)
ML_MODELS_DIR = BASE_DIR / "ml_models"
YOLO_MODEL = BASE_DIR / env("YOLO_MODEL", default="ml_models/yolov8n.pt")
YUNET_MODEL = BASE_DIR / env(
    "YUNET_MODEL", default="ml_models/face_detection_yunet_2023mar.onnx"
)
SFACE_MODEL = BASE_DIR / env(
    "SFACE_MODEL", default="ml_models/face_recognition_sface_2021dec.onnx"
)
FACE_LANDMARKER_MODEL = BASE_DIR / env(
    "FACE_LANDMARKER_MODEL", default="ml_models/face_landmarker.task"
)

EVIDENCE_RETENTION_DAYS = env.int("EVIDENCE_RETENTION_DAYS", default=30)

# AI interviews: OpenAI conducts and assesses, Groq stands in if OpenAI fails,
# Deepgram handles speech in both directions. All three stay server-side.
OPENAI_API_KEY = env("OPENAI_API_KEY", default="")
GROQ_API_KEY = env("GROQ_API_KEY", default="")
DEEPGRAM_API_KEY = env("DEEPGRAM_API_KEY", default="")
# Turns are waited on mid-conversation, so they use the quicker model.
INTERVIEW_TURN_MODEL = env("INTERVIEW_TURN_MODEL", default="gpt-6-luna")
INTERVIEW_REPORT_MODEL = env("INTERVIEW_REPORT_MODEL", default="gpt-6-sol")
INTERVIEW_FALLBACK_MODEL = env("INTERVIEW_FALLBACK_MODEL", default="openai/gpt-oss-120b")
DEEPGRAM_VOICE = env("DEEPGRAM_VOICE", default="aura-2-thalia-en")
DEEPGRAM_LANGUAGE = env("DEEPGRAM_LANGUAGE", default="en-IN")

# The interviewer speaks with an Indian English voice from Sarvam when a key is
# set (Deepgram has none), and with DEEPGRAM_VOICE otherwise or on failure.
SARVAM_API_KEY = env("SARVAM_API_KEY", default="")
SARVAM_VOICE = env("SARVAM_VOICE", default="roopa_en_conversational")

# Optional live voice call (`manage.py interview_agent`). Without it, or once
# LiveKit's free minutes run out, interviews use the push-to-talk voice path.
LIVEKIT_URL = env("LIVEKIT_URL", default="")
LIVEKIT_API_KEY = env("LIVEKIT_API_KEY", default="")
LIVEKIT_API_SECRET = env("LIVEKIT_API_SECRET", default="")
# LiveKit hands a call to any agent with this name, so environments sharing one
# LiveKit project need different names or they answer each other's calls.
INTERVIEW_AGENT_NAME = env("INTERVIEW_AGENT_NAME", default="interviewer")
INTERVIEW_AGENT_URL = env("INTERVIEW_AGENT_URL", default="http://127.0.0.1:8091/")
