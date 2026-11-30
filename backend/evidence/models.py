from django.db import models

from proctoring.models import SuspiciousEvent


class Evidence(models.Model):
    event = models.ForeignKey(SuspiciousEvent, on_delete=models.CASCADE, related_name="evidence")
    file = models.ImageField(upload_to="evidence/")
    order = models.IntegerField(default=0)  # negative = before the event opened, 0 = at open, positive = after
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["order", "created_at"]

    def __str__(self):
        return f"Evidence<event={self.event_id}, order={self.order}>"
