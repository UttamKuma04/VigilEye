import { Flex, Text } from "@radix-ui/themes";
import { RISK_MAX, riskLabel, riskTone } from "../lib/format";

const TICKS = 10;

/**
 * A number alone ("42 · MEDIUM") makes a proctor read and compare every
 * row. Ten rising ticks give the score a silhouette, so an outlier in a
 * column of thirty sessions is found by shape first and confirmed by the
 * digits second.
 */
export default function RiskMeter({ score = 0, level = "NORMAL", showValue = true }) {
  const tone = riskTone(level);
  const safeScore = Math.max(0, Math.round(score || 0));
  const filled = Math.min(TICKS, Math.ceil((safeScore / RISK_MAX) * TICKS));

  return (
    <Flex align="center" gap="2">
      <div
        className="vg-meter"
        style={{ "--tick-color": `var(--${tone}-9)` }}
        role="img"
        aria-label={`Suspicion score ${safeScore} of ${RISK_MAX} — ${riskLabel(level)} risk`}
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
        <Text className="vg-num" size="2" weight="bold" color={tone}>
          {safeScore}
        </Text>
      )}
    </Flex>
  );
}
