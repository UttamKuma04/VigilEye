import { ExclamationTriangleIcon } from "@radix-ui/react-icons";
import { Box, Flex, Text } from "@radix-ui/themes";

/**
 * Renders nothing while everything is working.
 *
 * The previous panel listed Camera/Microphone/Proctoring permanently, which
 * meant four lines of "on" that earned their space only in the rare moment
 * one of them said otherwise. Permanent green is noise; a student stops
 * reading it within a minute.
 *
 * It cannot simply be deleted, though: the server sends its device warning
 * once, on the transition, and warnings expire from the banner after a few
 * seconds. Without something persistent here, a camera that stays dead would
 * be silently un-signalled for the rest of the exam.
 */
export default function StatusAlerts({ camera, microphone, connected }) {
  const problems = [];
  if (camera && camera !== "OK") problems.push("Camera feed not reaching us");
  if (microphone && microphone !== "OK") problems.push("No audio reaching us");
  if (connected === false) problems.push("Reconnecting to proctoring");

  if (problems.length === 0) return null;

  return (
    <Flex
      direction="column"
      gap="1"
      p="2"
      style={{
        borderRadius: "var(--radius-2)",
        background: "var(--amber-a3)",
      }}
      role="status"
    >
      {problems.map((text) => (
        <Flex key={text} align="center" gap="2">
          <Box flexShrink="0" style={{ color: "var(--amber-11)", display: "flex" }}>
            <ExclamationTriangleIcon width="13" height="13" />
          </Box>
          <Text size="1" style={{ color: "var(--amber-12)" }}>
            {text}
          </Text>
        </Flex>
      ))}
    </Flex>
  );
}
