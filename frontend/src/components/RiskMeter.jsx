import { Flex, Text } from "@radix-ui/themes";
import { RISK_MAX, riskColorVar, riskLabel } from "../lib/format";

const TICKS = 10;

export default function RiskMeter({ score = 0, level = "NORMAL", showValue = true }) {
  const safeScore = Math.max(0, Math.round(score || 0));
  const filled = Math.min(TICKS, Math.ceil((safeScore / RISK_MAX) * TICKS));

  return (
    <Flex align="center" gap="3">
      <div
        className="vg-meter"
        style={{ "--tick-color": riskColorVar(level) }}
        role="img"
        aria-label={`Score ${safeScore} of ${RISK_MAX}, ${riskLabel(level).toLowerCase()}`}
      >
        {Array.from({ length: TICKS }).map((_, i) => (
          <span
            key={i}
            className="vg-meter-tick"
            data-on={i < filled}
            style={{ height: `${38 + i * 6.9}%` }}
          />
        ))}
      </div>
      {showValue && (
        <Text className="vg-num" size="4">
          {safeScore}
        </Text>
      )}
    </Flex>
  );
}
