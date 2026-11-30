import { Box, Flex, Text } from "@radix-ui/themes";

/**
 * The student's reassurance panel, not a warning panel: when all three are
 * green there is nothing to think about, and when one drops the student
 * learns it from here rather than from a score they never see.
 */
function Row({ ok, label, okHint, badHint }) {
  return (
    <Flex align="center" gap="2">
      <Box
        className="vg-pulse"
        data-live={ok}
        style={{ color: ok ? "var(--jade-9)" : "var(--red-9)" }}
        aria-hidden="true"
      />
      <Text size="1" color="gray">
        {label}
        {" — "}
        <Text as="span" size="1" color={ok ? "jade" : "red"} weight="medium">
          {ok ? okHint : badHint}
        </Text>
      </Text>
    </Flex>
  );
}

export default function StatusIndicators({ camera, microphone, connected }) {
  return (
    <Flex direction="column" gap="2" role="status">
      <Row ok={camera === "OK"} label="Camera" okHint="on" badHint="not detected" />
      <Row ok={microphone === "OK"} label="Microphone" okHint="on" badHint="not detected" />
      <Row ok={connected} label="Proctoring" okHint="live" badHint="reconnecting" />
    </Flex>
  );
}
