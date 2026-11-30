import { ClockIcon } from "@radix-ui/react-icons";
import { Badge } from "@radix-ui/themes";
import { useEffect, useState } from "react";

function format(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const s = (totalSeconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

/**
 * Time pressure shown by strength, not by hue: quiet until five minutes
 * remain, then a soft red, then a solid one inside the last minute. Mono
 * tabular digits keep it from jittering every second.
 */
function toneFor(ms) {
  if (ms <= 300_000) return "red";
  return "gray";
}

function emphasisFor(ms) {
  return ms <= 60_000 ? "solid" : "soft";
}

export default function ExamTimer({ endsAt, onExpire }) {
  const [remaining, setRemaining] = useState(() => new Date(endsAt) - new Date());

  useEffect(() => {
    const interval = setInterval(() => {
      const left = new Date(endsAt) - new Date();
      setRemaining(left);
      if (left <= 0) {
        clearInterval(interval);
        onExpire?.();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [endsAt, onExpire]);

  return (
    <Badge
      size="3"
      variant={emphasisFor(remaining)}
      color={toneFor(remaining)}
      aria-label={`Time remaining ${format(remaining)}`}
    >
      <ClockIcon />
      <span className="vg-num" style={{ fontSize: "0.95rem", fontWeight: 600 }}>
        {format(remaining)}
      </span>
    </Badge>
  );
}
