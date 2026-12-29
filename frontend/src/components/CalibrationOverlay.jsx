import { Button, Text } from "@radix-ui/themes";
import Face from "./Face";

/** A full blue screen with one instruction on it, for when the exam must wait. */
export function OverlayShell({ title, children, width = "440px" }) {
  return (
    <div className="vg-overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className="vg-overlay-card" style={{ maxWidth: width }}>
        {children}
      </div>
    </div>
  );
}

export function OverlayTitle({ children }) {
  return <h2 className="ov-title">{children}</h2>;
}

export default function CalibrationOverlay({ error, onRetry }) {
  if (error) {
    return (
      <OverlayShell title="We can't see your face">
        <Face mood="lost" />
        <OverlayTitle>We can’t see your face</OverlayTitle>
        <Text as="p">{error}</Text>
        <Button size="3" onClick={onRetry}>
          Try again
        </Button>
      </OverlayShell>
    );
  }
  return (
    <OverlayShell title="Look at the orange dot">
      <OverlayTitle>Look at the orange dot</OverlayTitle>
      <Text as="p">Keep still for a few seconds. This is how we learn where your screen is.</Text>
      <div className="vg-target">
        <span className="vg-target-ring" />
        <span className="vg-target-ring" />
        <span className="vg-target-ring" />
        <span className="vg-target-core" />
      </div>
    </OverlayShell>
  );
}
