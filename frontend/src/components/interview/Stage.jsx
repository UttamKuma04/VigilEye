import Face from "../Face";
import { Bars, Dots } from "../Signals";
import SessionClock from "./SessionClock";

const CAPTIONS = {
  talk: "OvynAI is talking",
  listen: "Listening to you",
  think: "Thinking",
  happy: "All done",
  rest: "Waiting for you",
};

/**
 * The interviewer. Its face says whose turn it is without a word being read:
 * mouth moving, listening, looking up to think, or smiling at the end. Beside
 * code or a drawing it shrinks to a strip above the chat.
 */
export default function Stage({ mood, number, topic, compact, endsAt, minutes, onTimeUp }) {
  return (
    <div className="iv-stage" data-compact={compact} data-mood={mood}>
      <div className="iv-stage-top">
        <div>
          <div className="vg-tnum">Question {number}</div>
          <div>{topic}</div>
        </div>
        {endsAt && <SessionClock endsAt={endsAt} minutes={minutes} onExpire={onTimeUp} />}
      </div>
      <Face mood={mood} />
      {/* The box you answer in announces this too; here it is for the eye. */}
      <p className="iv-stage-caption" aria-hidden="true">
        {CAPTIONS[mood]}
        {mood === "listen" && <Bars />}
        {mood === "think" && <Dots />}
      </p>
    </div>
  );
}
