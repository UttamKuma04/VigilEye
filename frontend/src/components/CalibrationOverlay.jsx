import { ExclamationTriangleIcon } from "@radix-ui/react-icons";
import { Box, Button, Card, Flex, Text, Theme } from "@radix-ui/themes";

/**
 * Overlays run dark even on the light student pages. A blocking moment
 * should feel like the lights going down on everything except the one
 * instruction, and that is hard to achieve on a bright field.
 */
export function OverlayShell({ children, width = "400px" }) {
  return (
    <Theme
      appearance="dark"
      className="vg-overlay"
      role="dialog"
      aria-modal="true"
    >
      <Card size="4" style={{ width: "100%", maxWidth: width }}>
        {children}
      </Card>
    </Theme>
  );
}

export default function CalibrationOverlay({ error, onRetry }) {
  return (
    <OverlayShell>
      {error ? (
        <Flex direction="column" align="center" gap="3">
          <Box style={{ color: "var(--red-11)", display: "flex" }}>
            <ExclamationTriangleIcon width="22" height="22" />
          </Box>
          <Text as="div" size="3" weight="bold" align="center">
            We could not see your face
          </Text>
          <Text size="2" color="gray" align="center">
            {error}
          </Text>
          <Button onClick={onRetry} mt="1">
            Try calibration again
          </Button>
        </Flex>
      ) : (
        <Flex direction="column" align="center" gap="2">
          <Text as="div" size="3" weight="bold" align="center">
            Calibrating your gaze
          </Text>
          <Text size="2" color="gray" align="center" style={{ maxWidth: "34ch" }}>
            Look at the centre of the dot and hold still. This takes a few
            seconds and teaches us where your screen is.
          </Text>
          <div className="vg-target">
            <span className="vg-target-ring" />
            <span className="vg-target-ring" />
            <span className="vg-target-ring" />
            <span className="vg-target-core" />
          </div>
        </Flex>
      )}
    </OverlayShell>
  );
}
