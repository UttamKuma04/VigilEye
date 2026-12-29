from django.conf import settings
from django.db import models
from django.utils import timezone

from . import bank


class Interview(models.Model):
    class Kind(models.TextChoices):
        THEORY = bank.THEORY, "Theory"
        CODING = bank.CODING, "Coding"
        SYSTEM_DESIGN = bank.SYSTEM_DESIGN, "System design"

    class Difficulty(models.TextChoices):
        EASY = bank.EASY, "Easy"
        MEDIUM = bank.MEDIUM, "Medium"
        HARD = bank.HARD, "Hard"

    class Status(models.TextChoices):
        ACTIVE = "ACTIVE"
        COMPLETED = "COMPLETED"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="interviews"
    )
    kind = models.CharField(max_length=20, choices=Kind.choices)
    difficulty = models.CharField(max_length=10, choices=Difficulty.choices)
    topics = models.JSONField(default=list, blank=True)
    # The job they are preparing for, if they named one.
    job_title = models.CharField(max_length=120, blank=True)
    company = models.CharField(max_length=120, blank=True)
    job_description = models.TextField(blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.ACTIVE)
    # Null for interviews from before they were timed, which had a set number of questions.
    duration_minutes = models.PositiveSmallIntegerField(null=True, blank=True)
    started_at = models.DateTimeField(auto_now_add=True)
    ended_at = models.DateTimeField(null=True, blank=True)

    # Null until a report has been written; the transcript exists regardless.
    report = models.JSONField(null=True, blank=True)
    score = models.PositiveSmallIntegerField(null=True, blank=True)

    class Meta:
        ordering = ["-started_at", "-id"]

    def __str__(self):
        return f"{self.user.username} {self.kind} {self.difficulty} ({self.status})"

    @property
    def seconds_left(self):
        """Never below zero; None when the interview is not timed."""
        if self.duration_minutes is None:
            return None
        used = (timezone.now() - self.started_at).total_seconds()
        return max(0, round(self.duration_minutes * 60 - used))

    @property
    def time_is_up(self):
        return self.seconds_left == 0


class InterviewItem(models.Model):
    """One question inside one interview, from the bank or written for the job."""

    class Status(models.TextChoices):
        PENDING = "PENDING"
        ACTIVE = "ACTIVE"
        ANSWERED = "ANSWERED"
        SKIPPED = "SKIPPED"
        UNANSWERED = "UNANSWERED"

    interview = models.ForeignKey(Interview, on_delete=models.CASCADE, related_name="items")
    order = models.PositiveSmallIntegerField()
    question_key = models.CharField(max_length=16, db_index=True)
    topic = models.CharField(max_length=40)  # a bank topic, or the skill a job asks for
    question = models.TextField()
    # Problem statement written around terse bank entries ("Two-sum."), plus
    # starter code. Empty for theory, which is asked word for word.
    brief = models.JSONField(default=dict, blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING)
    follow_ups = models.PositiveSmallIntegerField(default=0)
    clarifications = models.PositiveSmallIntegerField(default=0)
    workspace = models.JSONField(null=True, blank=True)
    evaluation = models.JSONField(null=True, blank=True)

    class Meta:
        ordering = ["order"]
        constraints = [
            models.UniqueConstraint(fields=["interview", "order"], name="unique_interview_order")
        ]

    def __str__(self):
        return f"#{self.order + 1} {self.question[:60]}"


class InterviewMessage(models.Model):
    class Role(models.TextChoices):
        INTERVIEWER = "INTERVIEWER"
        CANDIDATE = "CANDIDATE"

    class Kind(models.TextChoices):
        GREETING = "GREETING"
        QUESTION = "QUESTION"
        FOLLOW_UP = "FOLLOW_UP"
        REMARK = "REMARK"
        ANSWER = "ANSWER"
        SKIP = "SKIP"
        CLOSING = "CLOSING"

    interview = models.ForeignKey(Interview, on_delete=models.CASCADE, related_name="messages")
    # Null for the greeting and the goodbye, which belong to no question.
    item = models.ForeignKey(
        InterviewItem, on_delete=models.CASCADE, related_name="messages", null=True, blank=True
    )
    role = models.CharField(max_length=12, choices=Role.choices)
    kind = models.CharField(max_length=12, choices=Kind.choices)
    text = models.TextField()
    has_workspace = models.BooleanField(default=False)
    by_voice = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.role}: {self.text[:60]}"
