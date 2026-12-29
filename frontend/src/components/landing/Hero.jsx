import { useEffect, useState } from "react";
import { CtaLink } from "./Cta";
import Face from "../Face";
import { Bars, Dots } from "../Signals";
import { useInView, useReducedMotion } from "./hooks";

/** One real exchange, in the order the product runs it. */
const SCRIPT = [
  { who: "ai", mood: "talk", text: "What does a decorator do in Python?" },
  { who: "you", mood: "listen", text: "It wraps a function, so you can run code before and after it." },
  { who: "ai", mood: "think", text: "" },
  { who: "ai", mood: "talk", text: "Good. And why would you use functools.wraps?" },
  { who: "you", mood: "listen", text: "So the wrapped function keeps its own name and docstring." },
  { who: "ai", mood: "happy", text: "That covers it, thank you." },
];
const WORD_MS = { ai: 210, you: 250 };
const HOLD_MS = { talk: 700, listen: 1300, think: 1300, happy: 2600 };

function useConversation(running) {
  const [{ step, shown }, setState] = useState({ step: 0, shown: 0 });
  const line = SCRIPT[step];
  const words = line.text ? line.text.split(" ") : [];

  useEffect(() => {
    if (!running) return undefined;
    const speaking = shown < words.length;
    const timer = setTimeout(
      () =>
        setState((s) =>
          speaking
            ? { ...s, shown: s.shown + 1 }
            : { step: (s.step + 1) % SCRIPT.length, shown: 0 }
        ),
      speaking ? WORD_MS[line.who] : HOLD_MS[line.mood]
    );
    return () => clearTimeout(timer);
  }, [running, shown, words.length, line]);

  // The mouth stops with the last word, not with the pause after it.
  const mood = line.mood === "talk" && shown === words.length ? "rest" : line.mood;
  return { line, mood, words: words.slice(0, shown) };
}

const LABELS = { talk: "OvynAI asks", listen: "You answer", think: "OvynAI thinks", happy: "OvynAI" };

export default function Hero() {
  const [ref, inView] = useInView({ threshold: 0.2 });
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const { line, mood, words } = useConversation(inView && !paused && !reduced);

  return (
    <section ref={ref} className="ld-hero">
      <div className="ld-wrap ld-hero-grid">
        <div className="ld-hero-copy">
          <h1>Practise the interview out loud.</h1>
          <p>
            OvynAI asks you real backend questions, listens to your answers and follows up when
            something is missing. Then it writes you a report.
          </p>
          <div className="ld-actions">
            <CtaLink>Start practising</CtaLink>
            <a className="ld-link" href="#exams">
              Here for exams?
            </a>
          </div>
        </div>
        <Face mood={reduced ? "happy" : mood} follow className="ld-hero-face" />
      </div>

      <div className="ld-wrap ld-captions">
        {/* The moving captions are decoration for anyone who cannot see them;
            this is the same exchange, readable in one go. */}
        <p className="ld-sr">
          Example: OvynAI asks, “{SCRIPT[0].text}” You answer, “{SCRIPT[1].text}” OvynAI follows up,
          “{SCRIPT[3].text}”
        </p>
        <div className="ld-caption" data-who={reduced ? "ai" : line.who} aria-hidden="true">
          <span className="ld-caption-who">
            {reduced ? LABELS.talk : LABELS[line.mood]}
            {!reduced && line.mood === "listen" && (
              <Bars still={paused} />
            )}
          </span>
          <span className="ld-caption-text">
            {reduced ? SCRIPT[0].text : line.mood === "think" ? <Dots /> : words.map((w, i) => <b key={i}>{w} </b>)}
          </span>
        </div>
        {!reduced && (
          <button type="button" className="ld-pause" onClick={() => setPaused((p) => !p)}>
            {paused ? "Play" : "Pause"}
          </button>
        )}
      </div>
    </section>
  );
}
