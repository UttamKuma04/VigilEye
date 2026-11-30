from django.contrib import admin

from .models import Answer, AnswerEvent, Exam, ExamSession, Question


class QuestionInline(admin.TabularInline):
    model = Question
    extra = 1


@admin.register(Exam)
class ExamAdmin(admin.ModelAdmin):
    list_display = ("title", "duration_minutes", "is_active", "profile", "shuffle_questions", "created_by", "created_at")
    list_filter = ("is_active", "profile")
    inlines = [QuestionInline]

    def save_model(self, request, obj, form, change):
        if not change and not obj.created_by_id:
            obj.created_by = request.user
        super().save_model(request, obj, form, change)


@admin.register(ExamSession)
class ExamSessionAdmin(admin.ModelAdmin):
    list_display = (
        "student", "exam", "status", "connection_status", "current_score",
        "peak_score", "risk_level", "started_at", "ends_at",
    )
    list_filter = ("status", "connection_status", "risk_level", "exam")
    readonly_fields = ("started_at", "ends_at", "submitted_at")


@admin.register(Answer)
class AnswerAdmin(admin.ModelAdmin):
    list_display = ("session", "question", "selected_option", "answered_at")


@admin.register(AnswerEvent)
class AnswerEventAdmin(admin.ModelAdmin):
    list_display = ("session", "question", "option", "time_on_question_ms", "timestamp")
