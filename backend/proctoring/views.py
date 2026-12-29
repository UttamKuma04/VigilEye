import os

from django.conf import settings
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsProctor
from exams.analytics import speed_vs_difficulty, suspicious_pairs, timing_uniformity
from exams.models import Answer, AnswerEvent, Exam, ExamSession
from exams.services import auto_submit_if_expired

from .events import replay_peak_score, _recompute_session_score_sync
from .models import SuspiciousEvent
from .scoring import risk_level
from .serializers import (
    ExamProfileSerializer,
    ProctorSessionSerializer,
    ReviewSerializer,
    SuspiciousEventSerializer,
)


class ProctorSessionListView(generics.ListAPIView):
    permission_classes = [IsProctor]
    serializer_class = ProctorSessionSerializer

    def get_queryset(self):
        # A session whose timer ran out stays ACTIVE forever if the student
        # never comes back to submit it — close those here so the dashboard
        # doesn't keep listing long-dead sessions as if they were live.
        expired = ExamSession.objects.filter(
            status=ExamSession.Status.ACTIVE, ends_at__lte=timezone.now()
        )
        for session in expired:
            auto_submit_if_expired(session)

        qs = ExamSession.objects.select_related("student", "exam").order_by("-current_score")
        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param)
        return qs


class ProctorSessionDetailView(generics.RetrieveAPIView):
    permission_classes = [IsProctor]
    serializer_class = ProctorSessionSerializer
    queryset = ExamSession.objects.select_related("student", "exam")

    def get_object(self):
        session = super().get_object()
        return auto_submit_if_expired(session)


class ProctorSessionEventsView(generics.ListAPIView):
    permission_classes = [IsProctor]
    serializer_class = SuspiciousEventSerializer

    def get_queryset(self):
        # Without the prefetch this is one query per event just to list its
        # evidence ids — and strips are now up to 20 frames each.
        return (
            SuspiciousEvent.objects.filter(session_id=self.kwargs["pk"])
            .prefetch_related("evidence")
            .order_by("-started_at")
        )


class ProctorSnapshotView(APIView):
    permission_classes = [IsProctor]

    def get(self, request, pk):
        path = os.path.join(settings.MEDIA_ROOT, "live", f"session_{pk}.jpg")
        if not os.path.exists(path):
            return Response({"detail": "No snapshot available yet."}, status=404)
        return FileResponse(open(path, "rb"), content_type="image/jpeg")


class ExamAnalyticsView(APIView):
    """A5 — post-exam answer-behaviour analytics: identical-wrong-answer
    suspicious pairs, per-student timing uniformity, and fast-correct-on-
    hard-questions flags. These are indicators for a human to look into,
    not proof of misconduct — never factored into the live suspicion score."""

    permission_classes = [IsProctor]

    def get(self, request, pk):
        exam = get_object_or_404(Exam, pk=pk)
        questions = list(exam.questions.all())
        key = {q.id: q.correct_answer for q in questions}

        sessions = list(ExamSession.objects.filter(exam=exam))
        answers_by_student = {}
        for session in sessions:
            answers_by_student[session.student_id] = {
                a.question_id: a.selected_option
                for a in Answer.objects.filter(session=session)
            }

        answer_events_by_student = {}
        timing_by_student = {}
        for session in sessions:
            events = list(
                AnswerEvent.objects.filter(session=session).values(
                    "question_id", "time_on_question_ms"
                )
            )
            answer_events_by_student[session.student_id] = events
            timing_by_student[session.student_id] = timing_uniformity(
                [e["time_on_question_ms"] for e in events]
            )

        pairs = suspicious_pairs(answers_by_student, key) if len(answers_by_student) >= 2 else []
        difficulty_report = speed_vs_difficulty(answers_by_student, key, answer_events_by_student)

        return Response({
            "student_count": len(answers_by_student),
            "question_count": len(questions),
            "suspicious_pairs": [
                {"student_a": a, "student_b": b, "identical_wrong_answers": c, "z_score": z}
                for a, b, c, z in pairs
            ],
            "timing_uniformity_by_student": timing_by_student,
            "difficulty": difficulty_report["difficulty"],
            "hard_questions": difficulty_report["hard_questions"],
            "flagged_students": difficulty_report["flagged_students"],
            "note": "These are hints for a person to follow up, not proof that anyone cheated. "
                    "Matches mean more when there are more students and questions.",
        })


class ExamProfileView(APIView):
    """A9 — change an exam's proctoring profile and retroactively recompute
    every session's peak score and live score under the new weights, without
    mutating any stored event."""

    permission_classes = [IsProctor]

    def post(self, request, pk):
        exam = get_object_or_404(Exam, pk=pk)
        serializer = ExamProfileSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        exam.profile = serializer.validated_data["profile"]
        exam.save(update_fields=["profile"])

        updated = []
        for session in ExamSession.objects.filter(exam=exam):
            new_peak = replay_peak_score(session.id, profile=exam.profile)
            if session.status == ExamSession.Status.ACTIVE:
                # Write the replayed peak first so the live recompute's
                # max(peak_score, score) starts from the correct baseline,
                # since _recompute_session_score_sync re-fetches from the DB.
                ExamSession.objects.filter(id=session.id).update(peak_score=new_peak)
                score_info = _recompute_session_score_sync(session.id)
                updated.append({
                    "session_id": session.id,
                    "peak_score": score_info["peak_score"],
                    "risk_level": score_info["level"],
                })
            else:
                level = risk_level(new_peak)
                ExamSession.objects.filter(id=session.id).update(
                    peak_score=new_peak, risk_level=level
                )
                updated.append({"session_id": session.id, "peak_score": new_peak, "risk_level": level})

        return Response({"profile": exam.profile, "sessions_rescored": updated})


class ReviewEventView(APIView):
    permission_classes = [IsProctor]

    def post(self, request, pk):
        event = get_object_or_404(SuspiciousEvent, pk=pk)
        serializer = ReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        event.review_status = serializer.validated_data["status"]
        event.reviewed_by = request.user
        event.reviewed_at = timezone.now()
        event.review_note = serializer.validated_data.get("note", "")
        event.save(update_fields=["review_status", "reviewed_by", "reviewed_at", "review_note"])

        return Response(SuspiciousEventSerializer(event).data)
