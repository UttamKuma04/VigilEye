"""Answer-behaviour analytics (A5).

Invisible AI overlays and collusion leave no trace on camera, but they leave
traces in *how* questions are answered. These are simplified versions of
established answer-copying indices from the psychometrics literature
(Gorney & Wollack, 2025) — they are indicators for a human proctor to look
into, not proof of misconduct on their own.
"""

import statistics
from itertools import combinations

RAPID_ANSWER_COUNT = 3
RAPID_ANSWER_MS = 3000
SUSPICIOUS_PAIR_Z_LIMIT = 3.0
MIN_STUDENTS_FOR_PAIR_ANALYSIS = 2  # the report recommends ~20 for statistical meaningfulness


def is_rapid_answer_streak(recent_time_on_question_ms):
    """recent_time_on_question_ms: the last few time_on_question_ms values
    for a session, most recent last. True if the last RAPID_ANSWER_COUNT
    answers were all under RAPID_ANSWER_MS."""
    if len(recent_time_on_question_ms) < RAPID_ANSWER_COUNT:
        return False
    last = recent_time_on_question_ms[-RAPID_ANSWER_COUNT:]
    return all(ms is not None and ms < RAPID_ANSWER_MS for ms in last)


def identical_wrong_answers(a, b, key):
    """a, b: {question_id: selected_option}. key: {question_id: correct_option}.
    Identical *wrong* answers are a stronger collusion signal than identical
    right answers, since two well-prepared students naturally agree on
    correct answers."""
    return sum(
        1 for q in key
        if a.get(q) and a.get(q) == b.get(q) and a[q] != key[q]
    )


def suspicious_pairs(answers_by_student, key, z_limit=SUSPICIOUS_PAIR_Z_LIMIT):
    """answers_by_student: {student_id: {question_id: option}}.
    Returns [(student_id_a, student_id_b, identical_wrong_count, z_score), ...]
    for pairs whose identical-wrong-answer count is a statistical outlier
    relative to all other pairs in the exam."""
    pairs = list(combinations(answers_by_student.keys(), 2))
    if len(pairs) < 2:
        return []

    counts = {
        (s1, s2): identical_wrong_answers(answers_by_student[s1], answers_by_student[s2], key)
        for s1, s2 in pairs
    }
    values = list(counts.values())
    mean = statistics.fmean(values)
    sd = statistics.pstdev(values) or 1.0

    results = []
    for (s1, s2), c in counts.items():
        z = (c - mean) / sd
        if z > z_limit and c > 0:
            results.append((s1, s2, c, round(z, 2)))
    return sorted(results, key=lambda r: -r[3])


def timing_uniformity(time_on_question_ms_list):
    """Coefficient of variation of time-per-question. Unusually low
    (very uniform) timing relative to the class can indicate tool-assisted
    or scripted answering rather than natural human variation."""
    values = [v for v in time_on_question_ms_list if v]
    if len(values) < 3:
        return None
    mean = statistics.fmean(values)
    if mean == 0:
        return None
    sd = statistics.pstdev(values)
    return sd / mean


def speed_vs_difficulty(answers_by_student, key, answer_events_by_student):
    """For each question, compute the class difficulty (fraction who got it
    wrong). Flag students who answered correctly, unusually fast, on
    questions most of the class found hard — a possible pre-knowledge signal."""
    difficulty = {}
    for q, correct in key.items():
        wrong = sum(
            1 for ans in answers_by_student.values()
            if ans.get(q) and ans.get(q) != correct
        )
        total = sum(1 for ans in answers_by_student.values() if ans.get(q))
        difficulty[q] = (wrong / total) if total else 0.0

    hard_questions = {q for q, d in difficulty.items() if d >= 0.5}

    flagged = {}
    for student_id, events in answer_events_by_student.items():
        fast_correct_hard = []
        for ev in events:
            q = ev["question_id"]
            if q in hard_questions and ev.get("time_on_question_ms"):
                if answers_by_student[student_id].get(q) == key.get(q) and ev["time_on_question_ms"] < RAPID_ANSWER_MS:
                    fast_correct_hard.append(q)
        if fast_correct_hard:
            flagged[student_id] = fast_correct_hard
    return {"difficulty": difficulty, "hard_questions": sorted(hard_questions), "flagged_students": flagged}
