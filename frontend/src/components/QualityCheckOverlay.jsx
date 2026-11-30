import { CheckCircledIcon } from "@radix-ui/react-icons";
import { Box, Button, Flex, Spinner, Text } from "@radix-ui/themes";
import { OverlayShell } from "./CalibrationOverlay";

/**
 * Camera problems are nearly always fixable in ten seconds — move a lamp,
 * close a blind — so each issue is phrased as the fix rather than as a
 * fault, and the student can continue regardless. Blocking someone out of
 * an exam over backlighting would be worse than a few noisy frames.
 */
export default function QualityCheckOverlay({ checking, result, onContinue }) {
  return (
    <OverlayShell width="440px">
      {checking && (
        <Flex direction="column" align="center" gap="3" py="2">
          <Spinner size="3" />
          <Text as="div" size="3" weight="bold">
            Checking your camera
          </Text>
          <Text size="2" color="gray" align="center">
            Looking at lighting, sharpness and framing.
          </Text>
        </Flex>
      )}

      {!checking && result && (
        <Flex direction="column" gap="4">
          {result.passed ? (
            <Flex direction="column" align="center" gap="2">
              <Box style={{ color: "var(--jade-11)", display: "flex" }}>
                <CheckCircledIcon width="24" height="24" />
              </Box>
              <Text as="div" size="3" weight="bold">
                Your camera looks good
              </Text>
              <Text size="2" color="gray" align="center">
                Nothing to adjust. You can start the exam.
              </Text>
            </Flex>
          ) : (
            <Box>
              <Text as="div" size="3" weight="bold" mb="1">
                A few things worth fixing
              </Text>
              <Text as="p" size="2" color="gray" style={{ margin: "0 0 14px" }}>
                You can continue either way — these just make it less likely
                that something harmless gets flagged.
              </Text>
              <Flex direction="column" gap="2">
                {result.issues.map((issue) => (
                  <Flex
                    key={issue.check}
                    gap="2"
                    align="start"
                    p="2"
                    style={{
                      borderRadius: "var(--radius-2)",
                      background: "var(--amber-a3)",
                    }}
                  >
                    <Box
                      flexShrink="0"
                      mt="1"
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: "50%",
                        background: "var(--amber-9)",
                      }}
                    />
                    <Text size="2" style={{ color: "var(--amber-12)" }}>
                      {issue.message}
                    </Text>
                  </Flex>
                ))}
              </Flex>
            </Box>
          )}

          <Button size="3" onClick={onContinue}>
            {result.passed ? "Continue" : "Continue anyway"}
          </Button>
        </Flex>
      )}
    </OverlayShell>
  );
}
