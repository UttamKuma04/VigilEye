from rest_framework import serializers

from exams.models import ExamSession

from .models import SuspiciousEvent


class ProctorSessionSerializer(serializers.ModelSerializer):
    student = serializers.CharField(source="student.full_name", default="")
    student_username = serializers.CharField(source="student.username")
    exam = serializers.CharField(source="exam.title")
    exam_id = serializers.IntegerField(source="exam.id")
    profile = serializers.CharField(source="exam.profile")

    class Meta:
        model = ExamSession
        fields = [
            "id", "student", "student_username", "exam", "exam_id", "profile", "status",
            "connection_status", "current_score", "peak_score", "risk_level", "event_count",
            "started_at", "ends_at", "environment_check", "face_detected_ratio",
            "total_flagged_seconds", "liveness_passed",
        ]


class SuspiciousEventSerializer(serializers.ModelSerializer):
    evidence_id = serializers.SerializerMethodField()
    evidence_ids = serializers.SerializerMethodField()
    evidence_frames = serializers.SerializerMethodField()

    class Meta:
        model = SuspiciousEvent
        fields = [
            "id", "event_type", "severity", "score", "confidence",
            "started_at", "ended_at", "duration_seconds", "metadata",
            "review_status", "reviewed_by", "reviewed_at", "review_note",
            "student_explanation", "explained_at",
            "evidence_id", "evidence_ids", "evidence_frames",
        ]

    def get_evidence_id(self, obj):
        item = obj.evidence.first()
        return item.id if item else None

    def get_evidence_ids(self, obj):
        # obj.evidence is prefetched by the view, so .all() costs no query and
        # values_list would force a second one.
        return [item.id for item in obj.evidence.all()]

    def get_evidence_frames(self, obj):
        """Frames with their position relative to the flag.

        order < 0 is lead-in, order > 0 is what followed; there is no 0, the
        flag falls between -1 and 1. Without this the viewer can only say
        "frame 7 of 20", which tells a proctor nothing about whether they are
        looking at the moment itself or the run-up to it.
        """
        return [{"id": item.id, "order": item.order} for item in obj.evidence.all()]


class ReviewSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["CONFIRMED", "DISMISSED"])
    note = serializers.CharField(required=False, allow_blank=True, default="")


class StudentEventSerializer(serializers.ModelSerializer):
    """What the student sees in their own integrity report — no score,
    no severity, no evidence images of other people, no proctor notes."""

    class Meta:
        model = SuspiciousEvent
        fields = [
            "id", "event_type", "started_at", "ended_at", "duration_seconds",
            "student_explanation", "explained_at",
        ]


class ExplainEventSerializer(serializers.Serializer):
    text = serializers.CharField(max_length=1000)


class ExamProfileSerializer(serializers.Serializer):
    profile = serializers.ChoiceField(choices=["PRACTICE", "STANDARD", "STRICT", "OPEN_BOOK"])
