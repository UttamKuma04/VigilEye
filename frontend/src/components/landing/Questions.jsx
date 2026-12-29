import { useState } from "react";
import Face from "../Face";

/** All from backend/interviews/question_bank.md. */
const QUESTIONS = [
  ["How do joins cause double-counting?", "SQL, theory"],
  ["Why put Nginx in front of Gunicorn?", "Backend, theory"],
  ["Flatten a nested list.", "Python, coding"],
  ["Design a news feed.", "Backend, system design"],
  ["null=True vs blank=True?", "Django, theory"],
  ["Delete duplicate rows but keep one.", "SQL, coding"],
  ["Design a parking lot (object-oriented design).", "Python, system design"],
  ["What is the LEGB scope rule?", "Python, theory"],
  ["Add a computed field with SerializerMethodField.", "Django REST Framework, coding"],
  ["Add a NOT NULL column to a huge table with no downtime.", "Django, coding"],
  ["What is APIView? What does @api_view do?", "Django REST Framework, theory"],
];

export default function Questions() {
  const [index, setIndex] = useState(0);
  const [question, from] = QUESTIONS[index];

  return (
    <section className="ld-questions">
      <div className="ld-wrap ld-questions-grid">
        <Face mood="happy" className="ld-questions-face" />
        <div>
          <p className="ld-questions-intro">There are 464 questions in the bank. Could you answer this one?</p>
          <div className="ld-question" aria-live="polite">
            <h2 key={index}>{question}</h2>
            <p>{from}</p>
          </div>
          <button type="button" className="ld-button" onClick={() => setIndex((i) => (i + 1) % QUESTIONS.length)}>
            Ask me another
          </button>
        </div>
      </div>
    </section>
  );
}
