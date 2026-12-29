import { ArrowLeftIcon, ArrowRightIcon } from "@radix-ui/react-icons";
import { Text } from "@radix-ui/themes";
import { OverlayShell, OverlayTitle } from "./CalibrationOverlay";
import Face from "./Face";

const ARROWS = { LEFT: ArrowLeftIcon, RIGHT: ArrowRightIcon };

/** Interrupts someone mid-question, so the order is arrows first, words second. */
export default function LivenessChallengeOverlay({ sequence, result }) {
  if (result == null) {
    return (
      <OverlayShell title="Turn your head">
        <OverlayTitle>Quick check that it’s still you</OverlayTitle>
        <Text as="p">Turn your head in this order and hold each one for a moment. Your answers are safe.</Text>
        <div className="vg-turns" role="img" aria-label={sequence.map((d) => d.toLowerCase()).join(", then ")}>
          {sequence.map((dir, i) => {
            const Arrow = ARROWS[dir];
            return (
              <span key={`${dir}-${i}`} style={{ animationDelay: `${i * 0.15}s` }}>
                <Arrow width="32" height="32" />
              </span>
            );
          })}
        </div>
      </OverlayShell>
    );
  }
  if (result) {
    return (
      <OverlayShell title="Thanks, that's you">
        <Face mood="happy" />
        <OverlayTitle>Thanks, that’s you</OverlayTitle>
        <Text as="p">Back to your exam.</Text>
      </OverlayShell>
    );
  }
  return (
    <OverlayShell title="We didn't catch that">
      <Face mood="rest" />
      <OverlayTitle>We didn’t catch that</OverlayTitle>
      <Text as="p">
        Carry on with your exam. Your proctor will see that this check didn’t work, and you can
        explain it afterwards.
      </Text>
    </OverlayShell>
  );
}
