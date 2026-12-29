"""Reads the interview question bank from question_bank.md.

The markdown file is the source of truth: `## Topic` > `### Theory | Coding |
System design` > `#### Easy | Medium | Hard` > a numbered list. It is parsed
once per process rather than imported into a table, so adding a question is an
edit and a restart with no import step to forget. Interviews copy the question
text, so editing the bank never rewrites a past interview.
"""

import hashlib
import random
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

BANK_PATH = Path(__file__).resolve().parent / "question_bank.md"

THEORY, CODING, SYSTEM_DESIGN = "THEORY", "CODING", "SYSTEM_DESIGN"
EASY, MEDIUM, HARD = "EASY", "MEDIUM", "HARD"

TOPICS = {
    "Python": "python",
    "Django": "django",
    "Django REST Framework (DRF)": "drf",
    "SQL": "sql",
    "General backend": "general",
}
TOPIC_LABELS = {
    "python": "Python",
    "django": "Django",
    "drf": "Django REST Framework",
    "sql": "SQL",
    "general": "General backend",
}

_NUMBERED = re.compile(r"^\d+\.\s+(.*\S)\s*$")
_ESCAPED = re.compile(r"\\([\\`*_{}\[\]()#+\-.!|<>~])")


@dataclass(frozen=True)
class BankQuestion:
    key: str
    topic: str
    kind: str
    difficulty: str
    text: str


def _kind(heading):
    # Headings carry qualifiers, e.g. "Coding (queries)".
    heading = heading.lower()
    for prefix, kind in (("theory", THEORY), ("coding", CODING), ("system design", SYSTEM_DESIGN)):
        if heading.startswith(prefix):
            return kind
    return None


def topic_label(topic):
    """Questions written for a job carry the skill itself, such as "Celery"."""
    return TOPIC_LABELS.get(topic, topic)


def written(text, skill, kind, difficulty):
    """A question that is not in the bank, in the same shape as one that is."""
    digest = hashlib.sha256(f"job|{kind}|{difficulty}|{text}".encode()).hexdigest()
    return BankQuestion(digest[:16], skill, kind, difficulty, text)


def parse_bank(markdown):
    questions = []
    topic = kind = difficulty = None
    for line in markdown.splitlines():
        if line.startswith("#### "):
            level = line[5:].strip().upper()
            difficulty = level if level in (EASY, MEDIUM, HARD) else None
        elif line.startswith("### "):
            kind, difficulty = _kind(line[4:].strip()), None
        elif line.startswith("## "):
            topic, kind, difficulty = TOPICS.get(line[3:].strip()), None, None
        elif topic and kind and difficulty and (match := _NUMBERED.match(line)):
            text = _ESCAPED.sub(r"\1", match.group(1))
            digest = hashlib.sha256(f"{topic}|{kind}|{difficulty}|{text}".encode()).hexdigest()
            questions.append(BankQuestion(digest[:16], topic, kind, difficulty, text))
    return questions


@lru_cache(maxsize=1)
def all_questions():
    return tuple(parse_bank(BANK_PATH.read_text(encoding="utf-8")))


def find(kind, difficulty, topics=None):
    return [
        q
        for q in all_questions()
        if q.kind == kind and q.difficulty == difficulty and (not topics or q.topic in topics)
    ]


def pick(kind, difficulty, topics, count, seen_keys=()):
    """Random questions, preferring ones this person has not been asked yet."""
    pool = find(kind, difficulty, topics)
    random.shuffle(pool)
    pool.sort(key=lambda q: q.key in seen_keys)  # stable: keeps the shuffle within each half
    chosen = pool[:count]
    random.shuffle(chosen)
    return chosen
