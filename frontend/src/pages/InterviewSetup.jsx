import { ArrowRightIcon, CodeIcon, ReaderIcon, Share2Icon } from "@radix-ui/react-icons";
import {
  Badge,
  Box,
  Button,
  Card,
  CheckboxGroup,
  Flex,
  Grid,
  RadioCards,
  SegmentedControl,
  Text,
} from "@radix-ui/themes";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell, { PageHeading } from "../components/AppShell";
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
  { id: "THEORY", icon: <ReaderIcon />, text: "Explain concepts out loud." },
  { id: "CODING", icon: <CodeIcon />, text: "Write code in an editor and talk it through." },
  { id: "SYSTEM_DESIGN", icon: <Share2Icon />, text: "Draw a design on a whiteboard and defend it." },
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
      .catch((err) => setLoadError(describeApiError(err, "Could not load the question bank.")));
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
      setStartError(describeApiError(err, "Could not start the interview."));
      setStarting(false);
    }
  }

  return (
    <AppShell size="3">
      <PageHeading
        title="AI mock interview"
        description="The interviewer reads each question aloud, listens to your answer, and follows up when something is missing. You get a full report at the end."
      />

      {loadError && <ErrorPanel title="Interviews unavailable" message={loadError} />}
      {!loadError && !options && <LoadingPanel label="Loading interview options" />}

      {options && (
        <Card size="3">
          <Flex direction="column" gap="5">
            <Box>
              <Label id="kind-label">Interview type</Label>
              <RadioCards.Root
                value={kind}
                onValueChange={setKind}
                columns={{ initial: "1", sm: "3" }}
                aria-labelledby="kind-label"
              >
                {KIND_CARDS.map((card) => (
                  <RadioCards.Item key={card.id} value={card.id}>
                    <Flex direction="column" gap="1" width="100%">
                      <Flex align="center" gap="2">
                        {card.icon}
                        <Text weight="bold">{KINDS[card.id]}</Text>
                      </Flex>
                      <Text size="2" color="gray">
                        {card.text}
                      </Text>
                    </Flex>
                  </RadioCards.Item>
                ))}
              </RadioCards.Root>
            </Box>

            <Grid columns={{ initial: "1", sm: "2" }} gap="5">
              <Box>
                <Label id="difficulty-label">Difficulty</Label>
                <SegmentedControl.Root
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
              </Box>
              <Box>
                <Label id="length-label">Questions</Label>
                <SegmentedControl.Root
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
              </Box>
            </Grid>

            <Box>
              <Label id="topics-label">Topics</Label>
              <CheckboxGroup.Root
                value={topics}
                onValueChange={setTopics}
                aria-labelledby="topics-label"
              >
                <Flex gap="4" wrap="wrap">
                  {options.topics.map((t) => (
                    <CheckboxGroup.Item key={t.id} value={t.id}>
                      {t.label}
                    </CheckboxGroup.Item>
                  ))}
                </Flex>
              </CheckboxGroup.Root>
            </Box>

            {startError && <ErrorPanel title="Interview not started" message={startError} />}

            <Flex align="center" justify="between" gap="4" wrap="wrap">
              <Text as="p" size="2" color="gray" style={{ margin: 0, flex: "1 1 20rem", maxWidth: "58ch" }}>
                {available === 0
                  ? "Choose at least one topic to continue."
                  : `${asked} random ${asked === 1 ? "question" : "questions"} from ${available} in the bank.`}{" "}
                {kind === "THEORY"
                  ? "Your microphone turns on after each question and off when you stop talking."
                  : "Your microphone turns on after each question and stays on while you work."}{" "}
                Your voice is carried by LiveKit, transcribed by Deepgram, and your answers are
                assessed by OpenAI or Groq. We keep the text, not the audio.
              </Text>
              <Button size="3" onClick={handleStart} loading={starting} disabled={available === 0}>
                Start interview <ArrowRightIcon />
              </Button>
            </Flex>
          </Flex>
        </Card>
      )}

      {past.length > 0 && (
        <Box mt="6">
          <Text as="div" size="3" weight="bold" mb="3">
            Your interviews
          </Text>
          <Flex direction="column" gap="2">
            {past.map((interview) => (
              <PastInterview key={interview.id} interview={interview} navigate={navigate} />
            ))}
          </Flex>
        </Box>
      )}
    </AppShell>
  );
}

function Label({ id, children }) {
  return (
    <Text as="div" id={id} size="2" weight="medium" mb="2">
      {children}
    </Text>
  );
}

function PastInterview({ interview, navigate }) {
  const active = interview.status === "ACTIVE";
  return (
    <Card size="2">
      <Flex align="center" justify="between" gap="3" wrap="wrap">
        <Box>
          <Flex align="center" gap="2">
            <Text size="2" weight="medium">
              {KINDS[interview.kind]}, {DIFFICULTIES[interview.difficulty].toLowerCase()}
            </Text>
            {active && <Badge color="indigo">In progress</Badge>}
          </Flex>
          <Text size="1" color="gray">
            {formatDateTime(interview.started_at)}, {interview.question_count}{" "}
            {interview.question_count === 1 ? "question" : "questions"}
          </Text>
        </Box>
        <Flex align="center" gap="4">
          {interview.score !== null && (
            <Text size="2" className="vg-tnum">
              <strong>{interview.score}</strong> / 100
            </Text>
          )}
          <Button
            size="2"
            variant="soft"
            onClick={() => navigate(`/interviews/${interview.id}${active ? "" : "/report"}`)}
          >
            {active ? "Continue" : "Report"}
          </Button>
        </Flex>
      </Flex>
    </Card>
  );
}
