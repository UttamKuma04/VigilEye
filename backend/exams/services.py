"""Session close/expiry logic shared between the student-facing exam views
and the proctor dashboard — a session must stop showing as ACTIVE once its
ends_at has passed, regardless of whether the student ever comes back to
submit it."""

from django.utils import timezone

from .models import ExamSession


def grade_and_close(session, final_status):
    answers = {a.question_id: a.selected_option for a in session.answers.all()}
    correct = sum(
        1 for q in session.exam.questions.all() if answers.get(q.id) == q.correct_answer
    )
    session.marks = correct
    session.status = final_status
    session.submitted_at = timezone.now()
    session.save(update_fields=["marks", "status", "submitted_at"])


def auto_submit_if_expired(session):
    if session.status == ExamSession.Status.ACTIVE and timezone.now() >= session.ends_at:
        grade_and_close(session, ExamSession.Status.AUTO_SUBMITTED)
    return session
