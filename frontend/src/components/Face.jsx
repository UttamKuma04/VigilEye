import { useEffect, useRef } from "react";
import { BUBBLE, EYE_LEFT, EYE_RIGHT, MOUTH, SPARKS } from "./logoParts";

const EYES = [
  { cx: 141, cy: 160 },
  { cx: 226, cy: 142 },
];

/**
 * The face from the logo. `mood` is "talk", "listen", "think" or "happy";
 * happy is the logo exactly as drawn. "rest" waits with its mouth open and
 * "lost" cannot see anyone. The eyes track the pointer with `follow`, or look
 * where `look` says (1 is as far as they go).
 */
export default function Face({ mood = "happy", follow = false, look = null, className = "" }) {
  const svg = useRef(null);
  const eyes = useRef(null);

  useEffect(() => {
    if (!follow || matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    let frame = 0;
    const move = (e) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = svg.current?.getBoundingClientRect();
        if (!box || !eyes.current) return;
        const dx = (e.clientX - (box.left + box.width * 0.4)) / window.innerWidth;
        const dy = (e.clientY - (box.top + box.height * 0.5)) / window.innerHeight;
        const clamp = (v) => Math.max(-1, Math.min(1, v * 1.8));
        eyes.current.style.translate = `${clamp(dx) * 9}px ${clamp(dy) * 7}px`;
      });
    };
    window.addEventListener("pointermove", move);
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
    };
  }, [follow]);

  return (
    <svg
      ref={svg}
      className={`face ${className}`}
      data-mood={mood}
      viewBox="66 -4 332 294"
      aria-hidden="true"
      focusable="false"
    >
      <path className="face-skin" d={BUBBLE} />
      <g
        ref={eyes}
        className="face-look"
        style={look ? { translate: `${look.x * 11}px ${look.y * 8}px` } : undefined}
      >
        <g className="face-open">
          {EYES.map((eye) => (
            <ellipse key={eye.cx} {...eye} rx="11" ry="15" />
          ))}
        </g>
      </g>
      <g className="face-smiling">
        <path d={EYE_LEFT} />
        <path d={EYE_RIGHT} />
      </g>
      <path className="face-mouth" d={MOUTH} />
      <g className="face-sparks">
        {SPARKS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}
