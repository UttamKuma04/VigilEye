import useCountdown from "../lib/useCountdown";

function format(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const s = (totalSeconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

/** Quiet until five minutes remain, then orange, then rust in the last minute. */
function urgency(ms) {
  if (ms <= 60_000) return "last";
  return ms <= 300_000 ? "low" : "plenty";
}

export function TimeLeft({ ms: remaining }) {
  return (
    <span
      className="ex-timer"
      data-left={urgency(remaining)}
      role="timer"
      aria-label={`Time remaining ${format(remaining)}`}
    >
      {format(remaining)}
    </span>
  );
}

export default function ExamTimer({ endsAt, onExpire }) {
  return <TimeLeft ms={useCountdown(endsAt, onExpire)} />;
}
