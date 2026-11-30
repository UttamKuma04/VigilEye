import { Box, Flex, Text } from "@radix-ui/themes";

// How far a pupil travels inside its eye, in viewBox units. Tuned so that
// look = ±1 — the point the backend considers "looking away" — puts the pupil
// at the edge of the white rather than clipping outside it.
const TRAVEL_X = 3.4;
const TRAVEL_Y = 3.0;

const EYES = [
  { cx: 23, cy: 29 },
  { cx: 41, cy: 29 },
];

/**
 * A face that watches the student the way the system does.
 *
 * The pupils are not decoration: they are driven by the same gaze vector the
 * proctoring engine uses to decide whether someone is looking away, and they
 * reach the edge of the eye at exactly the threshold where that starts being
 * counted. A student can therefore see what is being inferred about them
 * while they can still act on it, instead of meeting it afterwards as a flag
 * on a report.
 *
 * When the face is lost the eyes close rather than freezing mid-stare —
 * guessing a direction here would be presenting a stale reading as current.
 */
export default function WatcherFace({ look, faceVisible, size = 64 }) {
  const seen = faceVisible === true;
  // Hold the last known direction only while we can still see them.
  const x = seen && look ? look.x * TRAVEL_X : 0;
  const y = seen && look ? look.y * TRAVEL_Y : 0;

  const caption =
    faceVisible === false
      ? "Can't see you"
      : look
      ? "Following your gaze"
      : "Watching";

  return (
    <Flex direction="column" align="center" gap="1">
      <Box
        className="vg-watcher"
        data-seen={seen}
        role="img"
        aria-label={
          faceVisible === false
            ? "The proctoring system cannot currently see your face"
            : "The proctoring system can see you"
        }
      >
        <svg width={size} height={size} viewBox="0 0 64 64">
          <circle cx="32" cy="32" r="29" fill="var(--gray-a3)" />
          <circle
            cx="32"
            cy="32"
            r="29"
            fill="none"
            stroke="var(--gray-a6)"
            strokeWidth="1"
          />

          {seen ? (
            EYES.map((eye) => (
              <g key={eye.cx}>
                <ellipse
                  className="vg-eye"
                  cx={eye.cx}
                  cy={eye.cy}
                  rx="7.5"
                  ry="9"
                  fill="var(--color-background)"
                  stroke="var(--gray-a7)"
                  strokeWidth="0.75"
                />
                <circle
                  className="vg-pupil"
                  cx={eye.cx}
                  cy={eye.cy}
                  r="3.6"
                  fill="var(--gray-12)"
                  style={{ transform: `translate(${x}px, ${y}px)` }}
                />
              </g>
            ))
          ) : (
            // Closed eyes: an honest "no reading" rather than a frozen stare.
            EYES.map((eye) => (
              <path
                key={eye.cx}
                d={`M ${eye.cx - 6} ${eye.cy} q 6 4.5 12 0`}
                fill="none"
                stroke="var(--gray-10)"
                strokeWidth="2"
                strokeLinecap="round"
              />
            ))
          )}

          {/* The flat mouth of 😶 — present, deliberately expressionless. A
              smile would editorialise about conduct nobody has judged yet. */}
          <path
            d="M 25 45 h 14"
            stroke="var(--gray-10)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </Box>

      <Text size="1" color={faceVisible === false ? "red" : "gray"}>
        {caption}
      </Text>
    </Flex>
  );
}
