import { ActivityLogIcon, ArrowRightIcon, CheckCircledIcon } from "@radix-ui/react-icons";
import { Badge, Box, Button, Card, Flex, Separator, Text } from "@radix-ui/themes";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FocusLayout } from "../components/AppShell";
import { ErrorPanel, LoadingPanel } from "../components/PageState";
import { statusLabel, statusTone } from "../lib/format";
import { getResult } from "../services/exams";

export default function ExamResult() {
  const { sessionId } = useParams();
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getResult(sessionId)
      .then(setResult)
      .catch(() => setError("Could not load the result."));
  }, [sessionId]);

  if (error) {
    return (
      <FocusLayout>
        <Box width="100%">
          <ErrorPanel title="Result unavailable" message={error} />
        </Box>
      </FocusLayout>
    );
  }

  if (!result) {
    return (
      <FocusLayout>
        <Box width="100%">
          <LoadingPanel label="Loading your result" lines={3} />
        </Box>
      </FocusLayout>
    );
  }

  const pending = result.marks == null;

  return (
    <FocusLayout width="440px">
      <Card size="4" style={{ width: "100%" }}>
        <Flex direction="column" gap="4">
          <Flex direction="column" align="center" gap="2">
            <Box style={{ color: "var(--jade-11)", display: "flex" }}>
              <CheckCircledIcon width="28" height="28" />
            </Box>
            <Text as="div" size="5" weight="bold" align="center">
              Exam submitted
            </Text>
            <Text size="2" color="gray" align="center">
              {result.exam.title}
            </Text>
          </Flex>

          <Separator size="4" />

          <Flex justify="between" align="center">
            <Text size="2" color="gray">
              Status
            </Text>
            <Badge color={statusTone(result.status)} variant="soft" size="2">
              {statusLabel(result.status)}
            </Badge>
          </Flex>

          <Flex justify="between" align="center">
            <Text size="2" color="gray">
              Score
            </Text>
            {pending ? (
              <Text size="2" color="gray">
                Awaiting release
              </Text>
            ) : (
              <Text size="6" weight="bold" className="vg-num">
                {result.marks}
              </Text>
            )}
          </Flex>

          {pending && (
            <Text size="1" color="gray">
              Your institution releases marks separately. Nothing further is
              needed from you.
            </Text>
          )}

          <Separator size="4" />

          {/* Surfaced as a real action, not a footnote link. A student has a
              48-hour window to reply to anything that was flagged, and that
              only works if they know the report exists. */}
          <Button asChild variant="soft" size="3">
            <Link to={`/exam/session/${sessionId}/integrity-report`}>
              <ActivityLogIcon />
              See what was flagged
              <ArrowRightIcon />
            </Link>
          </Button>

          <Button asChild variant="ghost" size="2" color="gray">
            <Link to="/student">Back to your exams</Link>
          </Button>
        </Flex>
      </Card>
    </FocusLayout>
  );
}
