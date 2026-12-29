from django.contrib import admin

from .models import Interview, InterviewItem


class ItemInline(admin.TabularInline):
    model = InterviewItem
    extra = 0
    fields = readonly_fields = ["order", "topic", "question", "status", "follow_ups"]
    can_delete = False


@admin.register(Interview)
class InterviewAdmin(admin.ModelAdmin):
    list_display = ["user", "kind", "difficulty", "job_title", "company", "duration_minutes", "status", "score", "started_at"]
    list_filter = ["kind", "difficulty", "status"]
    search_fields = ["user__username"]
    inlines = [ItemInline]
