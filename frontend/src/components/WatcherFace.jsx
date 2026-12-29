import Face from "./Face";

const CENTRE = { x: 0, y: 0 };

/**
 * Shows a student what the camera makes of them while they can still act on
 * it. The eyes follow the same measurement the server uses for "looking away",
 * and reach the edge exactly where that would be flagged.
 */
export default function WatcherFace({ look, faceVisible }) {
  const seen = faceVisible === true;
  const caption =
    faceVisible === false ? "I can’t see you" : seen ? "I can see you" : "Looking for you";
  return (
    <div className="vg-watcher" data-seen={faceVisible !== false}>
      <Face mood={seen ? "listen" : "lost"} look={seen ? (look ?? CENTRE) : null} />
      <span role="status">{caption}</span>
    </div>
  );
}
