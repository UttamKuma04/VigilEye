from django.conf import settings
from django.db import models

from exams.models import ExamSession


class SuspiciousEvent(models.Model):
    class Severity(models.TextChoices):
        LOW = "LOW"
        MEDIUM = "MEDIUM"
        HIGH = "HIGH"

    class ReviewStatus(models.TextChoices):
        PENDING = "PENDING"
        CONFIRMED = "CONFIRMED"
        DISMISSED = "DISMISSED"

    session = models.ForeignKey(ExamSession, on_delete=models.CASCADE, related_name="events")
    event_type = models.CharField(max_length=30)
    severity = models.CharField(max_length=10, choices=Severity.choices)
    score = models.PositiveIntegerField()
    confidence = models.FloatField(default=1.0)
    started_at = models.DateTimeField(auto_now_add=True)
    ended_at = models.DateTimeField(null=True, blank=True)
    duration_seconds = models.FloatField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    review_status = models.CharField(
        max_length=10, choices=ReviewStatus.choices, default=ReviewStatus.PENDING
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_note = models.TextField(blank=True)
    student_explanation = models.TextField(blank=True)
    explained_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-started_at"]

    def __str__(self):
        return f"{self.event_type} @ session {self.session_id}"
