import { Flex, RadioCards, Text } from "@radix-ui/themes";

const OPTIONS = ["A", "B", "C", "D"];

/** The whole row is the target, so a near miss still picks the answer. */
export default function QuestionCard({ question, index, total, selected, onSelect }) {
  return (
    <section className="ex-question" key={question.id} data-turn>
      <Text weight="medium" className="vg-tnum">
        Question {index + 1} of {total}
      </Text>
      <h2 id="exam-question">{question.text}</h2>
      <RadioCards.Root
        value={selected ?? ""}
        onValueChange={onSelect}
        columns="1"
        gap="2"
        size="2"
        aria-labelledby="exam-question"
      >
        {OPTIONS.map((letter) => (
          <RadioCards.Item key={letter} value={letter} className="ex-option">
            <span className="ex-letter">{letter}</span>
            <Text size="3" style={{ lineHeight: 1.45 }}>
              {question[`option_${letter.toLowerCase()}`]}
            </Text>
          </RadioCards.Item>
        ))}
      </RadioCards.Root>
    </section>
  );
}

/** Every question by number, so checking for a missed one takes one look. */
export function QuestionRail({ total, index, isAnswered, onJump }) {
  const numbers = Array.from({ length: total }, (_, i) => i);
  return (
    <Flex direction="column" gap="3">
      <Text className="vg-tnum">
        {numbers.filter(isAnswered).length} of {total} answered
      </Text>
      <div className="vg-rail">
        {numbers.map((i) => (
          <button
            key={i}
            type="button"
            className="vg-rail-step"
            data-answered={isAnswered(i)}
            onClick={() => onJump(i)}
            aria-label={`Question ${i + 1}, ${isAnswered(i) ? "answered" : "not answered"}`}
            aria-current={i === index ? "true" : undefined}
          >
            {i + 1}
          </button>
        ))}
      </div>
    </Flex>
  );
}
