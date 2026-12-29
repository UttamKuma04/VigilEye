import { Button, Flex, Text } from "@radix-ui/themes";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FocusLayout } from "../components/AppShell";
import { ErrorPanel, LoadingPanel } from "../components/PageState";
import { getResult } from "../services/exams";

const HOW_IT_ENDED = {
  AUTO_SUBMITTED: "The time ran out, so we handed it in for you. Every answer you picked was saved.",
  TERMINATED: "Your proctor ended this exam early.",
};

export default function ExamResult() {
  const { sessionId } = useParams();
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getResult(sessionId)
      .then(setResult)
      .catch(() => setError("Go back to your exams and try again."));
  }, [sessionId]);

  if (!result) {
    return (
      <FocusLayout line="One moment." mood="think">
        {error ? (
          <ErrorPanel title="We couldn’t load your result" message={error} />
        ) : (
          <LoadingPanel label="Loading your result" />
        )}
      </FocusLayout>
    );
  }

  return (
    <FocusLayout line="That’s it, you’re done." tone="orange">
      <Flex direction="column" gap="5">
        <div>
          <h1 className="ov-title" data-size="l">
            {result.exam.title}
          </h1>
          <Text as="p" style={{ margin: "10px 0 0" }}>
            {HOW_IT_ENDED[result.status] ?? "Your exam is handed in."}
          </Text>
        </div>

        {result.marks == null ? (
          <Text as="p" className="ov-note" style={{ margin: 0 }}>
            Your school shares marks separately. You don’t need to do anything else.
          </Text>
        ) : (
          <div>
            <Text as="div">Your marks</Text>
            <span className="vg-num" style={{ fontSize: 64, lineHeight: 1.05 }}>
              {result.marks}
            </span>
          </div>
        )}

        {/* A real button: there are only 48 hours to reply to a flag. */}
        <Flex gap="3" wrap="wrap">
          <Button asChild size="3">
            <Link to={`/exam/session/${sessionId}/integrity-report`}>See what was flagged</Link>
          </Button>
          <Button asChild size="3" variant="soft">
            <Link to="/student">Your exams</Link>
          </Button>
        </Flex>
      </Flex>
    </FocusLayout>
  );
}
