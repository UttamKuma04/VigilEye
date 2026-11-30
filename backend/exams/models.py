from django.conf import settings
from django.db import models


class Exam(models.Model):
    class Profile(models.TextChoices):
        PRACTICE = "PRACTICE"
        STANDARD = "STANDARD"
        STRICT = "STRICT"
        OPEN_BOOK = "OPEN_BOOK"

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    duration_minutes = models.PositiveIntegerField()
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="exams_created"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    profile = models.CharField(max_length=10, choices=Profile.choices, default=Profile.STANDARD)
    settings = models.JSONField(default=dict, blank=True)
    shuffle_questions = models.BooleanField(default=True)

    def __str__(self):
        return self.title


class Question(models.Model):
    class Option(models.TextChoices):
        A = "A"
        B = "B"
        C = "C"
        D = "D"

    exam = models.ForeignKey(Exam, on_delete=models.CASCADE, related_name="questions")
    order = models.PositiveIntegerField(default=0)
    text = models.TextField()
    option_a = models.CharField(max_length=500)
    option_b = models.CharField(max_length=500)
    option_c = models.CharField(max_length=500)
    option_d = models.CharField(max_length=500)
    correct_answer = models.CharField(max_length=1, choices=Option.choices)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return f"{self.exam.title} Q{self.order}"


class ExamSession(models.Model):
    class Status(models.TextChoices):
        NOT_STARTED = "NOT_STARTED"
        ACTIVE = "ACTIVE"
        SUBMITTED = "SUBMITTED"
        AUTO_SUBMITTED = "AUTO_SUBMITTED"
        TERMINATED = "TERMINATED"

    class ConnectionStatus(models.TextChoices):
        CONNECTED = "CONNECTED"
        DISCONNECTED = "DISCONNECTED"

    class RiskLevel(models.TextChoices):
        NORMAL = "NORMAL"
        MEDIUM = "MEDIUM"
        HIGH = "HIGH"

    exam = models.ForeignKey(Exam, on_delete=models.CASCADE, related_name="sessions")
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="exam_sessions"
    )
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.NOT_STARTED)
    connection_status = models.CharField(
        max_length=20, choices=ConnectionStatus.choices, default=ConnectionStatus.DISCONNECTED
    )
    started_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    calibration = models.JSONField(null=True, blank=True)
    current_score = models.PositiveIntegerField(default=0)
    peak_score = models.PositiveIntegerField(default=0)
    risk_level = models.CharField(
        max_length=10, choices=RiskLevel.choices, default=RiskLevel.NORMAL
    )
    event_count = models.PositiveIntegerField(default=0)
    marks = models.PositiveIntegerField(null=True, blank=True)

    question_order = models.JSONField(null=True, blank=True)
    environment_check = models.JSONField(null=True, blank=True)
    face_detected_ratio = models.FloatField(null=True, blank=True)
    total_flagged_seconds = models.FloatField(default=0)
    liveness_passed = models.BooleanField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["exam", "student"], name="unique_exam_student_session")
        ]

    def __str__(self):
        return f"{self.student.username} - {self.exam.title} ({self.status})"


class Answer(models.Model):
    session = models.ForeignKey(ExamSession, on_delete=models.CASCADE, related_name="answers")
    question = models.ForeignKey(Question, on_delete=models.CASCADE)
    selected_option = models.CharField(max_length=1, choices=Question.Option.choices)
    answered_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["session", "question"], name="unique_session_question_answer")
        ]

    def __str__(self):
        return f"{self.session_id} Q{self.question_id} -> {self.selected_option}"


class AnswerEvent(models.Model):
    """Every answer change (not just the final one), used for answer-behaviour
    analytics (rapid answering, response-time collusion indicators)."""

    session = models.ForeignKey(ExamSession, on_delete=models.CASCADE, related_name="answer_events")
    question = models.ForeignKey(Question, on_delete=models.CASCADE)
    option = models.CharField(max_length=1, choices=Question.Option.choices)
    timestamp = models.DateTimeField(auto_now_add=True)
    time_on_question_ms = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        ordering = ["timestamp"]

    def __str__(self):
        return f"{self.session_id} Q{self.question_id} -> {self.option} @ {self.timestamp}"
