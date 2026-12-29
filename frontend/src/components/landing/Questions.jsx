import { useState } from "react";
import Face from "../Face";

/** All from backend/interviews/question_bank.md, without the code marks. */
const QUESTIONS = [
  ["How can a join cause double-counting, and how do you avoid it?", "SQL, theory"],
  ["Why would you put Nginx in front of Gunicorn?", "Backend, theory"],
  ["How would you flatten a list that contains other lists, nested to any depth?", "Python, coding"],
  ["How would you design a news feed like the one on a social network?", "Backend, system design"],
  ["What is the difference between null=True and blank=True on a Django model field?", "Django, theory"],
  ["How would you delete the duplicate rows in a table but keep one of each?", "SQL, coding"],
  ["How would you design a parking lot using object-oriented design?", "Python, system design"],
  ["What is the LEGB rule, and how does Python use it to look up a name?", "Python, theory"],
  ["How would you add a computed field to a serializer with SerializerMethodField?", "Django REST Framework, coding"],
  ["How would you add a required column to a huge table in Django with no downtime?", "Django, coding"],
  ["What is APIView in Django REST Framework, and what does the @api_view decorator do?", "Django REST Framework, theory"],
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
