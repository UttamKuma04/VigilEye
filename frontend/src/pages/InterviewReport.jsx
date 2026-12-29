import { ArrowRightIcon, CheckIcon, Cross2Icon, FileTextIcon } from "@radix-ui/react-icons";
import { Badge, Box, Button, Card, Flex, Grid, Separator, Text } from "@radix-ui/themes";
import { lazy, Suspense, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AppShell, { BackLink, PageHeading } from "../components/AppShell";
import { Message } from "../components/interview/ChatPanel";
import RichText, { Inline } from "../components/interview/RichText";
import { ErrorPanel, LoadingPanel } from "../components/PageState";
import { formatDateTime } from "../lib/format";
import { describeApiError } from "../services/api";
import { DIFFICULTIES, finishInterview, getInterviewReport, KINDS } from "../services/interviews";

const DesignBoard = lazy(() => import("../components/interview/DesignBoard"));

export default function InterviewReport() {
  const { interviewId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [writing, setWriting] = useState(false);

  useEffect(() => {
    getInterviewReport(interviewId)
      .then(setData)
      .catch((err) => setError(describeApiError(err, "Could not open this report.")));
  }, [interviewId]);

  async function retry() {
    setWriting(true);
    setError("");
    try {
      setData(await finishInterview(interviewId));
    } catch (err) {
      setError(describeApiError(err, "The report could not be written."));
    } finally {
      setWriting(false);
    }
  }

  return (
    <AppShell size="3">
      <BackLink to="/interviews">Interviews</BackLink>
      {!data && !error && <LoadingPanel label="Loading your report" />}
      {error && (
        <Box mb="4">
          <ErrorPanel title="Report problem" message={error} />
        </Box>
      )}
      {data && (
        <>
          <PageHeading
            title="Interview report"
            description={`${KINDS[data.kind]}, ${DIFFICULTIES[data.difficulty].toLowerCase()}. ${formatDateTime(data.started_at)}.`}
            actions={
              <Flex gap="2" className="iv-noprint">
                <Button variant="soft" color="gray" onClick={() => window.print()}>
                  <FileTextIcon /> Print or save PDF
                </Button>
                <Button onClick={() => navigate("/interviews")}>New interview</Button>
              </Flex>
            }
          />
          {data.report ? (
            <Overview data={data} />
          ) : (
            <Card size="3">
              <Flex align="center" justify="between" gap="4" wrap="wrap">
                <Text size="2">
                  Your answers are saved below, but they have not been assessed yet.
                </Text>
                <Button onClick={retry} loading={writing}>
                  Write the report
                </Button>
              </Flex>
            </Card>
          )}
          <Text as="div" size="4" weight="bold" mt="6" mb="3">
            Question by question
          </Text>
          <Flex direction="column" gap="4">
            {data.items.map((item) => (
              <QuestionReport
                key={item.id}
                item={item}
                kind={data.kind}
                messages={data.messages.filter((m) => m.item === item.id)}
              />
            ))}
          </Flex>
        </>
      )}
    </AppShell>
  );
}

function Overview({ data }) {
  const { summary, strengths, improvements } = data.report;
  const unasked = data.question_count - data.items.length;
  return (
    <Card size="3">
      <Flex gap="5" align="start" wrap="wrap">
        {data.score !== null && (
          <Box>
            <Text as="div" size="9" weight="bold" className="vg-tnum">
              {data.score}
            </Text>
            <Text size="2" color="gray">
              out of 100
            </Text>
          </Box>
        )}
        <Box flexGrow="1" style={{ flexBasis: "20rem" }}>
          <Text as="p" size="3" style={{ margin: 0, maxWidth: "65ch" }}>
            <Inline>{summary}</Inline>
          </Text>
          {unasked > 0 && (
            <Text as="p" size="2" color="gray" style={{ margin: "8px 0 0" }}>
              You ended early, so {unasked} of {data.question_count} questions{" "}
              {unasked === 1 ? "was" : "were"} not asked. The score covers only what you were asked.
            </Text>
          )}
        </Box>
      </Flex>
      {(strengths.length > 0 || improvements.length > 0) && (
        <>
          <Separator size="4" my="4" />
          <Grid columns={{ initial: "1", sm: "2" }} gap="5">
            <Points title="What went well" points={strengths} mark="good" />
            <Points title="Work on next" points={improvements} mark="next" />
          </Grid>
        </>
      )}
    </Card>
  );
}

const MARKS = {
  good: { icon: <CheckIcon />, color: "var(--jade-11)" },
  gap: { icon: <Cross2Icon />, color: "var(--red-11)" },
  next: { icon: <ArrowRightIcon />, color: "var(--gray-11)" },
};

function Points({ title, points, mark }) {
  if (points.length === 0) return null;
  return (
    <Box>
      <Text as="div" size="2" weight="bold" mb="2">
        {title}
      </Text>
      <Flex direction="column" gap="2">
        {points.map((point) => (
          <Flex key={point} gap="2" align="start">
            <Box mt="1" style={{ color: MARKS[mark].color }}>
              {MARKS[mark].icon}
            </Box>
            <Text size="2">
              <Inline>{point}</Inline>
            </Text>
          </Flex>
        ))}
      </Flex>
    </Box>
  );
}

const OUTCOMES = { SKIPPED: "Skipped", UNANSWERED: "Not answered" };

function QuestionReport({ item, kind, messages }) {
  const { evaluation } = item;
  return (
    <Card size="3" className="iv-report-item">
      <Flex justify="between" align="start" gap="4" mb="4">
        <Box>
          <Text as="div" size="1" color="gray" mb="1">
            Question {item.order + 1}, {item.topic_label}
          </Text>
          <Text as="div" size="3" weight="bold">
            {item.question.replaceAll("`", "")}
          </Text>
        </Box>
        <Flex direction="column" align="end" gap="1" flexShrink="0">
          {evaluation?.score != null && (
            <Text size="4" weight="bold" className="vg-tnum">
              {evaluation.score}
              <Text size="2" weight="regular" color="gray">
                {" "}
                / 10
              </Text>
            </Text>
          )}
          {OUTCOMES[item.status] && <Badge color="gray">{OUTCOMES[item.status]}</Badge>}
        </Flex>
      </Flex>

      <Section title="Transcript">
        <Flex direction="column" gap="4" className="iv-transcript">
          {messages.map((m) => (
            <Message key={m.id} message={m} />
          ))}
        </Flex>
      </Section>

      {item.workspace && (
        <Section title={kind === "CODING" ? "Your code" : "Your design"}>
          {kind === "CODING" ? (
            <pre className="iv-pre">{item.workspace.code}</pre>
          ) : (
            <Suspense fallback={null}>
              <Box className="iv-report-board">
                <DesignBoard value={item.workspace} readOnly />
              </Box>
            </Suspense>
          )}
        </Section>
      )}

      {evaluation && (
        <>
          {(evaluation.went_well.length > 0 || evaluation.missing.length > 0) && (
            <Section title="Feedback">
              <Grid columns={{ initial: "1", sm: "2" }} gap="4">
                <Points title="You got right" points={evaluation.went_well} mark="good" />
                <Points title="Missing or wrong" points={evaluation.missing} mark="gap" />
              </Grid>
            </Section>
          )}
          <Section title="Model answer">
            <RichText>{evaluation.model_answer}</RichText>
          </Section>
        </>
      )}
    </Card>
  );
}

function Section({ title, children }) {
  return (
    <Box mt="4">
      <Text as="div" size="2" weight="medium" color="gray" mb="2">
        {title}
      </Text>
      {children}
    </Box>
  );
}
