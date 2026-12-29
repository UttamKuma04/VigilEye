import { SpeakerLoudIcon, SpeakerOffIcon } from "@radix-ui/react-icons";
import { AlertDialog, Box, Button, Callout, Flex, IconButton, Text, Tooltip } from "@radix-ui/themes";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import AppShell from "../components/AppShell";
import ChatPanel from "../components/interview/ChatPanel";
import CodeWorkspace from "../components/interview/CodeWorkspace";
import Composer from "../components/interview/Composer";
import DesignBoard from "../components/interview/DesignBoard";
import Stage from "../components/interview/Stage";
import useVoice from "../components/interview/useVoice";
import { ErrorPanel, LoadingPanel } from "../components/PageState";
import { describeApiError } from "../services/api";
import {
  DIFFICULTIES,
  finishInterview,
  getInterview,
  jobName,
  KINDS,
  sendAnswer,
  skipQuestion,
} from "../services/interviews";

const VOICE_KEY = "interview-voice";
// With the voice off, how long each word holds back the line after it.
const READ_WORD_MS = 200;
const READ_LIMIT_MS = 7000;
const GOODBYE_MS = 12_000; // more than enough to finish the closing line
const draftKey = (item) => `interview-draft-${item.id}`;

function startingWorkspace(kind, item) {
  if (item.workspace) return item.workspace;
  return kind === "CODING"
    ? { code: item.starter_code, output: "" }
    : { nodes: [], edges: [], notes: "" };
}

/** Unsent work survives a refresh; it is only sent with an answer. */
function loadDraft(kind, item) {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey(item)));
    if (saved) return saved;
  } catch {
    // An unreadable draft is the same as none.
  }
  return startingWorkspace(kind, item);
}

/** Compares by content: the server hands keys back in its own order. */
function sameWork(a, b) {
  const sorted = (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => x.localeCompare(y)))
      : v;
  return JSON.stringify(a, sorted) === JSON.stringify(b, sorted);
}

/** What the interviewer has said since the candidate last answered. */
function currentLines(messages) {
  const last = messages.findLastIndex((m) => m.role === "CANDIDATE");
  return messages.slice(last + 1);
}

const newInterviewerLines = (before, after) => {
  const last = before.at(-1)?.id ?? 0;
  return after.filter((m) => m.id > last && m.role === "INTERVIEWER");
};

export default function InterviewRoom() {
  const { interviewId } = useParams();
  const { state: route } = useLocation();
  const navigate = useNavigate();

  const [interview, setInterview] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [assessed, setAssessed] = useState(true);
  const [busy, setBusy] = useState(null); // null | "answer" | "skip" | "report"
  const [pending, setPending] = useState(null);
  const [voiceOn, setVoiceOn] = useState(() => localStorage.getItem(VOICE_KEY) !== "off");
  const [begun, setBegun] = useState(false);
  const [endsAt, setEndsAt] = useState(null); // on this browser's clock; null when not timed
  const [queue, setQueue] = useState([]); // lines being said, in order
  const [readingId, setReadingId] = useState(null); // the line being "said" with the voice off
  const reading = useRef(null);
  const [marking, setMarking] = useState(null); // { marked, asked } while a long report is written
  const [text, setText] = useState("");
  const [workspace, setWorkspace] = useState(null); // { itemId, value }

  // Dictated phrases can arrive while a send is already in progress, so the
  // answer is read from here rather than from the render that started it.
  const draft = useRef({ text: "", byVoice: false, typed: false });
  const timeUp = useRef(false);

  const writeText = useCallback((value, byVoice, typed = false) => {
    draft.current = { text: value, byVoice, typed };
    setText(value);
  }, []);

  const appendPhrase = useCallback(
    (phrase) => {
      const { text: sofar, typed } = draft.current;
      writeText(sofar && !/\s$/.test(sofar) ? `${sofar} ${phrase}` : sofar + phrase, true, typed);
    },
    [writeText]
  );

  const voice = useVoice({
    interviewId,
    busy: busy !== null || readingId !== null,
    onPhrase: appendPhrase,
    onTurn: () => {
      const { text: said, typed } = draft.current;
      const unfinished = Boolean(voice.interim);
      if (autoSend && busy === null && item && !typed && (said.trim() || unfinished)) {
        handleSend({ settled: !unfinished });
      }
    },
  });
  const { speak, hush, start: startListening } = voice;
  const speakingId = voice.speakingId ?? readingId;

  const stopSpeaking = useCallback(() => {
    clearTimeout(reading.current);
    setReadingId(null);
    hush();
  }, [hush]);

  /** Says these lines one by one. Each appears on screen when its turn comes. */
  const say = useCallback(
    (lines) => {
      clearTimeout(reading.current);
      setReadingId(null);
      setQueue(lines.map((m) => m.id));
      if (localStorage.getItem(VOICE_KEY) !== "off") return speak(lines.map((m) => m.id));
      const show = ([line, ...rest]) => {
        if (!rest.length) return setReadingId(null);
        setReadingId(line.id);
        const wait = Math.min(READ_LIMIT_MS, line.text.split(/\s+/).length * READ_WORD_MS);
        reading.current = setTimeout(() => show(rest), wait);
      };
      if (lines.length) show(lines);
    },
    [speak]
  );
  useEffect(() => () => clearTimeout(reading.current), []);

  const talking = useRef(false);
  useEffect(() => {
    talking.current = speakingId !== null;
  });

  const item = interview?.items.find((i) => i.status === "ACTIVE");
  // Going quiet over code or a diagram means working, not finished.
  const autoSend = interview?.kind === "THEORY";
  const hasWorkspace = interview && interview.kind !== "THEORY";

  const begin = useCallback(
    (lines) => {
      setBegun(true);
      startListening();
      say(lines);
    },
    [say, startListening]
  );

  useEffect(() => {
    let current = true;
    getInterview(interviewId)
      .then((data) => {
        if (!current) return;
        if (data.status === "COMPLETED") {
          navigate(`/interviews/${interviewId}/report`, { replace: true });
          return;
        }
        setInterview(data);
        if (data.seconds_left !== null) setEndsAt(Date.now() + data.seconds_left * 1000);
        // Browsers allow sound only after a click on this page load. Coming
        // from another page there was one; after a refresh, Continue is it.
        if (navigator.userActivation?.hasBeenActive ?? route?.fresh) begin(currentLines(data.messages));
      })
      .catch((err) => {
        if (current) setLoadError(describeApiError(err, "Go back to your interviews and try again."));
      });
    return () => {
      current = false;
    };
  }, [interviewId, navigate, route?.fresh, begin]);

  // A new question brings its own workspace.
  if (hasWorkspace && item && workspace?.itemId !== item.id) {
    setWorkspace({ itemId: item.id, value: loadDraft(interview.kind, item) });
  }

  const changeWorkspace = useCallback((change) => {
    setWorkspace((w) => ({ ...w, value: change(w.value) }));
  }, []);

  useEffect(() => {
    if (!workspace) return;
    localStorage.setItem(`interview-draft-${workspace.itemId}`, JSON.stringify(workspace.value));
  }, [workspace]);

  const workspaceChanged =
    Boolean(hasWorkspace && item && workspace) &&
    !sameWork(workspace.value, startingWorkspace(interview.kind, item));

  function showUpdate(updated, before = interview) {
    const lines = newInterviewerLines(before.messages, updated.messages);
    updated.items
      .filter((i) => i.status !== "ACTIVE")
      .forEach((i) => localStorage.removeItem(draftKey(i)));
    setInterview(updated);
    const over = !updated.items.some((i) => i.status === "ACTIVE");
    // Time ran out while this reply was on its way, so what it asks is moot.
    if (!over && timeUp.current) return handleSkip(updated);
    if (over) voice.stop(); // first, so the closing line outlives the call
    say(lines);
    if (over) return finish();
    setBusy(null);
  }

  /** Someone answered in another tab, or a reply was lost: show what is true now. */
  async function recover(err, fallback) {
    if (err.response?.status === 409) {
      const fresh = await getInterview(interviewId).catch(() => null);
      if (fresh) setInterview(fresh);
    }
    setError(describeApiError(err, fallback));
    setBusy(null);
  }

  async function handleSend({ settled = false } = {}) {
    stopSpeaking();
    setError("");
    setBusy("answer");
    const leftover = settled ? "" : await voice.flush();
    if (leftover) appendPhrase(leftover);
    const answer = { ...draft.current, text: draft.current.text.trim() };
    setPending({
      text: answer.text || "Here’s my work.",
      has_workspace: workspaceChanged,
    });
    writeText("", false);
    try {
      const updated = await sendAnswer(interviewId, {
        text: answer.text,
        by_voice: answer.byVoice,
        workspace: workspaceChanged ? workspace.value : null,
        last_message_id: interview.messages.at(-1).id,
      });
      setPending(null);
      setAssessed(updated.assessed);
      showUpdate(updated);
    } catch (err) {
      setPending(null);
      writeText(answer.text, answer.byVoice, true); // never lose what they said
      recover(err, "Your answer wasn’t sent. It’s still in the box, so try again.");
    }
  }

  /** Sends whatever they have by then; the interviewer takes it from there. */
  function handleTimeUp() {
    timeUp.current = true;
    if (busy !== null || !item) return;
    if (text.trim() || voice.interim || workspaceChanged) handleSend();
    else handleSkip();
  }

  async function handleSkip(from = interview) {
    stopSpeaking();
    setError("");
    setBusy("skip");
    try {
      const updated = await skipQuestion(interviewId, from.messages.at(-1).id);
      writeText("", false);
      showUpdate(updated, from);
    } catch (err) {
      recover(err, "That didn’t work. Try skipping again.");
    }
  }

  async function finish() {
    setError("");
    setBusy("report");
    voice.stop();
    try {
      await finishInterview(interviewId, setMarking);
      interview.items.forEach((i) => localStorage.removeItem(draftKey(i)));
      // Leaving the page would cut the goodbye short.
      const patience = Date.now() + GOODBYE_MS;
      while (talking.current && Date.now() < patience) {
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
      navigate(`/interviews/${interviewId}/report`, { replace: true });
    } catch (err) {
      setError(describeApiError(err, "We couldn’t write your report. Try again in a moment."));
      setBusy(null);
    }
  }

  function toggleVoice() {
    const next = !voiceOn;
    setVoiceOn(next);
    localStorage.setItem(VOICE_KEY, next ? "on" : "off");
    if (!next) stopSpeaking();
  }

  if (loadError || !interview) {
    return (
      <AppShell size="2">
        {loadError ? (
          <ErrorPanel title="We couldn’t open this interview" message={loadError} />
        ) : (
          <LoadingPanel label="Opening your interview" />
        )}
      </AppShell>
    );
  }

  // Lines still waiting for the one before them to be said.
  const waiting =
    speakingId === null
      ? []
      : interview.messages.filter((m) => queue.includes(m.id) && m.id > speakingId);
  const greeting =
    waiting.length > 0 &&
    interview.messages.some((m) => m.id === speakingId && m.kind === "GREETING");
  // The starter code would give the question away while it is still hello.
  const workspaceReady = hasWorkspace && item && workspace?.itemId === item.id && !greeting;
  const thinking = {
    answer: "",
    skip: "Finding the next one",
    report: marking
      ? `Reading your answers, ${marking.marked} of ${marking.asked} done`
      : "Writing your report. Give me a few seconds.",
  }[busy];
  const mood = busy
    ? "think"
    : speakingId !== null
      ? "talk"
      : !item
        ? "happy"
        : voice.listening
          ? "listen"
          : "rest";
  const job = jobName(interview);
  const title =
    `${KINDS[interview.kind]}, ${DIFFICULTIES[interview.difficulty].toLowerCase()}` +
    (job && `, for ${job}`);

  return (
    <AppShell
      fill
      showIdentity={false}
      title={title}
      actions={
        <>
          <Tooltip content={voiceOn ? "Turn off the voice" : "Turn on the voice"}>
            <IconButton
              variant="soft"
              onClick={toggleVoice}
              aria-pressed={!voiceOn}
              aria-label="Turn off the interviewer’s voice"
            >
              {voiceOn ? <SpeakerLoudIcon /> : <SpeakerOffIcon />}
            </IconButton>
          </Tooltip>
          <EndButton onEnd={() => { stopSpeaking(); finish(); }} disabled={busy !== null} />
        </>
      }
    >
      <Box className="iv-room" data-split={Boolean(workspaceReady)}>
        {workspaceReady &&
          (interview.kind === "CODING" ? (
            <CodeWorkspace key={item.id} item={item} value={workspace.value} onChange={changeWorkspace} />
          ) : (
            <DesignBoard key={item.id} value={workspace.value} onChange={changeWorkspace} />
          ))}

        <Stage
          mood={mood}
          topic={greeting ? null : item?.topic_label}
          endsAt={endsAt}
          minutes={interview.duration_minutes}
          onTimeUp={handleTimeUp}
          compact={Boolean(workspaceReady)}
        />

        <Flex direction="column" className="iv-side">
          <ChatPanel
            messages={interview.messages.filter((m) => !waiting.includes(m))}
            pending={pending}
            thinking={thinking !== undefined && (thinking || " ")}
            speakingId={speakingId}
            onSpeak={(id) => {
              stopSpeaking();
              setQueue([id]);
              speak([id]);
            }}
            onStop={stopSpeaking}
          >
            {(error || voice.speakerNotice || !assessed) && (
              <Callout.Root size="1" color={error ? "red" : undefined} role={error ? "alert" : "status"}>
                <Callout.Text>
                  {error ||
                    (!assessed
                      ? "OvynAI couldn’t be reached just now, so you didn’t get a follow-up. Your answer is saved and will be in your report."
                      : voice.speakerNotice)}
                </Callout.Text>
              </Callout.Root>
            )}
          </ChatPanel>

          {item && !begun ? (
            <Flex className="iv-composer" direction="column" align="center" gap="3">
              <Text align="center">
                OvynAI will say the question again, then it’s your turn. The clock is still running.
              </Text>
              <Button size="3" onClick={() => begin(currentLines(interview.messages).slice(-1))}>
                Carry on
              </Button>
            </Flex>
          ) : item ? (
            <Composer
              text={text}
              onChange={(value) => writeText(value, draft.current.byVoice && value !== "", value !== "")}
              voice={{ ...voice, speakingId }}
              autoSend={autoSend}
              canSend={!waiting.length && Boolean(text.trim() || voice.interim || workspaceChanged)}
              busy={busy !== null}
              sendLabel={workspaceChanged ? "Send with my work" : "Send answer"}
              onSend={() => handleSend()}
              skipLabel={waiting.length ? "Go to the question" : "Skip this one"}
              onSkip={() => (waiting.length ? say(waiting) : handleSkip())}
            />
          ) : (
            busy !== "report" && (
              <Flex className="iv-composer" justify="center">
                <Button size="3" className="ov-go" onClick={finish}>Get my report</Button>
              </Flex>
            )
          )}
        </Flex>
      </Box>
    </AppShell>
  );
}

function EndButton({ onEnd, disabled }) {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger>
        <Button variant="soft" disabled={disabled}>
          End interview
        </Button>
      </AlertDialog.Trigger>
      <AlertDialog.Content maxWidth="420px">
        <AlertDialog.Title>Stop here?</AlertDialog.Title>
        <AlertDialog.Description size="3">
          You’ll get a report on what you’ve answered so far. You can’t use the rest of your time
          later.
        </AlertDialog.Description>
        <Flex gap="3" mt="5" justify="end" wrap="wrap-reverse">
          <AlertDialog.Cancel>
            <Button size="3" variant="soft">
              Keep going
            </Button>
          </AlertDialog.Cancel>
          <AlertDialog.Action>
            <Button size="3" onClick={onEnd}>
              Stop and get my report
            </Button>
          </AlertDialog.Action>
        </Flex>
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}
