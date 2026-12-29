import { Button, Card, CheckboxGroup, Flex, Grid, RadioCards, SegmentedControl, Text } from "@radix-ui/themes";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/AppShell";
import KindPicture from "../components/interview/KindPicture";
import PageHero from "../components/PageHero";
import { ErrorPanel, LoadingPanel } from "../components/PageState";
import { formatDateTime } from "../lib/format";
import { describeApiError } from "../services/api";
import {
  DIFFICULTIES,
  getInterviewOptions,
  KINDS,
  listInterviews,
  startInterview,
} from "../services/interviews";

const KIND_CARDS = [
  { id: "THEORY", name: "Talk it", text: "Explain how things work" },
  { id: "CODING", name: "Code it", text: "Write code and talk it through" },
  { id: "SYSTEM_DESIGN", name: "Draw it", text: "Sketch a system and defend it" },
];
const LENGTHS = ["3", "5", "8"];

export default function InterviewSetup() {
  const navigate = useNavigate();
  const [options, setOptions] = useState(null);
  const [past, setPast] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [startError, setStartError] = useState("");
  const [starting, setStarting] = useState(false);
  const [kind, setKind] = useState("THEORY");
  const [difficulty, setDifficulty] = useState("EASY");
  const [topics, setTopics] = useState([]);
  const [length, setLength] = useState("5");

  useEffect(() => {
    getInterviewOptions()
      .then((data) => {
        setOptions(data);
        setTopics(data.topics.map((t) => t.id));
      })
      .catch((err) => setLoadError(describeApiError(err, "Refresh the page to try again.")));
    // Past interviews are secondary; failing to list them should not block a new one.
    listInterviews().then(setPast).catch(() => {});
  }, []);

  const available = (options?.counts ?? [])
    .filter((c) => c.kind === kind && c.difficulty === difficulty && topics.includes(c.topic))
    .reduce((sum, c) => sum + c.count, 0);
  const asked = Math.min(available, Number(length));

  async function handleStart() {
    setStarting(true);
    setStartError("");
    try {
      const interview = await startInterview({ kind, difficulty, topics, count: Number(length) });
      navigate(`/interviews/${interview.id}`, { state: { fresh: true } });
    } catch (err) {
      setStartError(describeApiError(err, "Please try again in a moment."));
      setStarting(false);
    }
  }

  return (
    <AppShell
      hero={
        <PageHero title="What shall we practise?" mood={starting ? "think" : "rest"}>
          <p>
            OvynAI asks out loud and listens. If your answer leaves something out, it asks about it.
            You get a written report at the end.
          </p>
        </PageHero>
      }
    >
      {loadError && <ErrorPanel title="We couldn’t load the questions" message={loadError} />}
      {!loadError && !options && <LoadingPanel label="Getting the questions" />}

      {options && (
        <Card size="4">
          <Flex direction="column" gap="6">
            <div>
              <Label id="kind-label">How do you want to answer?</Label>
              <RadioCards.Root
                value={kind}
                onValueChange={setKind}
                columns={{ initial: "1", sm: "3" }}
                gap="3"
                aria-labelledby="kind-label"
              >
                {KIND_CARDS.map((card) => (
                  <RadioCards.Item key={card.id} value={card.id} className="iv-kind">
                    <KindPicture key={String(kind === card.id)} kind={card.id} />
                    <span>
                      <strong>{card.name}</strong>
                      {card.text}
                    </span>
                  </RadioCards.Item>
                ))}
              </RadioCards.Root>
            </div>

            <Grid columns={{ initial: "1", sm: "2" }} gap="5">
              <div>
                <Label id="difficulty-label">How hard?</Label>
                <SegmentedControl.Root
                  size="3"
                  value={difficulty}
                  onValueChange={setDifficulty}
                  aria-labelledby="difficulty-label"
                >
                  {Object.entries(DIFFICULTIES).map(([id, label]) => (
                    <SegmentedControl.Item key={id} value={id}>
                      {label}
                    </SegmentedControl.Item>
                  ))}
                </SegmentedControl.Root>
              </div>
              <div>
                <Label id="length-label">How many questions?</Label>
                <SegmentedControl.Root
                  size="3"
                  value={length}
                  onValueChange={setLength}
                  aria-labelledby="length-label"
                >
                  {LENGTHS.map((n) => (
                    <SegmentedControl.Item key={n} value={n}>
                      {n}
                    </SegmentedControl.Item>
                  ))}
                </SegmentedControl.Root>
              </div>
            </Grid>

            <div>
              <Label id="topics-label">About what?</Label>
              <CheckboxGroup.Root
                size="3"
                value={topics}
                onValueChange={setTopics}
                aria-labelledby="topics-label"
              >
                <Flex gap="3" wrap="wrap">
                  {options.topics.map((t) => (
                    <CheckboxGroup.Item key={t.id} value={t.id} className="iv-topic">
                      {t.label}
                    </CheckboxGroup.Item>
                  ))}
                </Flex>
              </CheckboxGroup.Root>
            </div>

            {startError && <ErrorPanel title="The interview didn’t start" message={startError} />}

            <Flex align="center" gap="5" wrap="wrap">
              <Button
                size="3"
                className="ov-go"
                onClick={handleStart}
                loading={starting}
                disabled={available === 0}
              >
                Start the interview
              </Button>
              <Text style={{ flex: "1 1 16rem" }}>
                {available === 0
                  ? "Pick at least one topic."
                  : `${asked} ${asked === 1 ? "question" : "questions"}, picked at random from ${available}. `}
                {available > 0 &&
                  (kind === "THEORY"
                    ? "Your microphone comes on after each one."
                    : "Your microphone stays on while you work.")}
              </Text>
            </Flex>
          </Flex>
        </Card>
      )}

      {options && (
        <Text as="p" size="2" color="gray" style={{ margin: "18px 4px 0", maxWidth: "72ch" }}>
          Your interviewer is an AI. LiveKit carries your voice, Deepgram turns it into text, and
          OpenAI or Groq reads your answers. We keep the text and never the sound.
        </Text>
      )}

      {past.length > 0 && (
        <section style={{ marginTop: 44 }}>
          <h2 className="ov-title" style={{ marginBottom: 16 }}>
            Your interviews so far
          </h2>
          <Card size="2" className="iv-past">
            {past.map((interview) => (
              <PastInterview key={interview.id} interview={interview} navigate={navigate} />
            ))}
          </Card>
        </section>
      )}
    </AppShell>
  );
}

function Label({ id, children }) {
  return (
    <h2 className="ov-title" data-size="s" id={id} style={{ marginBottom: 14 }}>
      {children}
    </h2>
  );
}

function PastInterview({ interview, navigate }) {
  const active = interview.status === "ACTIVE";
  const count = interview.question_count;
  return (
    <div className="iv-past-row">
      <span className="iv-past-score vg-num" data-none={interview.score === null}>
        {interview.score ?? "–"}
      </span>
      <div style={{ flex: "1 1 12rem" }}>
        <Text as="div" size="3" weight="medium">
          {KINDS[interview.kind]}, {DIFFICULTIES[interview.difficulty].toLowerCase()}
        </Text>
        <Text as="div" color="gray">
          {formatDateTime(interview.started_at)}, {count} {count === 1 ? "question" : "questions"}
          {active && ". Not finished yet"}
        </Text>
      </div>
      <Button
        variant={active ? "solid" : "soft"}
        onClick={() => navigate(`/interviews/${interview.id}${active ? "" : "/report"}`)}
      >
        {active ? "Carry on" : "Read report"}
      </Button>
    </div>
  );
}
