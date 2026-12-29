"""Runs an interview: opening, each turn, and the closing report.

Model calls happen outside database transactions. Each turn stores the
candidate's message first, asks the model, then applies the reply only if
nothing else (a skip, an early finish) happened to the interview meanwhile.
"""

import logging
import random
from concurrent.futures import ThreadPoolExecutor

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from . import bank, llm, prompts, workspace as workspaces
from .models import Interview, InterviewItem, InterviewMessage

logger = logging.getLogger(__name__)

MAX_FOLLOW_UPS = 2
MAX_CLARIFICATIONS = 3
LLM_WORKERS = 5
BANK_SHARE = 0.4  # of a job interview, when the bank suits the job
MAX_ASKED_BEFORE = 30
MAX_QUESTION_LENGTH = 400

Item = InterviewItem.Status
Msg = InterviewMessage


class Conflict(Exception):
    """The interview moved on since the client last looked."""


# Starting ----------------------------------------------------------------


def _fallback_brief(question):
    if question.topic == "sql":
        language = "sql"
    else:
        language = "python" if question.topic in bank.TOPIC_LABELS else "other"
    return {
        "statement": "",
        "example": "",
        "starter_code": "",
        "language": language if question.kind == bank.CODING else "other",
        "runnable": question.kind == bank.CODING and question.topic == "python",
    }


def _write_brief(question):
    try:
        return llm.ask(
            prompts.BRIEF_SYSTEM,
            f"Type: {question.kind}\nTopic: {bank.topic_label(question.topic)}\n"
            f"Difficulty: {question.difficulty}\nEntry: {question.text}",
            "brief",
            prompts.BRIEF_SCHEMA,
        )
    except llm.LLMUnavailable:
        return _fallback_brief(question)


def _briefs_for(questions):
    """Reuses a brief written for an earlier interview; writes the rest in parallel."""
    briefs = {}
    for key, brief in InterviewItem.objects.filter(
        question_key__in=[q.key for q in questions]
    ).values_list("question_key", "brief"):
        if brief.get("statement"):
            briefs[key] = brief
    new = [q for q in questions if q.key not in briefs]
    if new:
        with ThreadPoolExecutor(LLM_WORKERS) as pool:
            briefs.update(zip((q.key for q in new), pool.map(_write_brief, new)))
    return briefs


def _job_text(interview, with_description=True):
    lines = [
        interview.job_title and f"Job title: {interview.job_title}",
        interview.company and f"Company: {interview.company}",
        with_description and interview.job_description,
    ]
    text = "\n".join(line for line in lines if line)
    return f"<job>\n{text}\n</job>\n\n" if text else ""


def _questions_for_job(interview, count, seen):
    """Questions about the job, written for it or taken from the bank where one fits.

    Bank questions fill any gap, so the interview starts even without the model.
    """
    kind, difficulty = interview.kind, interview.difficulty
    pool = bank.find(kind, difficulty, interview.topics)
    random.shuffle(pool)
    # Questions they have had before come last, and only if new ones run out.
    pool.sort(key=lambda q: q.key in seen)
    unseen = sum(q.key not in seen for q in pool)
    if unseen >= count:
        pool = pool[:unseen]

    written_before = (
        InterviewItem.objects.filter(interview__user=interview.user)
        .exclude(topic__in=bank.TOPIC_LABELS)
        .order_by("-id")
        .values_list("question", flat=True)[:MAX_ASKED_BEFORE]
    )
    listing = "\n".join(f"{n}. [{bank.topic_label(q.topic)}] {q.text}" for n, q in enumerate(pool))
    try:
        reply = llm.ask(
            prompts.JOB_QUESTIONS_SYSTEM,
            f"{_job_text(interview)}Type: {interview.get_kind_display()}\n"
            f"Difficulty: {interview.get_difficulty_display()}\nQuestions needed: {count}\n"
            f"From the bank: {round(count * BANK_SHARE)}\n\n"
            f"Asked before:\n{chr(10).join(written_before) or 'nothing'}\n\nBank:\n{listing}",
            "job_questions",
            prompts.JOB_QUESTIONS_SCHEMA,
            model=settings.INTERVIEW_REPORT_MODEL,
            timeout=30,
        )["questions"]
    except llm.LLMUnavailable:
        reply = []

    chosen = {}
    for entry in reply:
        number, text = entry["bank_number"], entry["question"].strip()
        if 0 <= number < len(pool):
            question = pool[number]
        elif 0 < len(text) <= MAX_QUESTION_LENGTH:
            skill = entry["skill"].strip()[:40] or "This job"
            question = bank.written(text, skill, kind, difficulty)
        else:
            continue
        chosen.setdefault(question.key, question)
    for question in pool:
        chosen.setdefault(question.key, question)
    return list(chosen.values())[:count]


def start(user, kind, difficulty, topics, count, job_title="", company="", job_description=""):
    seen = set(
        InterviewItem.objects.filter(interview__user=user).values_list("question_key", flat=True)
    )
    interview = Interview(
        user=user,
        kind=kind,
        difficulty=difficulty,
        topics=topics,
        job_title=job_title,
        company=company,
        job_description=job_description,
    )
    if job_title or job_description:
        questions = _questions_for_job(interview, count, seen)
    else:
        questions = bank.pick(kind, difficulty, topics, count, seen)
    briefs = {} if kind == bank.THEORY else _briefs_for(questions)

    with transaction.atomic():
        interview.save()
        InterviewItem.objects.bulk_create(
            InterviewItem(
                interview=interview,
                order=order,
                question_key=q.key,
                topic=q.topic,
                question=q.text,
                brief=briefs.get(q.key, {}),
            )
            for order, q in enumerate(questions)
        )
        _ask_next(interview)
    return interview


def _question_text(item):
    parts = [item.question, item.brief.get("statement", "")]
    if example := item.brief.get("example", "").strip():
        parts.append(f"```\n{example.strip('`').strip()}\n```")
    return "\n\n".join(p for p in parts if p)


def _ask_next(interview):
    item = interview.items.filter(status=Item.PENDING).first()
    if item is None:
        return
    item.status = Item.ACTIVE
    item.save(update_fields=["status"])
    _say(item, Msg.Kind.QUESTION, _question_text(item))


def _say(item, kind, text):
    return Msg.objects.create(
        interview_id=item.interview_id,
        item=item,
        role=Msg.Role.INTERVIEWER,
        kind=kind,
        text=text,
    )


# Turns -------------------------------------------------------------------


def _lock_active(interview_id, last_message_id):
    """Locks the interview and checks the caller saw its latest message."""
    interview = Interview.objects.select_for_update().get(pk=interview_id)
    item = interview.items.filter(status=Item.ACTIVE).first()
    latest = interview.messages.order_by("-id").values_list("id", flat=True).first()
    if interview.status != Interview.Status.ACTIVE or item is None or latest != last_message_id:
        raise Conflict
    return interview, item


def _exchange(item):
    lines = []
    for message in item.messages.all():
        if message.role == Msg.Role.INTERVIEWER:
            lines.append(f"Interviewer: {message.text}")
        else:
            lines.append(f"<candidate>{message.text}</candidate>")
    return "\n".join(lines)


def _context(item):
    interview = item.interview
    text = (
        f"Type: {interview.get_kind_display()}\nTopic: {bank.topic_label(item.topic)}\n"
        f"Difficulty: {interview.get_difficulty_display()}\n\nExchange so far:\n{_exchange(item)}"
    )
    if work := workspaces.as_text(item.workspace):
        text += f"\n\nCandidate's current work:\n<candidate>\n{work}\n</candidate>"
    return text


def answer(interview, text, workspace, by_voice, last_message_id):
    """Records an answer and the interviewer's reaction.

    Returns True when the reaction came from the model, False when it was
    unreachable and the interview moved on without assessing the answer.
    """
    with transaction.atomic():
        _, item = _lock_active(interview.pk, last_message_id)
        if workspace is not None:
            item.workspace = workspace
            item.save(update_fields=["workspace"])
        message = Msg.objects.create(
            interview=interview,
            item=item,
            role=Msg.Role.CANDIDATE,
            kind=Msg.Kind.ANSWER,
            text=text or "Submitted my work without comment.",
            has_workspace=not workspaces.is_empty(workspace),
            by_voice=by_voice,
        )

    left = MAX_FOLLOW_UPS - item.follow_ups
    try:
        turn = llm.ask(
            prompts.TURN_SYSTEM,
            f"{_job_text(interview, with_description=False)}{_context(item)}\n\nFollow-ups left: {left}\n"
            f"Clarifications left: {MAX_CLARIFICATIONS - item.clarifications}",
            "turn",
            prompts.TURN_SCHEMA,
        )
    except llm.LLMUnavailable:
        turn = None

    with transaction.atomic():
        try:
            _, item = _lock_active(interview.pk, message.pk)
        except Conflict:
            # They skipped or finished while the model was thinking.
            return True
        _react(item, turn, left)
    return turn is not None


def _react(item, turn, follow_ups_left):
    assessment = turn["assessment"] if turn else None
    reply = (turn["reply"].strip() if turn else "") or "Thanks, I have noted that."

    if assessment == "clarification" and item.clarifications < MAX_CLARIFICATIONS:
        item.clarifications += 1
        item.save(update_fields=["clarifications"])
        _say(item, Msg.Kind.REMARK, reply)
        return

    if assessment in ("partial", "incorrect", "no_answer") and follow_ups_left > 0:
        item.follow_ups += 1
        item.save(update_fields=["follow_ups"])
        _say(item, Msg.Kind.FOLLOW_UP, reply)
        return

    _say(item, Msg.Kind.REMARK, reply)
    only_message = item.messages.filter(role=Msg.Role.CANDIDATE).count() == 1
    skipped = assessment == "move_on" and only_message
    _close(item, Item.SKIPPED if skipped else Item.ANSWERED)
    _ask_next(item.interview)


def _close(item, status):
    item.status = status
    item.save(update_fields=["status"])


def skip(interview, last_message_id):
    with transaction.atomic():
        interview, item = _lock_active(interview.pk, last_message_id)
        answered = item.messages.filter(kind=Msg.Kind.ANSWER).exists()
        Msg.objects.create(
            interview=interview,
            item=item,
            role=Msg.Role.CANDIDATE,
            kind=Msg.Kind.SKIP,
            text="You moved on to the next question." if answered else "You skipped this question.",
        )
        _close(item, Item.ANSWERED if answered else Item.SKIPPED)
        _ask_next(interview)


# Report ------------------------------------------------------------------


def _evaluate(item, context):
    note = {
        Item.SKIPPED: "\n\nThe candidate skipped this question: score 0.",
        Item.UNANSWERED: "\n\nThe interview ended before the candidate answered: score 0.",
    }.get(item.status, "")
    result = llm.ask(
        prompts.EVALUATION_SYSTEM,
        context + note,
        "evaluation",
        prompts.EVALUATION_SCHEMA,
        model=settings.INTERVIEW_REPORT_MODEL,
        timeout=60,
    )
    if item.status == Item.ANSWERED:
        result["score"] = min(10, max(0, int(result["score"])))
    else:
        # A skip counts against you; a question you never got to does not.
        result["score"] = 0 if item.status == Item.SKIPPED else None
        result["went_well"] = result["missing"] = []
    return result


def end(interview):
    """Stops the interview. Safe to repeat."""
    with transaction.atomic():
        interview = Interview.objects.select_for_update().get(pk=interview.pk)
        if interview.status == Interview.Status.COMPLETED:
            return interview
        if item := interview.items.filter(status=Item.ACTIVE).first():
            answered = item.messages.filter(kind=Msg.Kind.ANSWER).exists()
            _close(item, Item.ANSWERED if answered else Item.UNANSWERED)
        interview.status = Interview.Status.COMPLETED
        interview.ended_at = timezone.now()
        interview.save(update_fields=["status", "ended_at"])
    return interview


def write_report(interview):
    """Assesses every question that was asked, then the interview as a whole.

    Raises LLMUnavailable if the model cannot be reached. Finished question
    assessments are kept, so trying again only redoes what is missing.
    """
    if interview.report is not None:
        return
    items = list(
        interview.items.exclude(status=Item.PENDING)
        .select_related("interview")
        .prefetch_related("messages")
    )
    todo = [i for i in items if i.evaluation is None]
    contexts = [_context(i) for i in todo]  # read here: workers must not touch the database

    failed = False
    with ThreadPoolExecutor(LLM_WORKERS) as pool:
        jobs = [pool.submit(_evaluate, i, c) for i, c in zip(todo, contexts)]
        for item, job in zip(todo, jobs):
            try:
                item.evaluation = job.result()
                item.save(update_fields=["evaluation"])
            except llm.LLMUnavailable:
                failed = True
    if failed:
        raise llm.LLMUnavailable

    scores = [i.evaluation["score"] for i in items if i.evaluation["score"] is not None]
    if any(i.status == Item.ANSWERED for i in items):
        report = llm.ask(
            prompts.SUMMARY_SYSTEM,
            f"{_job_text(interview)}Interview: {interview.get_kind_display()}, {interview.get_difficulty_display()}\n\n"
            + "\n\n".join(_assessment_text(i) for i in items),
            "summary",
            prompts.SUMMARY_SCHEMA,
            model=settings.INTERVIEW_REPORT_MODEL,
            timeout=60,
        )
    else:
        report = {
            "summary": "You did not answer any questions this time, so there is nothing to assess. "
            "The model answers below show what each question was looking for.",
            "strengths": [],
            "improvements": [],
        }
    interview.report = report
    interview.score = round(sum(scores) / len(scores) * 10) if scores else None
    interview.save(update_fields=["report", "score"])


def _assessment_text(item):
    e = item.evaluation
    score = "not answered in time" if e["score"] is None else f"{e['score']}/10"
    return (
        f"Question ({item.get_status_display()}): {item.question}\nScore: {score}\n"
        f"Went well: {'; '.join(e['went_well']) or 'nothing'}\n"
        f"Missing: {'; '.join(e['missing']) or 'nothing'}"
    )
