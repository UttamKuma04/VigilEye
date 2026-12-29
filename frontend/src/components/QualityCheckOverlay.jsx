import { Button, Text } from "@radix-ui/themes";
import { OverlayShell, OverlayTitle } from "./CalibrationOverlay";
import Face from "./Face";

/**
 * Camera problems are usually fixed in ten seconds, so each one is worded as
 * the fix, and nobody is kept out of an exam over bad lighting.
 */
export default function QualityCheckOverlay({ checking, result, onContinue }) {
  if (checking) {
    return (
      <OverlayShell title="Checking your camera">
        <Face mood="think" />
        <OverlayTitle>Checking your camera</OverlayTitle>
        <Text as="p">Sit the way you will during the exam.</Text>
      </OverlayShell>
    );
  }
  if (!result) return null;
  if (result.passed) {
    return (
      <OverlayShell title="We can see you clearly">
        <Face mood="happy" />
        <OverlayTitle>We can see you clearly</OverlayTitle>
        <Text as="p">One more short step, then your exam.</Text>
        <Button size="3" onClick={onContinue}>
          Continue
        </Button>
      </OverlayShell>
    );
  }
  return (
    <OverlayShell title="Your camera could be better" width="500px">
      <OverlayTitle>Your camera could be better</OverlayTitle>
      <Text as="p">Fixing this now makes it less likely that something harmless gets flagged.</Text>
      <ul className="ov-list" style={{ marginTop: 20, textAlign: "left" }}>
        {result.issues.map((issue) => (
          <li key={issue.check}>{issue.message}</li>
        ))}
      </ul>
      <Button size="3" onClick={onContinue}>
        Continue anyway
      </Button>
    </OverlayShell>
  );
}
