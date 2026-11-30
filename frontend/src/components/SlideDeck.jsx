import { Children, useLayoutEffect, useRef, useState } from "react";

/**
 * A horizontal stepper: every step is mounted, but only the active one is
 * visible, and moving between them slides sideways.
 *
 * Height is driven by the active slide rather than the tallest one, so a
 * short step does not sit in a tall empty box. A ResizeObserver keeps that
 * honest while a slide's own content grows — the capture step, for instance,
 * gains a progress bar partway through.
 */
export default function SlideDeck({ step, children, label }) {
  const slides = Children.toArray(children);
  const [height, setHeight] = useState();
  const slideRefs = useRef([]);

  useLayoutEffect(() => {
    const el = slideRefs.current[step];
    if (!el) return undefined;

    const measure = () => setHeight(el.offsetHeight);
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [step, slides.length]);

  return (
    <div
      className="vg-deck"
      style={{ height }}
      role="group"
      aria-label={label}
    >
      <div
        className="vg-deck-track"
        style={{ transform: `translateX(-${step * 100}%)` }}
      >
        {slides.map((slide, i) => (
          <div
            key={i}
            ref={(el) => {
              slideRefs.current[i] = el;
            }}
            className="vg-deck-slide"
            data-active={i === step}
            // Keeps off-screen steps out of the tab order and away from
            // screen readers — they are rendered, but they are not "there".
            inert={i !== step}
          >
            {slide}
          </div>
        ))}
      </div>
    </div>
  );
}
