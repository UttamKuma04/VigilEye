/** A score with a pen circle that draws itself round it, as a marker would. */
export default function PenScore({ value, outOf, big = false }) {
  return (
    <span className="pen-score" data-big={big}>
      <b>{value}</b>/{outOf}
      <svg viewBox="0 0 120 80" preserveAspectRatio="none" aria-hidden="true">
        <path
          pathLength="1"
          d="M68 7C35 2 7 18 6 41c-1 22 27 33 57 32 31-1 52-15 51-36C113 17 88 6 55 9"
        />
      </svg>
    </span>
  );
}
