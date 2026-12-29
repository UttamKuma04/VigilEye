from collections import Counter

from django.db.models import Count, Q
from django.http import HttpResponse
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.generics import get_object_or_404
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

from accounts.permissions import IsStudent

from . import bank, engine, speech, voice
from .llm import LLMUnavailable
from .models import Interview, InterviewItem, InterviewMessage
from .serializers import (
    AnswerSerializer,
    InterviewSerializer,
    InterviewSummarySerializer,
    ReportSerializer,
    StartSerializer,
)
from .workspace import CodeWorkspaceSerializer, DesignWorkspaceSerializer, is_empty


# Registration is open and every one of these spends money with a provider.
class StartThrottle(UserRateThrottle):
    scope = "interview_start"
    rate = "20/hour"


class TurnThrottle(UserRateThrottle):
    scope = "interview_turn"
    rate = "200/hour"


class AudioThrottle(UserRateThrottle):
    scope = "interview_audio"
    rate = "400/hour"


class CallThrottle(UserRateThrottle):
    scope = "interview_call"
    rate = "40/hour"


class InterviewView(APIView):
    permission_classes = [IsStudent]

    def get_interview(self, pk):
        return get_object_or_404(Interview, pk=pk, user=self.request.user)


def _moved_on():
    return Response(
        {"detail": "This interview moved on in another tab. You're up to date now."},
        status=status.HTTP_409_CONFLICT,
    )


class OptionsView(InterviewView):
    """How many questions the bank holds for each choice, so the UI never offers an empty one."""

    def get(self, request):
        counts = Counter((q.kind, q.difficulty, q.topic) for q in bank.all_questions())
        return Response(
            {
                "topics": [{"id": k, "label": v} for k, v in bank.TOPIC_LABELS.items()],
                "counts": [
                    {"kind": k, "difficulty": d, "topic": t, "count": n}
                    for (k, d, t), n in counts.items()
                ],
            }
        )


class InterviewListView(InterviewView):
    def get_throttles(self):
        return [StartThrottle()] if self.request.method == "POST" else []

    def get(self, request):
        asked = Count("items", filter=~Q(items__status=InterviewItem.Status.PENDING))
        interviews = request.user.interviews.annotate(question_count=asked)[:50]
        return Response(InterviewSummarySerializer(interviews, many=True).data)

    def post(self, request):
        serializer = StartSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        interview = engine.start(request.user, **serializer.validated_data)
        return Response(InterviewSerializer(interview).data, status=status.HTTP_201_CREATED)


class InterviewDetailView(InterviewView):
    def get(self, request, pk):
        return Response(InterviewSerializer(self.get_interview(pk)).data)


class AnswerView(InterviewView):
    throttle_classes = [TurnThrottle]

    def post(self, request, pk):
        interview = self.get_interview(pk)
        serializer = AnswerSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        workspace = self._workspace(interview, data.pop("workspace"))
        if not data["text"].strip() and is_empty(workspace):
            raise ValidationError({"detail": "Say, type or draw something before sending."})
        try:
            assessed = engine.answer(interview, workspace=workspace, **data)
        except engine.Conflict:
            return _moved_on()
        return Response({**InterviewSerializer(interview).data, "assessed": assessed})

    @staticmethod
    def _workspace(interview, raw):
        if raw is None or interview.kind == Interview.Kind.THEORY:
            return None
        is_code = interview.kind == Interview.Kind.CODING
        serializer = (CodeWorkspaceSerializer if is_code else DesignWorkspaceSerializer)(data=raw)
        if not serializer.is_valid():
            what = "code" if is_code else "diagram"
            raise ValidationError({"detail": f"Your {what} is too large or could not be read."})
        return serializer.data


class SkipView(InterviewView):
    throttle_classes = [TurnThrottle]  # the next question may have to be written

    def post(self, request, pk):
        interview = self.get_interview(pk)
        try:
            engine.skip(interview, request.data.get("last_message_id"))
        except engine.Conflict:
            return _moved_on()
        return Response(InterviewSerializer(interview).data)


class FinishView(InterviewView):
    """Ends the interview and writes the report. Repeat it to retry a failed report,
    or after a 202, which means there are more answers to mark."""

    throttle_classes = [TurnThrottle]

    def post(self, request, pk):
        interview = engine.end(self.get_interview(pk))
        try:
            progress = engine.write_report(interview)
        except LLMUnavailable:
            return Response(
                {"detail": "Your answers are saved, but we couldn't write the report just now."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        if progress:
            marked, asked = progress
            return Response({"marked": marked, "asked": asked}, status=status.HTTP_202_ACCEPTED)
        return Response(ReportSerializer(interview).data)


class ReportView(InterviewView):
    def get(self, request, pk):
        interview = get_object_or_404(
            Interview, pk=pk, user=request.user, status=Interview.Status.COMPLETED
        )
        return Response(ReportSerializer(interview).data)


class VoiceCallView(InterviewView):
    """A ticket for the live voice call. 503 tells the browser to use push-to-talk."""

    throttle_classes = [CallThrottle]

    def post(self, request, pk):
        interview = get_object_or_404(
            Interview, pk=pk, user=request.user, status=Interview.Status.ACTIVE
        )
        try:
            return Response(voice.create_call(interview))
        except voice.VoiceUnavailable:
            return Response(
                {"detail": "Live voice isn't working right now."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )


class MessageAudioView(InterviewView):
    """An interviewer line as speech. Takes a message, not text, so it cannot be used as free TTS."""

    throttle_classes = [AudioThrottle]

    def get(self, request, pk, message_id):
        message = get_object_or_404(
            InterviewMessage,
            pk=message_id,
            interview_id=pk,
            interview__user=request.user,
            role=InterviewMessage.Role.INTERVIEWER,
        )
        try:
            audio = speech.synthesize(message.text)
        except speech.SpeechUnavailable:
            return Response(
                {"detail": "The interviewer's voice isn't working right now."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return HttpResponse(audio, content_type="audio/mpeg")
