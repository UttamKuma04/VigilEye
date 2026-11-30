import { Box, Flex, Text } from "@radix-ui/themes";

/**
 * The student's reassurance panel, not a warning panel: when everything is
 * green there is nothing to think about, and when something drops the student
 * learns it from here rather than from a score they never see.
 */
function Row({ state, label, okHint, badHint, unknownHint }) {
  // Three states, not two. "Not checked yet" shown as a red light would tell
  // students their camera is broken during the seconds before the first frame
  // has even been analysed.
  const tone =
    state === true ? "var(--jade-9)" : state === false ? "var(--red-9)" : "var(--gray-8)";
  const hint = state === true ? okHint : state === false ? badHint : unknownHint;
  const color = state === true ? "jade" : state === false ? "red" : "gray";

  return (
    <Flex align="center" gap="2">
      <Box
        className="vg-pulse"
        data-live={state === true}
        style={{ color: tone }}
        aria-hidden="true"
      />
      <Text size="1" color="gray">
        {label}
        {" — "}
        <Text as="span" size="1" color={color} weight="medium">
          {hint}
        </Text>
      </Text>
    </Flex>
  );
}

export default function StatusIndicators({ camera, microphone, connected, faceVisible }) {
  return (
    <Flex direction="column" gap="2" role="status">
      <Row
        state={camera === "OK"}
        label="Camera"
        okHint="on"
        badHint="not detected"
        unknownHint="checking"
      />
      <Row
        state={microphone === "OK"}
        label="Microphone"
        okHint="on"
        badHint="not detected"
        unknownHint="checking"
      />
      {/* The server has always reported this; it was just never shown. Seeing
          it live is what lets a student stay in frame instead of finding out
          from a flag on their report afterwards. */}
      <Row
        state={faceVisible}
        label="You're in frame"
        okHint="yes"
        badHint="step back into view"
        unknownHint="checking"
      />
      <Row
        state={connected}
        label="Proctoring"
        okHint="live"
        badHint="reconnecting"
        unknownHint="connecting"
      />
    </Flex>
  );
}
