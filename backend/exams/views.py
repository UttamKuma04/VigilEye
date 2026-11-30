from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsStudent
from proctoring.events import _open_and_close_sync
from proctoring.models import SuspiciousEvent as ProctoringEvent
from proctoring.serializers import ExplainEventSerializer, StudentEventSerializer

from .analytics import RAPID_ANSWER_COUNT, is_rapid_answer_streak
from .models import Answer, AnswerEvent, Exam, ExamSession, Question
from .serializers import (
    AnswerOutSerializer,
    AnswerSerializer,
    ExamListSerializer,
    ExamResultSerializer,
    ExamSessionSerializer,
)
from .services import auto_submit_if_expired, grade_and_close
from .shuffling import generate_question_order


class ExamListView(generics.ListAPIView):
    serializer_class = ExamListSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = Exam.objects.filter(is_active=True)


class ExamDetailView(generics.RetrieveAPIView):
    serializer_class = ExamListSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = Exam.objects.filter(is_active=True)




class StartExamView(APIView):
    permission_classes = [IsStudent]

    def post(self, request, pk):
        exam = generics.get_object_or_404(Exam, pk=pk, is_active=True)

        profile = getattr(request.user, "face_profile", None)
        if not profile or not profile.embedding:
            return Response(
                {"detail": "Face enrollment is required before starting an exam."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        existing = ExamSession.objects.filter(exam=exam, student=request.user).first()
        if existing:
            auto_submit_if_expired(existing)
            if existing.status in (ExamSession.Status.NOT_STARTED, ExamSession.Status.ACTIVE):
                if existing.status == ExamSession.Status.NOT_STARTED:
                    existing.status = ExamSession.Status.ACTIVE
                    existing.started_at = timezone.now()
                    existing.ends_at = existing.started_at + timezone.timedelta(
                        minutes=exam.duration_minutes
                    )
                    existing.save(update_fields=["status", "started_at", "ends_at"])
                return Response(ExamSessionSerializer(existing).data)
            return Response(
                {"detail": "You have already completed this exam."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()
        session = ExamSession.objects.create(
            exam=exam,
            student=request.user,
            status=ExamSession.Status.ACTIVE,
            started_at=now,
            ends_at=now + timezone.timedelta(minutes=exam.duration_minutes),
            question_order=generate_question_order(exam) if exam.shuffle_questions else None,
        )
        return Response(ExamSessionSerializer(session).data, status=status.HTTP_201_CREATED)


class SessionDetailView(APIView):
    permission_classes = [IsStudent]

    def get(self, request, pk):
        session = generics.get_object_or_404(ExamSession, pk=pk, student=request.user)
        auto_submit_if_expired(session)
        return Response(ExamSessionSerializer(session).data)


class SessionAnswerView(APIView):
    permission_classes = [IsStudent]

    def put(self, request, pk):
        session = generics.get_object_or_404(ExamSession, pk=pk, student=request.user)
        auto_submit_if_expired(session)
        if session.status != ExamSession.Status.ACTIVE:
            return Response(
                {"detail": "This exam session is no longer active."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = AnswerSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        question = serializer.validated_data["question"]
        if question.exam_id != session.exam_id:
            return Response(
                {"detail": "Question does not belong to this exam."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        selected_option = serializer.validated_data["selected_option"]
        time_on_question_ms = serializer.validated_data.get("time_on_question_ms")

        answer, _ = Answer.objects.update_or_create(
            session=session,
            question=question,
            defaults={"selected_option": selected_option},
        )

        AnswerEvent.objects.create(
            session=session,
            question=question,
            option=selected_option,
            time_on_question_ms=time_on_question_ms,
        )
        self._check_rapid_answers(session)

        return Response(AnswerOutSerializer(answer).data)

    def _check_rapid_answers(self, session):
        recent = list(
            session.answer_events.order_by("-timestamp")
            .values_list("time_on_question_ms", flat=True)[:RAPID_ANSWER_COUNT]
        )
        recent.reverse()
        if is_rapid_answer_streak(recent):
            _open_and_close_sync(session.id, "RAPID_ANSWERS")

    def get(self, request, pk):
        session = generics.get_object_or_404(ExamSession, pk=pk, student=request.user)
        return Response(AnswerOutSerializer(session.answers.all(), many=True).data)


class SubmitExamView(APIView):
    permission_classes = [IsStudent]

    def post(self, request, pk):
        session = generics.get_object_or_404(ExamSession, pk=pk, student=request.user)
        auto_submit_if_expired(session)
        if session.status != ExamSession.Status.ACTIVE:
            return Response(ExamResultSerializer(session).data)

        grade_and_close(session, ExamSession.Status.SUBMITTED)
        return Response(ExamResultSerializer(session).data)


class ExamResultView(APIView):
    permission_classes = [IsStudent]

    def get(self, request, pk):
        session = generics.get_object_or_404(ExamSession, pk=pk, student=request.user)
        auto_submit_if_expired(session)
        return Response(ExamResultSerializer(session).data)


class IntegrityReportView(APIView):
    """A7 — the student's own view of what was flagged: no score, no
    severity, no evidence images of anyone else. The student can see this
    report and attach an explanation; a human proctor sees both before
    deciding."""

    permission_classes = [IsStudent]

    def get(self, request, pk):
        session = generics.get_object_or_404(ExamSession, pk=pk, student=request.user)
        events = ProctoringEvent.objects.filter(session=session).order_by("-started_at")
        return Response(StudentEventSerializer(events, many=True).data)


class ExplainEventView(APIView):
    """A7 — student explanation for a flagged event, within 48 hours of the
    event closing, submitted before the proctor confirms or dismisses it."""

    permission_classes = [IsStudent]

    def post(self, request, pk):
        event = generics.get_object_or_404(
            ProctoringEvent, pk=pk, session__student=request.user
        )
        reference = event.ended_at or event.started_at
        if timezone.now() - reference > timezone.timedelta(hours=48):
            return Response(
                {"detail": "The 48-hour window to explain this event has passed."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = ExplainEventSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        event.student_explanation = serializer.validated_data["text"]
        event.explained_at = timezone.now()
        event.save(update_fields=["student_explanation", "explained_at"])

        return Response(StudentEventSerializer(event).data)
