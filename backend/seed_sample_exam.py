import django
import os

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from accounts.models import User
from exams.models import Exam, Question

proctor = User.objects.filter(role=User.Role.PROCTOR).first()
if not proctor:
    raise SystemExit("No proctor user found. Register one first.")

exam, created = Exam.objects.get_or_create(
    title="Computer Networks Basics",
    defaults={
        "description": "A short quiz on networking fundamentals.",
        "duration_minutes": 20,
        "created_by": proctor,
    },
)

if created:
    Question.objects.bulk_create(
        [
            Question(
                exam=exam, order=1, text="What does TCP stand for?",
                option_a="Transfer Control Protocol", option_b="Transmission Control Protocol",
                option_c="Total Control Protocol", option_d="Transport Connection Protocol",
                correct_answer="B",
            ),
            Question(
                exam=exam, order=2, text="Which layer of the OSI model handles routing?",
                option_a="Physical", option_b="Data Link", option_c="Network", option_d="Session",
                correct_answer="C",
            ),
            Question(
                exam=exam, order=3, text="What is the default port for HTTPS?",
                option_a="21", option_b="80", option_c="443", option_d="8080",
                correct_answer="C",
            ),
        ]
    )
    print(f"Created exam '{exam.title}' with 3 questions.")
else:
    print(f"Exam '{exam.title}' already exists (id={exam.id}).")
