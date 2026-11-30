import { Badge, Flex, Text } from "@radix-ui/themes";
import { riskLabel, riskTone, riskVariant } from "../lib/format";

/**
 * The headline form of the score, for a single session a proctor is
 * already looking at. In lists use RiskMeter instead — there the shape
 * matters more than the digits.
 */
export default function SuspicionScore({ score, level, size = "md" }) {
  const tone = riskTone(level);
  return (
    <Flex align="center" gap="2">
      <Text
        className="vg-num"
        size={size === "lg" ? "7" : "3"}
        weight="bold"
        color={tone}
      >
        {score}
      </Text>
      <Badge color={tone} variant={riskVariant(level)} size={size === "lg" ? "2" : "1"}>
        {riskLabel(level)}
      </Badge>
    </Flex>
  );
}
