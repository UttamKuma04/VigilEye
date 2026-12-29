import useCountdown from "../../lib/useCountdown";
import { TimeLeft } from "../ExamTimer";

/** What is left of the session, as a clock and as a bar that runs down. */
export default function SessionClock({ endsAt, minutes, onExpire }) {
  const remaining = useCountdown(endsAt, onExpire);
  return (
    <>
      <TimeLeft ms={remaining} />
      <div className="iv-stage-time" aria-hidden="true">
        <i style={{ width: `${(remaining / (minutes * 60_000)) * 100}%` }} />
      </div>
    </>
  );
}
