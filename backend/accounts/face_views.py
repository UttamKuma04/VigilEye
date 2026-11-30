from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from proctoring.engine import INFERENCE_POOL, EnrollmentError, enroll

from .models import FaceProfile
from .permissions import IsStudent

MIN_IMAGES = 3


class FaceEnrollView(APIView):
    permission_classes = [IsStudent]
    parser_classes = [MultiPartParser]

    def post(self, request):
        consent = request.data.get("consent")
        if consent not in ("true", "True", True, "1"):
            return Response(
                {"detail": "Consent is required before enrollment."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        images = request.FILES.getlist("images")
        if len(images) < MIN_IMAGES:
            return Response(
                {"detail": f"Please capture at least {MIN_IMAGES} images."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        payloads = [img.read() for img in images]

        try:
            embedding = INFERENCE_POOL.submit(enroll, payloads).result()
        except EnrollmentError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        profile, _ = FaceProfile.objects.update_or_create(
            user=request.user,
            defaults={"embedding": embedding, "consent_given_at": timezone.now()},
        )
        return Response({"enrolled": True, "consent_given_at": profile.consent_given_at})


class FaceStatusView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile = FaceProfile.objects.filter(user=request.user).first()
        return Response({
            "enrolled": bool(profile and profile.embedding),
            "consent_given_at": profile.consent_given_at if profile else None,
        })
