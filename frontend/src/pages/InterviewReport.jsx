import { Button, Card, Flex, Grid, Text } from "@radix-ui/themes";
import { lazy, Suspense, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AppShell, { BackLink } from "../components/AppShell";
import { Message } from "../components/interview/ChatPanel";
import RichText, { Inline } from "../components/interview/RichText";
import PageHero from "../components/PageHero";
import { ErrorPanel, LoadingPanel } from "../components/PageState";
import PenScore from "../components/PenScore";
import { formatDateTime } from "../lib/format";
import { describeApiError } from "../services/api";
import {
  DIFFICULTIES,
  finishInterview,
  getInterviewReport,
  jobName,
  KINDS,
} from "../services/interviews";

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
      .catch((err) => setError(describeApiError(err, "Go back to your interviews and try again.")));
  }, [interviewId]);

  async function retry() {
    setWriting(true);
    setError("");
    try {
      setData(await finishInterview(interviewId));
    } catch (err) {
      setError(describeApiError(err, "We couldn’t write it just now. Try again in a moment."));
    } finally {
      setWriting(false);
    }
  }

  if (!data) {
    return (
      <AppShell size="3">
        <BackLink to="/interviews">Your interviews</BackLink>
        {error ? (
          <ErrorPanel title="We couldn’t open this report" message={error} />
        ) : (
          <LoadingPanel label="Opening your report" />
        )}
      </AppShell>
    );
  }

  const { report } = data;
  const job = jobName(data);
  const minutesUsed = Math.round((new Date(data.ended_at) - new Date(data.started_at)) / 60_000);
  // An interview wraps up by itself in its last five minutes; before that they chose to stop.
  const stoppedEarly = data.duration_minutes - minutesUsed > 5;

  return (
    <AppShell
      size="3"
      hero={
        <PageHero
          tone="orange"
          title="Here’s how it went"
          back={<BackLink to="/interviews">Your interviews</BackLink>}
          aside={data.score !== null && <PenScore value={data.score} outOf={100} big />}
        >
          <p>
            {job && (
              <>
                {job}
                <br />
              </>
            )}
            {KINDS[data.kind]}, {DIFFICULTIES[data.difficulty].toLowerCase()},{" "}
            {formatDateTime(data.started_at)}
            {data.duration_minutes && `, ${data.duration_minutes} minutes`}
          </p>
        </PageHero>
      }
    >
      <Flex direction="column" gap="5">
        {error && <ErrorPanel title="No report yet" message={error} />}
        {report ? (
          <Card size="4">
            <Text as="p" size="4" className="iv-summary">
              <Inline>{report.summary}</Inline>
            </Text>
            {stoppedEarly && (
              <Text as="p" style={{ margin: "12px 0 0" }}>
                You stopped with {data.duration_minutes - minutesUsed} of your{" "}
                {data.duration_minutes} minutes left. Your score only covers what you were asked.
              </Text>
            )}
            <Grid columns={{ initial: "1", sm: "2" }} gap="6" mt="5">
              <Points title="What went well" points={report.strengths} />
              <Points title="Practise next" points={report.improvements} gap />
            </Grid>
          </Card>
        ) : (
          <Card size="4">
            <Flex align="center" justify="between" gap="4" wrap="wrap">
              <Text size="3">Your answers are safe below. They just haven’t been marked yet.</Text>
              <Button size="3" onClick={retry} loading={writing}>
                Write my report
              </Button>
            </Flex>
          </Card>
        )}

        <Flex gap="3" wrap="wrap" className="iv-noprint">
          <Button size="3" onClick={() => navigate("/interviews", { state: { job: data } })}>
            Practise again
          </Button>
          <Button size="3" variant="soft" onClick={() => window.print()}>
            Print or save as PDF
          </Button>
        </Flex>

        <h2 className="ov-title" data-size="l" style={{ marginTop: 20 }}>
          Question by question
        </h2>
        {data.items.map((item) => (
          <QuestionReport
            key={item.id}
            item={item}
            kind={data.kind}
            messages={data.messages.filter((m) => m.item === item.id)}
          />
        ))}
      </Flex>
    </AppShell>
  );
}

function Points({ title, points, gap = false }) {
  if (points.length === 0) return null;
  return (
    <div>
      <h3 className="ov-title" data-size="s">
        <span className="iv-pen" data-gap={gap}>
          {title}
        </span>
      </h3>
      <ul className="ov-list" style={{ marginTop: 14 }}>
        {points.map((point) => (
          <li key={point}>
            <Inline>{point}</Inline>
          </li>
        ))}
      </ul>
    </div>
  );
}

const OUTCOMES = { SKIPPED: "You skipped this one", UNANSWERED: "You didn’t answer this one" };

function QuestionReport({ item, kind, messages }) {
  const { evaluation } = item;
  return (
    <Card size="4" className="iv-report-item">
      <Flex justify="between" align="start" gap="4" mb="4">
        <div>
          <Text as="div" mb="1">
            Question {item.order + 1}, {item.topic_label}
          </Text>
          <h3 className="ov-title">{item.question.replaceAll("`", "")}</h3>
          {OUTCOMES[item.status] && (
            <Text as="div" mt="2" weight="medium">
              {OUTCOMES[item.status]}
            </Text>
          )}
        </div>
        {evaluation?.score != null && <PenScore value={evaluation.score} outOf={10} />}
      </Flex>

      {evaluation && (evaluation.went_well.length > 0 || evaluation.missing.length > 0) && (
        <Grid columns={{ initial: "1", sm: "2" }} gap="5" mb="5">
          <Points title="You got right" points={evaluation.went_well} />
          <Points title="Missing or wrong" points={evaluation.missing} gap />
        </Grid>
      )}

      {evaluation && (
        <Section title="A good answer">
          <RichText>{evaluation.model_answer}</RichText>
        </Section>
      )}

      {item.workspace && (
        <Section title={kind === "CODING" ? "Your code" : "Your drawing"}>
          {kind === "CODING" ? (
            <pre className="iv-pre">{item.workspace.code}</pre>
          ) : (
            <Suspense fallback={null}>
              <div className="iv-report-board">
                <DesignBoard value={item.workspace} readOnly />
              </div>
            </Suspense>
          )}
        </Section>
      )}

      <Section title="What was said">
        <div className="iv-transcript">
          {messages.map((m) => (
            <Message key={m.id} message={m} />
          ))}
        </div>
      </Section>
    </Card>
  );
}

function Section({ title, children }) {
  return (
    <section style={{ marginTop: 26 }}>
      <h4 className="ov-title" data-size="s" style={{ marginBottom: 12 }}>
        {title}
      </h4>
      {children}
    </section>
  );
}
