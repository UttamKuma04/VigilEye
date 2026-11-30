from rest_framework import serializers

from .models import Answer, Exam, ExamSession, Question
from .shuffling import ordered_questions_for_session


class ExamListSerializer(serializers.ModelSerializer):
    class Meta:
        model = Exam
        fields = ["id", "title", "description", "duration_minutes"]


class StudentQuestionSerializer(serializers.ModelSerializer):
    """Never includes correct_answer — served to students."""

    class Meta:
        model = Question
        fields = ["id", "order", "text", "option_a", "option_b", "option_c", "option_d"]


class ExamSessionSerializer(serializers.ModelSerializer):
    exam = ExamListSerializer(read_only=True)
    questions = serializers.SerializerMethodField()

    class Meta:
        model = ExamSession
        fields = [
            "id", "exam", "status", "started_at", "ends_at", "calibration",
            "current_score", "peak_score", "risk_level", "questions",
            "liveness_passed",
        ]

    def get_questions(self, obj):
        # Each question's options are returned in this session's shuffled
        # order (A10); display_to_canonical lets the frontend translate a
        # selection back to the canonical A/B/C/D before saving it.
        return ordered_questions_for_session(obj)


class AnswerSerializer(serializers.ModelSerializer):
    time_on_question_ms = serializers.IntegerField(required=False, allow_null=True)

    class Meta:
        model = Answer
        fields = ["question", "selected_option", "time_on_question_ms"]


class AnswerOutSerializer(serializers.ModelSerializer):
    class Meta:
        model = Answer
        fields = ["question", "selected_option", "answered_at"]


class ExamResultSerializer(serializers.ModelSerializer):
    exam = ExamListSerializer(read_only=True)

    class Meta:
        model = ExamSession
        fields = [
            "id", "exam", "status", "started_at", "submitted_at", "marks",
            "risk_level", "peak_score",
        ]
