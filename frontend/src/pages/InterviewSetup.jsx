import {
  Button,
  Card,
  CheckboxGroup,
  Flex,
  Grid,
  RadioCards,
  SegmentedControl,
  Text,
  TextArea,
} from "@radix-ui/themes";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import AppShell from "../components/AppShell";
import Field, { FieldLabel } from "../components/Field";
import KindPicture from "../components/interview/KindPicture";
import PageHero from "../components/PageHero";
import { ErrorPanel, LoadingPanel } from "../components/PageState";
import { formatDateTime } from "../lib/format";
import { describeApiError } from "../services/api";
import {
  DIFFICULTIES,
  getInterviewOptions,
  jobName,
  KINDS,
  listInterviews,
  startInterview,
} from "../services/interviews";

const KIND_CARDS = [
  { id: "THEORY", name: "Talk it", text: "Theory. Explain how things work" },
  { id: "CODING", name: "Code it", text: "Coding. Write it and talk it through" },
  { id: "SYSTEM_DESIGN", name: "Draw it", text: "System design. Sketch it and defend it" },
];
const LENGTHS = ["30", "45", "60"];
const JOB_ANSWERS = [
  { id: "yes", name: "Yes, I do", text: "We’ll ask about that job" },
  { id: "no", name: "No, just practising", text: "We’ll pick questions at random" },
];

export default function InterviewSetup() {
  const navigate = useNavigate();
  // "Practise again" on a report brings the job from last time along.
  const lastJob = useLocation().state?.job;
  const [hasJob, setHasJob] = useState(() => {
    if (!lastJob) return "";
    return jobName(lastJob) || lastJob.job_description ? "yes" : "no";
  });
  const [jobTitle, setJobTitle] = useState(lastJob?.job_title ?? "");
  const [company, setCompany] = useState(lastJob?.company ?? "");
  const [jobDescription, setJobDescription] = useState(lastJob?.job_description ?? "");
  const [options, setOptions] = useState(null);
  const [past, setPast] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [startError, setStartError] = useState("");
  const [starting, setStarting] = useState(false);
  const [kind, setKind] = useState("THEORY");
  const [difficulty, setDifficulty] = useState("EASY");
  const [topics, setTopics] = useState([]);
  const [length, setLength] = useState("30");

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

  const forJob = hasJob === "yes";
  const jobMissing = forJob && !jobTitle.trim() && !jobDescription.trim();
  const available = (options?.counts ?? [])
    .filter((c) => c.kind === kind && c.difficulty === difficulty && topics.includes(c.topic))
    .reduce((sum, c) => sum + c.count, 0);

  async function handleStart() {
    setStarting(true);
    setStartError("");
    try {
      const interview = await startInterview({
        kind,
        difficulty,
        // For a job, the job decides what comes up.
        topics: forJob ? [] : topics,
        minutes: Number(length),
        ...(forJob && { job_title: jobTitle, company, job_description: jobDescription }),
      });
      navigate(`/interviews/${interview.id}`, { state: { fresh: true } });
    } catch (err) {
      setStartError(describeApiError(err, "Please try again in a moment."));
      setStarting(false);
    }
  }

  function startNote() {
    if (starting) return forJob ? "Reading about the job and writing your questions" : "Getting your questions";
    if (!forJob && available === 0) return "Pick at least one topic.";
    if (jobMissing) return "Add the job title or paste the description first.";
    const how = forJob ? "about this job" : `picked at random from ${available}`;
    const microphone =
      kind === "THEORY"
        ? "Your microphone comes on after each one."
        : "Your microphone stays on while you work.";
    return `A ${length} minute session with no set number of questions. They’re ${how}. ${microphone}`;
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
              <Label id="job-label">Do you have a job in mind?</Label>
              <RadioCards.Root
                value={hasJob}
                onValueChange={setHasJob}
                columns={{ initial: "1", sm: "2" }}
                gap="3"
                aria-labelledby="job-label"
              >
                {JOB_ANSWERS.map((answer) => (
                  <RadioCards.Item key={answer.id} value={answer.id} className="iv-kind">
                    <span>
                      <strong>{answer.name}</strong>
                      {answer.text}
                    </span>
                  </RadioCards.Item>
                ))}
              </RadioCards.Root>
            </div>

            {forJob && (
              <Flex direction="column" gap="4" className="iv-reveal">
                <Grid columns={{ initial: "1", sm: "2" }} gap="4">
                  <Field
                    id="job-title"
                    label="Job title"
                    value={jobTitle}
                    onChange={setJobTitle}
                    placeholder="Backend Developer"
                    maxLength={120}
                    autoFocus={!lastJob}
                  />
                  <Field
                    id="company"
                    label="Company (optional)"
                    value={company}
                    onChange={setCompany}
                    maxLength={120}
                    autoComplete="organization"
                    required={false}
                  />
                </Grid>
                <div>
                  <FieldLabel htmlFor="job-description">Job description, if you have it</FieldLabel>
                  <TextArea
                    id="job-description"
                    size="3"
                    rows={6}
                    resize="vertical"
                    maxLength={10000}
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    placeholder="Paste it here. The part about skills and duties matters most."
                  />
                  <Text as="p" size="2" color="gray" mt="2">
                    OvynAI writes questions from this, and uses ones from our question bank where they fit.
                  </Text>
                </div>
              </Flex>
            )}

            {hasJob && (
              <Flex direction="column" gap="6" className="iv-reveal">
                <div>
                  <Label id="kind-label">What type of interview?</Label>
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
                    <Label id="length-label">How long?</Label>
                    <SegmentedControl.Root
                      size="3"
                      value={length}
                      onValueChange={setLength}
                      aria-labelledby="length-label"
                    >
                      {LENGTHS.map((n) => (
                        <SegmentedControl.Item key={n} value={n}>
                          {n} min
                        </SegmentedControl.Item>
                      ))}
                    </SegmentedControl.Root>
                  </div>
                </Grid>

                {!forJob && (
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
                )}

                {startError && <ErrorPanel title="The interview didn’t start" message={startError} />}

                <Flex align="center" gap="5" wrap="wrap">
                  <Button
                    size="3"
                    className="ov-go"
                    onClick={handleStart}
                    loading={starting}
                    disabled={forJob ? jobMissing : available === 0}
                  >
                    Start the interview
                  </Button>
                  <Text style={{ flex: "1 1 16rem" }}>
                    {startNote()}
                  </Text>
                </Flex>
              </Flex>
            )}
          </Flex>
        </Card>
      )}

      {options && (
        <Text as="p" size="2" color="gray" style={{ margin: "18px 4px 0", maxWidth: "72ch" }}>
          Your interviewer is an AI. LiveKit carries your voice, Deepgram turns it into text, and
          OpenAI or Groq reads your answers and the job description. We keep the text and never the
          sound.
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
  const job = jobName(interview);
  return (
    <div className="iv-past-row">
      <span className="iv-past-score vg-num" data-none={interview.score === null}>
        {interview.score ?? "–"}
      </span>
      <div style={{ flex: "1 1 12rem" }}>
        <Text as="div" size="3" weight="medium">
          {KINDS[interview.kind]}, {DIFFICULTIES[interview.difficulty].toLowerCase()}
        </Text>
        {job && <Text as="div">{job}</Text>}
        <Text as="div" color="gray">
          {formatDateTime(interview.started_at)}
          {", "}
          {interview.duration_minutes
            ? `${interview.duration_minutes} minutes`
            : `${count} ${count === 1 ? "question" : "questions"}`}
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
