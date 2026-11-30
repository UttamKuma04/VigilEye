import {
  ArrowLeftIcon,
  ArrowRightIcon,
  EnterFullScreenIcon,
  ExclamationTriangleIcon,
  LockClosedIcon,
} from "@radix-ui/react-icons";
import {
  AlertDialog,
  Badge,
  Box,
  Button,
  Callout,
  Card,
  Container,
  Flex,
  Separator,
  Text,
} from "@radix-ui/themes";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import CalibrationOverlay, { OverlayShell } from "../components/CalibrationOverlay";
import ExamTimer from "../components/ExamTimer";
import LivenessChallengeOverlay from "../components/LivenessChallengeOverlay";
import { LogoMark } from "../components/Logo";
import { ErrorPanel, LoadingPanel } from "../components/PageState";
import QualityCheckOverlay from "../components/QualityCheckOverlay";
import QuestionCard, { QuestionRail } from "../components/QuestionCard";
import StatusIndicators from "../components/StatusIndicators";
import WatcherFace from "../components/WatcherFace";
import { checkVirtualCamera, startBrowserMonitor } from "../services/browserMonitor";
import { getAnswers, getSession, saveAnswer, submitExam } from "../services/exams";
import { startAudioCapture, startFrameCapture } from "../services/mediaCapture";
import { ExamSocket } from "../services/websocket";

const HEARTBEAT_MS = 5000;

// The server now always answers the camera check within its own 15s window,
// so this only fires if the reply never arrives at all — a dropped socket, or
// a message lost in transit. Either way a student must never be stranded on a
// spinner in front of an exam they are being timed on.
const QUALITY_CHECK_CLIENT_TIMEOUT_MS = 30000;

// Warnings are one-shot: the server says "face not detected" but never
// sends a matching "all clear". Without an expiry the first transient
// warning sits on screen for the rest of the exam, long after the student
// has fixed it. A persistent condition re-sends every second, which keeps
// refreshing the timer, so a real problem stays visible.
const WARNING_VISIBLE_MS = 8000;

function displayLetterFor(question, canonicalOption) {
  if (!canonicalOption || !question.display_to_canonical) return undefined;
  return Object.entries(question.display_to_canonical).find(
    ([, canon]) => canon === canonicalOption
  )?.[0];
}

export default function Exam() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [answers, setAnswers] = useState({});
  const [index, setIndex] = useState(0);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deviceStatus, setDeviceStatus] = useState({ camera: "OK", microphone: "OK" });
  // null until the first frame has been analysed — "unknown" is not the same
  // as "not in frame", and showing a red light before we have looked would be
  // a lie at the most anxious moment of the exam.
  const [faceVisible, setFaceVisible] = useState(null);
  // Normalised gaze from the engine, 1.0 being its looking-away threshold.
  // Absent until calibration gives it a baseline to measure against.
  const [look, setLook] = useState(null);
  const [connected, setConnected] = useState(false);

  const [needsPreChecks, setNeedsPreChecks] = useState(false);
  const [qualityChecking, setQualityChecking] = useState(false);
  const [qualityResult, setQualityResult] = useState(null);
  const [qualityDismissed, setQualityDismissed] = useState(false);
  const [calibrated, setCalibrated] = useState(false);
  const [calibrationError, setCalibrationError] = useState("");
  const [livenessSequence, setLivenessSequence] = useState(null);
  const [livenessResult, setLivenessResult] = useState(null);
  const [fullscreenExited, setFullscreenExited] = useState(false);

  const submittedRef = useRef(false);
  const videoRef = useRef(null);
  const socketRef = useRef(null);
  const streamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const frameCaptureRef = useRef(null);
  const heartbeatTimerRef = useRef(null);
  const browserMonitorCleanupRef = useRef(null);
  const questionShownAtRef = useRef(Date.now());

  useEffect(() => {
    questionShownAtRef.current = Date.now();
  }, [index]);

  useEffect(() => {
    if (!warning) return undefined;
    const timer = setTimeout(() => setWarning(null), WARNING_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [warning]);

  useEffect(() => {
    if (!qualityChecking) return undefined;
    const timer = setTimeout(() => {
      setQualityChecking(false);
      setQualityResult({
        passed: false,
        issues: [
          {
            check: "no_response",
            message:
              "We couldn't finish the camera check — the connection may have dropped. You can carry on; your proctor will see that the check didn't complete.",
          },
        ],
      });
    }, QUALITY_CHECK_CLIENT_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [qualityChecking]);

  useEffect(() => {
    getSession(sessionId)
      .then((data) => {
        if (data.status !== "ACTIVE") {
          navigate(`/exam/session/${sessionId}/result`, { replace: true });
          return;
        }
        const alreadyCalibrated = !!data.calibration;
        setCalibrated(alreadyCalibrated);
        setNeedsPreChecks(!alreadyCalibrated);
        setQualityDismissed(alreadyCalibrated);
        setSession(data);
      })
      .catch(() => setError("Could not load this exam session."));

    getAnswers(sessionId).then((list) => {
      const map = {};
      list.forEach((a) => {
        map[a.question] = a.selected_option;
      });
      setAnswers(map);
    });
  }, [sessionId, navigate]);

  useEffect(() => {
    if (!session) return;

    let cancelled = false;

    async function setup() {
      const token = localStorage.getItem("access");
      const socket = new ExamSocket({
        sessionId,
        token,
        onStatusChange: (status) => setConnected(status === "CONNECTED"),
        onMessage: (msg) => {
          if (msg.type === "status") {
            // Merge rather than replace. Replacing is what made the camera and
            // microphone indicators flap: any message that didn't carry those
            // keys set them to undefined, which reads as "not detected".
            setDeviceStatus((prev) => ({
              ...prev,
              ...(msg.camera !== undefined && { camera: msg.camera }),
              ...(msg.microphone !== undefined && { microphone: msg.microphone }),
            }));
          } else if (msg.type === "face_status") {
            const visible = msg.face === "DETECTED";
            setFaceVisible(visible);
            if (msg.look) setLook(msg.look);
            // The student has stepped back into view — retire the nag at
            // once instead of leaving it to time out. Feedback that lags
            // the fix teaches people to ignore it.
            if (visible) {
              setWarning((w) => (w?.kind === "FACE_NOT_DETECTED" ? null : w));
            }
          } else if (msg.type === "warning") {
            setWarning({ text: msg.message, kind: msg.kind, at: Date.now() });
          } else if (msg.type === "calibration_complete") {
            setCalibrated(true);
            setCalibrationError("");
          } else if (msg.type === "calibration_failed") {
            setCalibrationError(msg.message);
          } else if (msg.type === "quality_check_result") {
            setQualityChecking(false);
            setQualityResult(msg);
          } else if (msg.type === "boost_fps") {
            frameCaptureRef.current?.boost(msg.fps, msg.seconds);
          } else if (msg.type === "liveness_challenge") {
            setLivenessSequence(msg.sequence);
            setLivenessResult(null);
          } else if (msg.type === "liveness_result") {
            setLivenessResult(msg.passed);
            setTimeout(() => setLivenessSequence(null), 2000);
          }
        },
      });
      socketRef.current = socket;

      if (needsPreChecks) {
        setQualityChecking(true);
        socket.sendJson({ type: "quality_check_start" });
      }

      setFullscreenExited(!document.fullscreenElement);
      browserMonitorCleanupRef.current = startBrowserMonitor((event) => {
        if (event === "FULLSCREEN_EXIT") setFullscreenExited(true);
        socket.sendJson({ type: "browser_event", event, ts: Date.now() });
      });

      try {
        const media = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480 },
          audio: true,
        });
        if (cancelled) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = media;
        if (videoRef.current) videoRef.current.srcObject = media;

        media.getVideoTracks()[0]?.addEventListener("ended", () =>
          socket.sendJson({ type: "browser_event", event: "CAMERA_DISABLED", ts: Date.now() })
        );
        media.getAudioTracks()[0]?.addEventListener("ended", () =>
          socket.sendJson({ type: "browser_event", event: "MIC_DISABLED", ts: Date.now() })
        );

        checkVirtualCamera(media, (event) =>
          socket.sendJson({ type: "browser_event", event, ts: Date.now() })
        );

        frameCaptureRef.current = startFrameCapture(videoRef.current, socket);
        audioCtxRef.current = await startAudioCapture(media, socket);

        heartbeatTimerRef.current = setInterval(() => {
          socket.sendJson({ type: "heartbeat" });
        }, HEARTBEAT_MS);
      } catch {
        setError("Camera/microphone access was lost. Please reload and allow access.");
      }
    }

    setup();

    return () => {
      cancelled = true;
      frameCaptureRef.current?.stop();
      clearInterval(heartbeatTimerRef.current);
      audioCtxRef.current?.close();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      browserMonitorCleanupRef.current?.();
      socketRef.current?.close();
    };
  }, [session, sessionId, needsPreChecks]);

  async function returnToFullscreen() {
    try {
      await document.documentElement.requestFullscreen();
      setFullscreenExited(false);
    } catch {
      // ignore; the overlay stays up until the user succeeds
    }
  }

  function retryCalibration() {
    setCalibrationError("");
    socketRef.current?.sendJson({ type: "calibration_start" });
  }

  function handleQualityContinue() {
    setQualityDismissed(true);
    socketRef.current?.sendJson({ type: "calibration_start" });
  }

  const handleSubmit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    try {
      await submitExam(sessionId);
    } finally {
      navigate(`/exam/session/${sessionId}/result`);
    }
  }, [sessionId, navigate]);

  async function handleSelect(questionId, displayOption) {
    const canonical = current.display_to_canonical
      ? current.display_to_canonical[displayOption]
      : displayOption;
    const timeOnQuestionMs = Date.now() - questionShownAtRef.current;
    setAnswers((prev) => ({ ...prev, [questionId]: canonical }));
    try {
      await saveAnswer(sessionId, questionId, canonical, timeOnQuestionMs);
    } catch {
      setError("Could not save your answer. Check your connection.");
    }
  }

  if (error) {
    return (
      <Box className="vg-shell">
        <ExamBar />
        <Container size="2" px="5" py="6">
          <ErrorPanel title="This exam cannot continue" message={error} />
        </Container>
      </Box>
    );
  }

  if (!session) {
    return (
      <Box className="vg-shell">
        <ExamBar />
        <Container size="3" px="5" py="6">
          <LoadingPanel label="Loading your exam" lines={5} />
        </Container>
      </Box>
    );
  }

  const questions = session.questions;
  const current = questions[index];
  const showQualityOverlay = needsPreChecks && !qualityDismissed;
  const showCalibrationOverlay = needsPreChecks && qualityDismissed && !calibrated;
  const showLivenessOverlay = calibrated && livenessSequence;

  const isAnswered = (i) => !!answers[questions[i].id];
  const unanswered = questions.filter((q) => !answers[q.id]).length;
  const isLast = index === questions.length - 1;

  return (
    <Box className="vg-shell">
      <ExamBar
        title={session.exam.title}
        timer={<ExamTimer endsAt={session.ends_at} onExpire={handleSubmit} />}
      />

      {showQualityOverlay && (
        <QualityCheckOverlay
          checking={qualityChecking}
          result={qualityResult}
          onContinue={handleQualityContinue}
        />
      )}

      {showCalibrationOverlay && (
        <CalibrationOverlay error={calibrationError} onRetry={retryCalibration} />
      )}

      {showLivenessOverlay && (
        <LivenessChallengeOverlay sequence={livenessSequence} result={livenessResult} />
      )}

      {calibrated && !showLivenessOverlay && fullscreenExited && (
        <OverlayShell>
          <Flex direction="column" align="center" gap="3">
            <Box style={{ color: "var(--amber-11)", display: "flex" }}>
              <ExclamationTriangleIcon width="22" height="22" />
            </Box>
            <Text as="div" size="3" weight="bold" align="center">
              You left fullscreen
            </Text>
            <Text size="2" color="gray" align="center" style={{ maxWidth: "34ch" }}>
              The exam is paused behind this notice until you go back. Your
              timer is still running, so do this now.
            </Text>
            <Button size="3" onClick={returnToFullscreen} mt="1">
              <EnterFullScreenIcon /> Return to fullscreen
            </Button>
          </Flex>
        </OverlayShell>
      )}

      <Container size="4" px="5" py="5" flexGrow="1">
        {warning && (
          <Callout.Root color="amber" variant="surface" size="2" mb="4">
            <Callout.Icon>
              <ExclamationTriangleIcon />
            </Callout.Icon>
            <Callout.Text>{warning.text}</Callout.Text>
          </Callout.Root>
        )}

        <Flex gap="5" align="start" wrap="wrap">
          <Box style={{ flex: "1 1 32rem", minWidth: 0 }}>
            <QuestionCard
              question={current}
              index={index}
              total={questions.length}
              selected={displayLetterFor(current, answers[current.id])}
              onSelect={(opt) => handleSelect(current.id, opt)}
            />

            <Card size="2" mt="4">
              <Flex direction="column" gap="4">
                <QuestionRail
                  total={questions.length}
                  index={index}
                  isAnswered={isAnswered}
                  onJump={setIndex}
                />

                <Separator size="4" />

                <Flex justify="between" gap="3" wrap="wrap">
                  <Button
                    variant="soft"
                    color="gray"
                    size="3"
                    disabled={index === 0}
                    onClick={() => setIndex((i) => i - 1)}
                  >
                    <ArrowLeftIcon /> Previous
                  </Button>

                  {!isLast ? (
                    <Button size="3" onClick={() => setIndex((i) => i + 1)}>
                      Next <ArrowRightIcon />
                    </Button>
                  ) : (
                    <SubmitButton
                      unanswered={unanswered}
                      submitting={submitting}
                      onConfirm={handleSubmit}
                    />
                  )}
                </Flex>
              </Flex>
            </Card>
          </Box>

          <Box style={{ flex: "0 1 15rem", minWidth: "13rem" }}>
            <Card size="2">
              <Flex direction="column" gap="3">
                <Flex align="center" justify="between">
                  <Text size="1" color="gray" weight="medium">
                    Your camera
                  </Text>
                  <Badge color="gray" variant="soft" size="1">
                    <LockClosedIcon width="10" height="10" />
                    Monitored
                  </Badge>
                </Flex>

                {/* Shows what the detector currently believes about you,
                    while you can still act on it. */}
                <WatcherFace look={look} faceVisible={faceVisible} />

                <div className="vg-video-frame" data-reticle="true">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="vg-video"
                  />
                </div>

                <StatusIndicators
                  camera={deviceStatus.camera}
                  microphone={deviceStatus.microphone}
                  connected={connected}
                  faceVisible={faceVisible}
                />

                <Separator size="4" />

                <Text size="1" color="gray">
                  Nothing is recorded continuously. Frames are kept only around
                  a flagged moment, and a person reviews each one.
                </Text>
              </Flex>
            </Card>
          </Box>
        </Flex>
      </Container>
    </Box>
  );
}

/**
 * The exam runs in a locked fullscreen environment, so this bar
 * deliberately has no navigation — no home link, no sign out. The only
 * things it carries are identity, what you are sitting, and the clock.
 */
function ExamBar({ title, timer }) {
  return (
    <Box asChild>
      <header className="vg-topbar">
        <Container size="4" px="5">
          <Flex align="center" justify="between" gap="3" height="60px">
            <Flex align="center" gap="3" minWidth="0">
              <LogoMark size={24} />
              {title && (
                <>
                  <Separator orientation="vertical" size="1" />
                  <Text size="2" weight="medium" truncate>
                    {title}
                  </Text>
                </>
              )}
            </Flex>
            {timer}
          </Flex>
        </Container>
      </header>
    </Box>
  );
}

/**
 * Submitting is irreversible and there is no way back into the paper, so
 * it asks — and tells the student exactly how many questions they are
 * about to leave blank. The timer's own auto-submit bypasses this
 * entirely; it calls handleSubmit directly.
 */
function SubmitButton({ unanswered, submitting, onConfirm }) {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger>
        <Button size="3" loading={submitting}>
          Submit exam
        </Button>
      </AlertDialog.Trigger>
      <AlertDialog.Content maxWidth="420px">
        <AlertDialog.Title>Submit your exam?</AlertDialog.Title>
        <AlertDialog.Description size="2">
          {unanswered > 0
            ? `You have ${unanswered} unanswered ${
                unanswered === 1 ? "question" : "questions"
              }. Once you submit you cannot come back to them.`
            : "Every question is answered. Once you submit you cannot make changes."}
        </AlertDialog.Description>
        <Flex gap="3" mt="4" justify="end">
          <AlertDialog.Cancel>
            <Button variant="soft" color="gray">
              Keep working
            </Button>
          </AlertDialog.Cancel>
          <AlertDialog.Action>
            <Button color={unanswered > 0 ? "amber" : undefined} onClick={onConfirm}>
              Submit now
            </Button>
          </AlertDialog.Action>
        </Flex>
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}
