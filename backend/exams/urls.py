from django.urls import path

from .views import (
    ExamDetailView,
    ExamListView,
    ExamResultView,
    ExplainEventView,
    IntegrityReportView,
    SessionAnswerView,
    SessionDetailView,
    StartExamView,
    SubmitExamView,
)

urlpatterns = [
    path("exams/", ExamListView.as_view(), name="exam-list"),
    path("exams/<int:pk>/", ExamDetailView.as_view(), name="exam-detail"),
    path("exams/<int:pk>/start/", StartExamView.as_view(), name="exam-start"),
    path("sessions/<int:pk>/", SessionDetailView.as_view(), name="session-detail"),
    path("sessions/<int:pk>/answers/", SessionAnswerView.as_view(), name="session-answers"),
    path("sessions/<int:pk>/submit/", SubmitExamView.as_view(), name="session-submit"),
    path("sessions/<int:pk>/result/", ExamResultView.as_view(), name="session-result"),
    path("sessions/<int:pk>/integrity-report/", IntegrityReportView.as_view(), name="session-integrity-report"),
    path("events/<int:pk>/explain/", ExplainEventView.as_view(), name="event-explain"),
]
