from django.contrib import admin

from .models import SuspiciousEvent


@admin.register(SuspiciousEvent)
class SuspiciousEventAdmin(admin.ModelAdmin):
    list_display = (
        "session", "event_type", "severity", "score", "started_at", "ended_at",
        "duration_seconds", "review_status",
    )
    list_filter = ("event_type", "severity", "review_status")
    readonly_fields = ("started_at",)
