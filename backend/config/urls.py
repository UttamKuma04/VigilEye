from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

from accounts.face_views import FaceEnrollView, FaceStatusView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/face/enroll/", FaceEnrollView.as_view(), name="face-enroll"),
    path("api/face/status/", FaceStatusView.as_view(), name="face-status"),
    path("api/interviews/", include("interviews.urls")),
    path("api/", include("exams.urls")),
    path("api/", include("proctoring.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
