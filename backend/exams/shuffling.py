"""Per-student question and option shuffling (A10).

Makes copying between students harder: each student sees questions and
options in a different order, but answers are always stored against the
canonical question id and canonical A/B/C/D option, so grading and the
answer-similarity analytics (A5) are unaffected by the shuffle.
"""

import random

OPTION_LETTERS = ["A", "B", "C", "D"]


def generate_question_order(exam):
    question_ids = list(exam.questions.order_by("order", "id").values_list("id", flat=True))
    random.shuffle(question_ids)

    option_perms = {}
    for qid in question_ids:
        perm = OPTION_LETTERS[:]
        random.shuffle(perm)
        option_perms[str(qid)] = perm

    return {"question_ids": question_ids, "option_perms": option_perms}


def ordered_questions_for_session(session):
    """Returns a list of plain dicts (shuffled question order, shuffled
    option text) with a display_to_canonical map so the frontend can
    translate a selection back to the canonical option before saving it."""
    exam = session.exam
    questions_by_id = {q.id: q for q in exam.questions.all()}
    order = session.question_order or {}
    qids = order.get("question_ids") or [
        q.id for q in exam.questions.order_by("order", "id")
    ]
    perms = order.get("option_perms", {})

    result = []
    for idx, qid in enumerate(qids):
        q = questions_by_id.get(qid)
        if q is None:
            continue
        perm = perms.get(str(qid), OPTION_LETTERS)
        canonical_text = {
            letter: getattr(q, f"option_{letter.lower()}") for letter in OPTION_LETTERS
        }
        display_to_canonical = dict(zip(OPTION_LETTERS, perm))
        result.append({
            "id": q.id,
            "order": idx + 1,
            "text": q.text,
            "option_a": canonical_text[display_to_canonical["A"]],
            "option_b": canonical_text[display_to_canonical["B"]],
            "option_c": canonical_text[display_to_canonical["C"]],
            "option_d": canonical_text[display_to_canonical["D"]],
            "display_to_canonical": display_to_canonical,
        })
    return result
