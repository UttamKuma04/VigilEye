import { CheckIcon, Cross2Icon } from "@radix-ui/react-icons";
import { Button, Flex, Text } from "@radix-ui/themes";
import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import AppShell, { BackLink } from "../components/AppShell";
import CameraPreview from "../components/CameraPreview";
import PageHero from "../components/PageHero";
import { ErrorPanel, LoadingPanel } from "../components/PageState";
import { getExam, startExam } from "../services/exams";
import { getFaceStatus } from "../services/face";

function isSupportedBrowser() {
  const ua = navigator.userAgent;
  return (/Chrome|Edg/.test(ua)) && !/Firefox|OPR/.test(ua);
}

const RULES = [
  "The clock starts when you press Start, and it can’t be paused.",
  "Your answers save as you pick them.",
  "Stay in view of the camera, on your own.",
  "Read the questions in your head. Talking gets flagged.",
  "Stay in full screen. If you leave it, the questions are hidden until you come back.",
  "When the time runs out, your exam is handed in for you.",
];

export default function ExamInstructions() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const [exam, setExam] = useState(null);
  const [enrolled, setEnrolled] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [startError, setStartError] = useState("");
  const [starting, setStarting] = useState(false);
  const [stream, setStream] = useState(null);
  const [checking, setChecking] = useState(false);
  const [deviceError, setDeviceError] = useState("");

  const browserOk = isSupportedBrowser();
  const cameraOk = !!stream?.getVideoTracks().length;
  const micOk = !!stream?.getAudioTracks().length;
  const canStart = browserOk && cameraOk && micOk;

  useEffect(() => {
    Promise.all([getExam(examId), getFaceStatus()])
      .then(([data, face]) => {
        setEnrolled(face.enrolled);
        setExam(data);
      })
      .catch(() => setLoadError("Go back to your exams and try again."));

    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId]);

  async function runDeviceCheck() {
    setChecking(true);
    setDeviceError("");
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: true,
      });
      setStream(media);
    } catch {
      setDeviceError(
        "Allow your camera and microphone in the browser, then try again."
      );
    } finally {
      setChecking(false);
    }
  }

  async function handleStart() {
    setStarting(true);
    setStartError("");

    // Fullscreen must be requested synchronously from the user gesture.
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      // some browsers/contexts (e.g. already fullscreen) may reject; continue anyway
    }

    try {
      const session = await startExam(examId);
      stream?.getTracks().forEach((t) => t.stop());
      navigate(`/exam/session/${session.id}`);
    } catch (err) {
      setStartError(err.response?.data?.detail || "Please try again.");
      setStarting(false);
    }
  }

  // Until the check has run, a device is "not checked", which is not a fault.
  const deviceStatus = (ok) => (stream ? (ok ? "pass" : "fail") : deviceError ? "fail" : "idle");

  if (!exam) {
    return (
      <AppShell size="2">
        <BackLink to="/student">Your exams</BackLink>
        {loadError ? (
          <ErrorPanel title="We couldn’t open this exam" message={loadError} />
        ) : (
          <LoadingPanel label="Opening your exam" />
        )}
      </AppShell>
    );
  }

  // Asked for here, by the first exam someone opens, and not at sign-up:
  // people who only practise interviews never need it.
  if (!enrolled) {
    return <Navigate to="/enroll-face" replace state={{ next: `/exam/${examId}/instructions` }} />;
  }

  return (
    <AppShell
      size="2"
      hero={
        <PageHero size="2" title={exam.title} back={<BackLink to="/student">Your exams</BackLink>}>
          <p>
            {exam.description} You have {exam.duration_minutes} minutes.
          </p>
        </PageHero>
      }
    >
      <Flex direction="column" gap="5">
        <section className="ex-question">
          <h2 className="ov-title" style={{ marginBottom: 16 }}>
            Good to know
          </h2>
          <ul className="ov-list">
            {RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </section>

        <section className="ex-question">
          <Flex justify="between" align="center" gap="4" mb="4" wrap="wrap">
            <h2 className="ov-title" style={{ margin: 0 }}>
              Check your camera and microphone
            </h2>
            {!stream && (
              <Button size="3" onClick={runDeviceCheck} loading={checking}>
                Check now
              </Button>
            )}
          </Flex>
          <ul className="ex-checks">
            <Check label="Chrome or Edge" status={browserOk ? "pass" : "fail"} fix="Open this page in Chrome or Edge" />
            <Check label="Camera" status={deviceStatus(cameraOk)} />
            <Check label="Microphone" status={deviceStatus(micOk)} />
          </ul>
          {deviceError && (
            <div style={{ marginTop: 16 }}>
              <ErrorPanel title="We couldn’t reach them" message={deviceError} />
            </div>
          )}
          {stream && (
            <Flex gap="5" wrap="wrap" align="center" mt="5">
              <div style={{ width: "min(100%, 17rem)" }}>
                <CameraPreview stream={stream} />
              </div>
              <Text style={{ flex: "1 1 14rem" }}>
                This is what your proctor will see. If you’re hard to make out, turn on a light now.
              </Text>
            </Flex>
          )}
        </section>

        <section className="db-practice">
          <div>
            <h2 className="ov-title">Ready?</h2>
            <Text as="p">
              {canStart
                ? `The exam opens in full screen and your ${exam.duration_minutes} minutes start right away.`
                : "Check your camera and microphone first."}
            </Text>
            {startError && (
              <div style={{ marginTop: 16 }}>
                <ErrorPanel title="The exam didn’t start" message={startError} />
              </div>
            )}
          </div>
          <Button size="3" onClick={handleStart} disabled={!canStart} loading={starting}>
            Start exam
          </Button>
        </section>
      </Flex>
    </AppShell>
  );
}

const STATUS = {
  pass: { text: "Working", icon: <CheckIcon width="20" height="20" /> },
  fail: { text: "Not working", icon: <Cross2Icon width="18" height="18" /> },
  idle: { text: "Not checked yet", icon: null },
};

function Check({ label, status, fix }) {
  return (
    <li data-status={status}>
      <i key={status}>{STATUS[status].icon}</i>
      <strong>{label}</strong>
      <span>{(status === "fail" && fix) || STATUS[status].text}</span>
    </li>
  );
}
