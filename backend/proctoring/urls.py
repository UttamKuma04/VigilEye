from django.urls import path

from evidence.views import EvidenceFileView

from .views import (
    ExamAnalyticsView,
    ExamProfileView,
    ProctorSessionDetailView,
    ProctorSessionEventsView,
    ProctorSessionListView,
    ProctorSnapshotView,
    ReviewEventView,
)

urlpatterns = [
    path("proctor/sessions/", ProctorSessionListView.as_view(), name="proctor-session-list"),
    path("proctor/sessions/<int:pk>/", ProctorSessionDetailView.as_view(), name="proctor-session-detail"),
    path("proctor/sessions/<int:pk>/events/", ProctorSessionEventsView.as_view(), name="proctor-session-events"),
    path("proctor/sessions/<int:pk>/snapshot/", ProctorSnapshotView.as_view(), name="proctor-session-snapshot"),
    path("proctor/evidence/<int:pk>/", EvidenceFileView.as_view(), name="proctor-evidence"),
    path("proctor/events/<int:pk>/review/", ReviewEventView.as_view(), name="proctor-event-review"),
    path("proctor/exams/<int:pk>/analytics/", ExamAnalyticsView.as_view(), name="proctor-exam-analytics"),
    path("proctor/exams/<int:pk>/profile/", ExamProfileView.as_view(), name="proctor-exam-profile"),
]
