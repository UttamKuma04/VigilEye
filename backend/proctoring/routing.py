from django.urls import re_path

from .consumers import ExamConsumer, ProctorConsumer

websocket_urlpatterns = [
    re_path(r"^ws/exam/(?P<session_id>\d+)/$", ExamConsumer.as_asgi()),
    re_path(r"^ws/proctor/$", ProctorConsumer.as_asgi()),
]
