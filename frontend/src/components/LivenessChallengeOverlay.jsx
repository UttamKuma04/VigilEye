import { ArrowLeftIcon, ArrowRightIcon, CheckCircledIcon } from "@radix-ui/react-icons";
import { Box, Flex, Text } from "@radix-ui/themes";
import { OverlayShell } from "./CalibrationOverlay";

const ARROWS = { LEFT: ArrowLeftIcon, RIGHT: ArrowRightIcon };

/**
 * Mid-exam identity check. The sequence is shown as large ordered arrows
 * rather than the words LEFT / RIGHT, because this interrupts someone
 * mid-question and has to be understood at a glance.
 */
export default function LivenessChallengeOverlay({ sequence, result }) {
  return (
    <OverlayShell width="420px">
      {result == null ? (
        <Flex direction="column" align="center" gap="3">
          <Text as="div" size="3" weight="bold" align="center">
            Quick identity check
          </Text>
          <Text size="2" color="gray" align="center" style={{ maxWidth: "32ch" }}>
            Turn your head in this order, holding each for a moment. Your
            answers and the timer are unaffected.
          </Text>

          <Flex align="center" gap="3" my="2">
            {sequence.map((dir, i) => {
              const Arrow = ARROWS[dir];
              return (
                <Flex key={`${dir}-${i}`} align="center" gap="3">
                  {i > 0 && (
                    <Text size="1" color="gray">
                      then
                    </Text>
                  )}
                  <Flex
                    align="center"
                    justify="center"
                    style={{
                      width: "3rem",
                      height: "3rem",
                      borderRadius: "var(--radius-3)",
                      background: "var(--accent-a3)",
                      color: "var(--accent-11)",
                    }}
                  >
                    <Arrow width="24" height="24" />
                  </Flex>
                </Flex>
              );
            })}
          </Flex>

          <div className="vg-target">
            <span className="vg-target-ring" />
            <span className="vg-target-ring" />
            <span className="vg-target-core" />
          </div>
        </Flex>
      ) : result ? (
        <Flex direction="column" align="center" gap="2">
          <Box style={{ color: "var(--jade-11)", display: "flex" }}>
            <CheckCircledIcon width="24" height="24" />
          </Box>
          <Text as="div" size="3" weight="bold">
            Thanks — that is you
          </Text>
          <Text size="2" color="gray" align="center">
            Back to your exam.
          </Text>
        </Flex>
      ) : (
        <Flex direction="column" align="center" gap="2">
          <Text as="div" size="3" weight="bold" align="center">
            We could not confirm the movement
          </Text>
          <Text size="2" color="gray" align="center" style={{ maxWidth: "36ch" }}>
            This has been noted for your proctor to look at. Carry on with the
            exam — it does not affect your answers, and you can explain it
            afterwards in your report.
          </Text>
        </Flex>
      )}
    </OverlayShell>
  );
}
