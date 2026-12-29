"""
ASGI config for the VigilEye backend.
"""

import os

from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

django_asgi_app = get_asgi_application()

from channels.routing import ProtocolTypeRouter, URLRouter  # noqa: E402

from interviews.routing import websocket_urlpatterns as interview_urlpatterns  # noqa: E402
from proctoring.middleware import JWTAuthMiddlewareStack  # noqa: E402
from proctoring.routing import websocket_urlpatterns  # noqa: E402

application = ProtocolTypeRouter(
    {
        "http": django_asgi_app,
        "websocket": JWTAuthMiddlewareStack(URLRouter(websocket_urlpatterns + interview_urlpatterns)),
    }
)
