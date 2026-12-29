"""Runs an interview: opening, each turn, and the closing report.

Model calls happen outside database transactions. Each turn stores the
candidate's message first, asks the model, then applies the reply only if
nothing else (a skip, an early finish) happened to the interview meanwhile.
"""

import logging
import math
from concurrent.futures import ThreadPoolExecutor

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from . import bank, llm, prompts, workspace as workspaces
from .models import Interview, InterviewItem, InterviewMessage

logger = logging.getLogger(__name__)

MAX_FOLLOW_UPS = 2
MAX_CLARIFICATIONS = 3
LLM_WORKERS = 8
BANK_SHARE = 0.4  # of a job interview, when the bank suits the job
MAX_ASKED_BEFORE = 30
MAX_QUESTION_LENGTH = 400

# Questions lined up at the start, at one per this many minutes. Most people
# are slower; for anyone faster, more are added as the line runs out.
MINUTES_PER_QUESTION = {bank.THEORY: 3, bank.CODING: 8, bank.SYSTEM_DESIGN: 12}
MORE_AT_ONCE = 3
# Only in the final minute is it too late for another question. One left open
# when time runs out does not count against the candidate.
LAST_QUESTION_SECONDS = 60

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
            f"Difficulty: {question.difficulty}\nQuestion: {question.text}",
            "brief",
            prompts.BRIEF_SCHEMA,
        )
    except llm.LLMUnavailable:
        return _fallback_brief(question)


def _brief_for(question):
    """Reuses a brief written for an earlier interview."""
    for brief in InterviewItem.objects.filter(question_key=question.key).values_list(
        "brief", flat=True
    ):
        if brief.get("statement"):
            return brief
    return _write_brief(question)


def _job_text(interview, with_description=True):
    lines = [
        interview.job_title and f"Job title: {interview.job_title}",
        interview.company and f"Company: {interview.company}",
        with_description and interview.job_description,
    ]
    text = "\n".join(line for line in lines if line)
    return f"<job>\n{text}\n</job>\n\n" if text else ""


def _write_questions(interview, count, pool, asked_here):
    """Questions written for this interview, some of them picked from `pool` instead.

    May return fewer than `count`, or none when the model is out of reach.
    """
    kind, difficulty = interview.kind, interview.difficulty
    written_before = (
        InterviewItem.objects.filter(interview__user=interview.user)
        .exclude(topic__in=bank.TOPIC_LABELS)
        .exclude(status=Item.PENDING)
        .order_by("-id")
        .values_list("question", flat=True)[:MAX_ASKED_BEFORE]
    )
    asked_before = dict.fromkeys([*asked_here, *written_before])
    skills = ", ".join(bank.topic_label(t) for t in interview.topics or bank.TOPIC_LABELS)
    job = _job_text(interview) or f"<job>\nBackend developer working with {skills}\n</job>\n\n"
    listing = "\n".join(f"{n}. [{bank.topic_label(q.topic)}] {q.text}" for n, q in enumerate(pool))
    try:
        reply = llm.ask(
            prompts.JOB_QUESTIONS_SYSTEM,
            f"{job}Type: {interview.get_kind_display()}\n"
            f"Difficulty: {interview.get_difficulty_display()}\nQuestions needed: {count}\n"
            f"From the bank: {round(count * BANK_SHARE) if pool else 0}\n\n"
            f"Asked before:\n{chr(10).join(asked_before) or 'nothing'}\n\nBank:\n{listing}",
            "job_questions",
            prompts.JOB_QUESTIONS_SCHEMA,
            model=settings.INTERVIEW_REPORT_MODEL,
            timeout=40,
        )["questions"]
    except llm.LLMUnavailable:
        return []

    questions = []
    for entry in reply:
        number, text = entry["bank_number"], entry["question"].strip()
        if 0 <= number < len(pool):
            questions.append(pool[number])
        elif 0 < len(text) <= MAX_QUESTION_LENGTH:
            skill = entry["skill"].strip()[:40] or "This job"
            questions.append(bank.written(text, skill, kind, difficulty))
    return questions


def _more_questions(interview, count):
    """Questions not asked in this interview yet: about the job if there is one,
    otherwise random ones from the bank. Each source fills in for the other."""
    here = dict(interview.items.values_list("question_key", "question")) if interview.pk else {}
    seen = set(
        InterviewItem.objects.filter(interview__user=interview.user)
        .exclude(status=Item.PENDING)
        .values_list("question_key", flat=True)
    )
    pool = [
        q
        for q in bank.shuffled(interview.kind, interview.difficulty, interview.topics, seen)
        if q.key not in here
    ]
    if interview.job_title or interview.job_description:
        unseen = [q for q in pool if q.key not in seen]
        # Ones they have had before are offered only if new ones run out.
        offered = unseen if len(unseen) >= count else pool
        questions = _write_questions(interview, count, offered, here.values()) + pool
    elif len(pool) < count:
        asked = [*here.values(), *(q.text for q in pool)]
        questions = pool + _write_questions(interview, count - len(pool), [], asked)
    else:
        questions = pool
    unique = {q.key: q for q in questions if q.key not in here}
    if not unique:
        # Nothing left at this level and the model is out of reach. The session
        # was booked by the clock, so carry on with other levels, then topics.
        for topics in (interview.topics, None):
            for q in bank.shuffled(interview.kind, None, topics, seen):
                if q.key not in here:
                    unique.setdefault(q.key, q)
    return list(unique.values())[:count]


def _line_up(interview, questions, first_brief=None):
    start_at = interview.items.count()
    InterviewItem.objects.bulk_create(
        InterviewItem(
            interview=interview,
            order=start_at + n,
            question_key=q.key,
            topic=q.topic,
            question=q.text,
            brief=(first_brief or {}) if n == 0 else {},
        )
        for n, q in enumerate(questions)
    )


def start(user, kind, difficulty, topics, minutes, job_title="", company="", job_description=""):
    interview = Interview(
        user=user,
        kind=kind,
        difficulty=difficulty,
        topics=topics,
        duration_minutes=minutes,
        job_title=job_title,
        company=company,
        job_description=job_description,
    )
    questions = _more_questions(interview, math.ceil(minutes / MINUTES_PER_QUESTION[kind]))
    brief = None if kind == bank.THEORY else _brief_for(questions[0])

    with transaction.atomic():
        interview.save()  # the clock starts here, once everything is ready
        _line_up(interview, questions, brief)
        _say(interview, Msg.Kind.GREETING, _greeting(interview))
        _ask_next(interview)
    return interview


def _prepare_next(interview):
    """Gets the next question ready while the candidate waits for a reply anyway."""
    left = interview.seconds_left
    if left is not None and left < LAST_QUESTION_SECONDS:
        return
    pending = interview.items.filter(status=Item.PENDING)
    item = pending.first()
    if item is None and left is not None:
        questions = _more_questions(interview, MORE_AT_ONCE)
        with transaction.atomic():
            Interview.objects.select_for_update().get(pk=interview.pk)
            if not pending.exists():  # another tab may have done the same
                _line_up(interview, questions)
        item = pending.first()
    if item and interview.kind != bank.THEORY and not item.brief:
        item.brief = _brief_for(
            bank.BankQuestion(
                item.question_key, item.topic, interview.kind, interview.difficulty, item.question
            )
        )
        item.save(update_fields=["brief"])


HOW_IT_WORKS = {
    bank.THEORY: "I'll ask a question and you answer out loud. If something is missing, I'll ask "
    "about it before we move on.",
    bank.CODING: "Write your code in the editor and talk me through it as you go. Press send when "
    "you're happy with it.",
    bank.SYSTEM_DESIGN: "Sketch your design on the whiteboard and explain it as you go. Press send "
    "when you're happy with it.",
}


def _greeting(interview):
    name = interview.user.full_name.split()[:1]
    about = ""
    if job := " at ".join(t for t in (interview.job_title, interview.company) if t):
        about = f" to practise for {job}"
    elif interview.topics and len(interview.topics) < len(bank.TOPIC_LABELS):
        labels = [bank.topic_label(t) for t in interview.topics]
        about = " on " + " and ".join(filter(None, [", ".join(labels[:-1]), labels[-1]]))
    return (
        f"Hi{' ' + name[0] if name else ''}, I'm OvynAI, and I'll be your interviewer today. "
        f"We have {interview.duration_minutes} minutes for a {interview.get_kind_display().lower()} "
        f"interview{about}.\n\n{HOW_IT_WORKS[interview.kind]} If a question isn't clear, just ask "
        "me. Let's start."
    )


def _goodbye(interview):
    left = interview.seconds_left
    if left == 0:
        reason = "That's all the time we have."
    elif left is not None and left < LAST_QUESTION_SECONDS:
        reason = "There isn't enough time left for another question, so let's stop here."
    else:
        reason = "That was my last question."
    return f"{reason} Thanks for talking it through with me. I'll write your report now."


def _question_text(item):
    parts = [item.question, item.brief.get("statement", "")]
    if example := item.brief.get("example", "").strip():
        parts.append(f"```\n{example.strip('`').strip()}\n```")
    return "\n\n".join(p for p in parts if p)


def _ask_next(interview):
    """Asks the next question, or says goodbye when time or questions have run out."""
    left = interview.seconds_left
    item = interview.items.filter(status=Item.PENDING).first()
    if item is None or (left is not None and left < LAST_QUESTION_SECONDS):
        _say(interview, Msg.Kind.CLOSING, _goodbye(interview))
        return
    item.status = Item.ACTIVE
    item.save(update_fields=["status"])
    _say(interview, Msg.Kind.QUESTION, _question_text(item), item)


def _say(interview, kind, text, item=None):
    return Msg.objects.create(
        interview=interview, item=item, role=Msg.Role.INTERVIEWER, kind=kind, text=text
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

    over = interview.time_is_up
    left = 0 if over else MAX_FOLLOW_UPS - item.follow_ups
    prompt = (
        f"{_job_text(interview, with_description=False)}{_context(item)}\n\nFollow-ups left: {left}\n"
        f"Clarifications left: {0 if over else MAX_CLARIFICATIONS - item.clarifications}"
    )
    with ThreadPoolExecutor(1) as pool:  # the worker must not touch the database
        reply = pool.submit(llm.ask, prompts.TURN_SYSTEM, prompt, "turn", prompts.TURN_SCHEMA)
        _prepare_next(interview)
        try:
            turn = reply.result()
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
    interview = item.interview
    assessment = turn["assessment"] if turn else None
    reply = (turn["reply"].strip() if turn else "") or "Thanks, I have noted that."
    explain = assessment == "clarification" and item.clarifications < MAX_CLARIFICATIONS
    follow_up = assessment in ("partial", "incorrect", "no_answer") and follow_ups_left > 0

    if (explain or follow_up) and interview.time_is_up:
        # The reply expects an answer there is no time for, so it stays unsaid.
        _close(item, Item.UNANSWERED if explain and not item.follow_ups else Item.ANSWERED)
        _ask_next(interview)
        return

    if explain:
        item.clarifications += 1
        item.save(update_fields=["clarifications"])
        _say(interview, Msg.Kind.REMARK, reply, item)
        return

    if follow_up:
        item.follow_ups += 1
        item.save(update_fields=["follow_ups"])
        _say(interview, Msg.Kind.FOLLOW_UP, reply, item)
        return

    _say(interview, Msg.Kind.REMARK, reply, item)
    only_message = item.messages.filter(role=Msg.Role.CANDIDATE).count() == 1
    skipped = assessment == "move_on" and only_message
    _close(item, Item.SKIPPED if skipped else Item.ANSWERED)
    _ask_next(interview)


def _close(item, status):
    item.status = status
    item.save(update_fields=["status"])


def skip(interview, last_message_id):
    """Moves on from the open question, by choice or because time ran out."""
    _prepare_next(interview)
    with transaction.atomic():
        interview, item = _lock_active(interview.pk, last_message_id)
        answered = item.messages.filter(kind=Msg.Kind.ANSWER).exists()
        if interview.time_is_up:
            text, unanswered = "Time ran out.", Item.UNANSWERED
        else:
            text = "You moved on to the next question." if answered else "You skipped this question."
            unanswered = Item.SKIPPED
        Msg.objects.create(
            interview=interview,
            item=item,
            role=Msg.Role.CANDIDATE,
            kind=Msg.Kind.SKIP,
            text=text,
        )
        _close(item, Item.ANSWERED if answered else unanswered)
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

    One call marks at most LLM_WORKERS questions, so that a long interview does
    not outlast the request. Returns (marked, asked) while there is more to do,
    and None once the report is written. Raises LLMUnavailable if the model
    cannot be reached; finished assessments are kept for the next try.
    """
    if interview.report is not None:
        return None
    items = list(
        interview.items.exclude(status=Item.PENDING)
        .select_related("interview")
        .prefetch_related("messages")
    )
    unmarked = [i for i in items if i.evaluation is None]
    todo = unmarked[:LLM_WORKERS]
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
    if len(unmarked) > len(todo):
        return len(items) - len(unmarked) + len(todo), len(items)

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
    return None


def _assessment_text(item):
    e = item.evaluation
    score = "not answered in time" if e["score"] is None else f"{e['score']}/10"
    return (
        f"Question ({item.get_status_display()}): {item.question}\nScore: {score}\n"
        f"Went well: {'; '.join(e['went_well']) or 'nothing'}\n"
        f"Missing: {'; '.join(e['missing']) or 'nothing'}"
    )
