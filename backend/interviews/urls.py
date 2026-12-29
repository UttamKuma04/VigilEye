from django.urls import path

from . import views

urlpatterns = [
    path("", views.InterviewListView.as_view(), name="interview-list"),
    path("options/", views.OptionsView.as_view(), name="interview-options"),
    path("<int:pk>/", views.InterviewDetailView.as_view(), name="interview-detail"),
    path("<int:pk>/answer/", views.AnswerView.as_view(), name="interview-answer"),
    path("<int:pk>/skip/", views.SkipView.as_view(), name="interview-skip"),
    path("<int:pk>/finish/", views.FinishView.as_view(), name="interview-finish"),
    path("<int:pk>/voice/", views.VoiceCallView.as_view(), name="interview-voice"),
    path("<int:pk>/report/", views.ReportView.as_view(), name="interview-report"),
    path(
        "<int:pk>/messages/<int:message_id>/audio/",
        views.MessageAudioView.as_view(),
        name="interview-message-audio",
    ),
]
