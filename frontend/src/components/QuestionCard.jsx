import { Box, Card, Flex, RadioCards, Text } from "@radix-ui/themes";

const OPTIONS = ["A", "B", "C", "D"];

/**
 * Options are cards with a whole-row hit area rather than a radio dot and
 * a label. Under exam pressure a near-miss click that silently selects
 * nothing is the worst possible outcome, and RadioCards also brings arrow
 * key navigation for free.
 */
export default function QuestionCard({ question, index, total, selected, onSelect }) {
  return (
    <Card size="4" style={{ flex: 1, minWidth: 0 }}>
      <Flex align="center" justify="between" gap="3" mb="3">
        <Text
          size="1"
          color="gray"
          weight="medium"
          style={{ letterSpacing: "0.08em", textTransform: "uppercase" }}
        >
          Question <span className="vg-tnum">{index + 1}</span> of{" "}
          <span className="vg-tnum">{total}</span>
        </Text>
        {!selected && (
          <Text size="1" color="amber" weight="medium">
            Not answered
          </Text>
        )}
      </Flex>

      <Text
        as="p"
        size="4"
        mb="4"
        style={{ margin: "0 0 20px", lineHeight: 1.55, maxWidth: "68ch" }}
      >
        {question.text}
      </Text>

      <RadioCards.Root
        value={selected ?? ""}
        onValueChange={onSelect}
        columns="1"
        gap="2"
        size="2"
      >
        {OPTIONS.map((letter) => (
          <RadioCards.Item key={letter} value={letter} style={{ textAlign: "left" }}>
            <Flex gap="3" align="center" width="100%">
              <Flex
                align="center"
                justify="center"
                flexShrink="0"
                style={{
                  width: "1.5rem",
                  height: "1.5rem",
                  borderRadius: "var(--radius-2)",
                  background: selected === letter ? "var(--accent-9)" : "var(--gray-a3)",
                  color: selected === letter ? "var(--accent-contrast)" : "var(--gray-11)",
                  fontSize: "0.75rem",
                  fontWeight: 600,
                }}
              >
                {letter}
              </Flex>
              <Text size="3" style={{ lineHeight: 1.45 }}>
                {question[`option_${letter.toLowerCase()}`]}
              </Text>
            </Flex>
          </RadioCards.Item>
        ))}
      </RadioCards.Root>
    </Card>
  );
}

/**
 * Direct access to every question, with answered ones filled in. Replaces
 * blind Previous/Next paging — a student checking "did I miss one?" should
 * not have to click through the whole paper to find out.
 */
export function QuestionRail({ total, index, isAnswered, onJump }) {
  return (
    <Box>
      <Flex justify="between" align="center" mb="2">
        <Text size="1" color="gray">
          Progress
        </Text>
        <Text size="1" color="gray" className="vg-tnum">
          {Array.from({ length: total }).filter((_, i) => isAnswered(i)).length} of {total} answered
        </Text>
      </Flex>
      <div className="vg-rail">
        {Array.from({ length: total }).map((_, i) => (
          <button
            key={i}
            type="button"
            className="vg-rail-step"
            data-state={i === index ? "current" : isAnswered(i) ? "answered" : "empty"}
            onClick={() => onJump(i)}
            aria-label={`Question ${i + 1}${isAnswered(i) ? ", answered" : ", not answered"}${
              i === index ? ", current" : ""
            }`}
            aria-current={i === index ? "true" : undefined}
          />
        ))}
      </div>
    </Box>
  );
}
