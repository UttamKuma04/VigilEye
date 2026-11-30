import { Box, Flex, Text } from "@radix-ui/themes";
import { useId } from "react";

// How far a pupil travels inside its eye, in viewBox units. Tuned so look = ±1
// — the backend's looking-away threshold — puts the iris at the inner edge of
// the sclera without clipping through it.
const TRAVEL_X = 3.2;
const TRAVEL_Y = 2.2;

const EYES = [
  { key: "l", cx: 47, cy: 55 },
  { key: "r", cx: 73, cy: 55 },
];

/**
 * An illustrated person who watches the student the way the system does.
 *
 * The eyes are driven by the same gaze vector the proctoring engine uses to
 * decide LOOKING_AWAY, and the iris reaches the edge of the sclera at exactly
 * that threshold — so a student can see what is being inferred about them
 * while they can still act on it, rather than meeting it afterwards as a flag.
 *
 * Deliberately stylised rather than photoreal. This sits in front of every
 * student who sits an exam, and a face that reads as one specific real person
 * would be alienating to everyone who does not look like them; an obvious
 * illustration belongs to nobody in particular.
 */
export default function WatcherFace({ look, faceVisible, size = 92 }) {
  // Gradient and clip ids must be unique per instance or a second avatar on
  // the page would silently inherit the first one's paint.
  const uid = useId().replace(/:/g, "");
  const id = (name) => `${name}-${uid}`;

  const seen = faceVisible === true;
  const x = seen && look ? look.x * TRAVEL_X : 0;
  const y = seen && look ? look.y * TRAVEL_Y : 0;

  const caption =
    faceVisible === false ? "Can't see you" : look ? "Following your gaze" : "Watching";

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
        <svg width={size} height={size} viewBox="0 0 120 120">
          <defs>
            <radialGradient id={id("skin")} cx="42%" cy="34%" r="78%">
              <stop offset="0%" stopColor="#F6CDAA" />
              <stop offset="58%" stopColor="#E7AE84" />
              <stop offset="100%" stopColor="#C98A63" />
            </radialGradient>
            <linearGradient id={id("hair")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4A3327" />
              <stop offset="100%" stopColor="#2A1C15" />
            </linearGradient>
            <radialGradient id={id("iris")} cx="50%" cy="38%" r="62%">
              <stop offset="0%" stopColor="#6FA8D6" />
              <stop offset="55%" stopColor="#2E6FA8" />
              <stop offset="100%" stopColor="#14364F" />
            </radialGradient>
            <linearGradient id={id("sclera")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D9DEE6" />
              <stop offset="45%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#EDF0F4" />
            </linearGradient>
            <linearGradient id={id("shirt")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5B73E8" />
              <stop offset="100%" stopColor="#3E4FC4" />
            </linearGradient>

            {EYES.map((e) => (
              <clipPath key={e.key} id={id(`eye-${e.key}`)}>
                <ellipse cx={e.cx} cy={e.cy} rx="10.5" ry="6.8" />
              </clipPath>
            ))}
          </defs>

          {/* Shoulders read as a person present rather than a floating head,
              and carry the product's accent so it belongs to this product. */}
          <path
            d="M24 120c0-16 16-25 36-25s36 9 36 25z"
            fill={`url(#${id("shirt")})`}
          />
          <path d="M52 96c3 6 13 6 16 0l-8 7z" fill="#2F3EA8" opacity="0.5" />

          <rect x="52" y="82" width="16" height="16" rx="7" fill="#D79A72" />

          {/* Ears before the head so they tuck behind the jaw. */}
          <ellipse cx="25" cy="58" rx="5" ry="7" fill="#DFA37B" />
          <ellipse cx="95" cy="58" rx="5" ry="7" fill="#DFA37B" />

          <ellipse cx="60" cy="55" rx="33" ry="37" fill={`url(#${id("skin")})`} />

          {/* Hair sits over the crown and down the sides. */}
          <path
            d="M27 52c0-21 15-33 33-33s33 12 33 33c0-6-3-11-6-13-5 4-14 6-27 6s-22-2-27-6c-3 2-6 7-6 13z"
            fill={`url(#${id("hair")})`}
          />
          <path
            d="M33 44c6-14 20-19 27-19s21 5 27 19c-7-9-17-12-27-12s-20 3-27 12z"
            fill="#5C4133"
            opacity="0.55"
          />

          <g className="vg-av-head">
            <g className="vg-av-brow">
              <path
                d="M38 45q9-4.5 18 0"
                stroke="#3A281F"
                strokeWidth="2.6"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M64 45q9-4.5 18 0"
                stroke="#3A281F"
                strokeWidth="2.6"
                strokeLinecap="round"
                fill="none"
              />
            </g>

            {EYES.map((e) => (
              <g key={e.key}>
                <g clipPath={`url(#${id(`eye-${e.key}`)})`}>
                  <ellipse
                    cx={e.cx}
                    cy={e.cy}
                    rx="10.5"
                    ry="6.8"
                    fill={`url(#${id("sclera")})`}
                  />

                  {/* Outer group carries real gaze; inner one carries idle
                      micro-movement, so the two never overwrite each other. */}
                  <g
                    className="vg-av-gaze"
                    style={{ transform: `translate(${x}px, ${y}px)` }}
                  >
                    <g className="vg-av-saccade">
                      <circle cx={e.cx} cy={e.cy} r="5" fill={`url(#${id("iris")})`} />
                      <circle
                        cx={e.cx}
                        cy={e.cy}
                        r="5"
                        fill="none"
                        stroke="#0E2637"
                        strokeWidth="0.8"
                        opacity="0.65"
                      />
                      <circle cx={e.cx} cy={e.cy} r="2.3" fill="#0B1620" />
                      {/* Catchlight: the single detail that stops an eye
                          looking dead. */}
                      <circle
                        cx={e.cx - 1.8}
                        cy={e.cy - 2}
                        r="1.5"
                        fill="#FFFFFF"
                        opacity="0.92"
                      />
                      <circle
                        cx={e.cx + 2}
                        cy={e.cy + 1.8}
                        r="0.7"
                        fill="#FFFFFF"
                        opacity="0.45"
                      />
                    </g>
                  </g>

                  {/* Skin-coloured lid parked above the eye; blinking drops it
                      through, clipped to the eye so it reads as a lid. */}
                  <g className="vg-av-lid">
                    <rect
                      x={e.cx - 12}
                      y={e.cy - 24}
                      width="24"
                      height="17"
                      fill="#E7AE84"
                    />
                    <rect
                      x={e.cx - 12}
                      y={e.cy - 8}
                      width="24"
                      height="1.6"
                      fill="#C98A63"
                    />
                  </g>
                </g>

                {/* Lash line and lower lid, outside the clip so they frame it. */}
                <path
                  d={`M${e.cx - 10.5} ${e.cy - 1.5} q10.5 -8 21 0`}
                  fill="none"
                  stroke="#4A3327"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
                <path
                  d={`M${e.cx - 9} ${e.cy + 5} q9 4 18 0`}
                  fill="none"
                  stroke="#C98A63"
                  strokeWidth="1"
                  strokeLinecap="round"
                  opacity="0.8"
                />
              </g>
            ))}

            <path
              d="M60 60v9q0 3-3.5 3.5"
              fill="none"
              stroke="#C98A63"
              strokeWidth="2"
              strokeLinecap="round"
            />

            <ellipse cx="38" cy="70" rx="6" ry="3.5" fill="#E08A72" opacity="0.28" />
            <ellipse cx="82" cy="70" rx="6" ry="3.5" fill="#E08A72" opacity="0.28" />

            {/* Relaxed, closed mouth. A smile would editorialise about conduct
                nobody has judged yet; a frown would accuse. */}
            <path
              d="M52 79q8 4 16 0"
              fill="none"
              stroke="#B5705F"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>
        </svg>
      </Box>

      <Text size="1" color={faceVisible === false ? "red" : "gray"}>
        {caption}
      </Text>
    </Flex>
  );
}
