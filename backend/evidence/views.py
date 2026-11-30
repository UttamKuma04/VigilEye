from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework.views import APIView

from accounts.permissions import IsProctor

from .models import Evidence


class EvidenceFileView(APIView):
    permission_classes = [IsProctor]

    def get(self, request, pk):
        evidence = get_object_or_404(Evidence, pk=pk)
        return FileResponse(evidence.file.open("rb"), content_type="image/jpeg")
