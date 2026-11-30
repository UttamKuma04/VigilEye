import {
  CheckCircledIcon,
  ClockIcon,
  CrossCircledIcon,
  DesktopIcon,
  DotFilledIcon,
  EnterFullScreenIcon,
  ExclamationTriangleIcon,
  SpeakerLoudIcon,
  VideoIcon,
} from "@radix-ui/react-icons";
import {
  Badge,
  Box,
  Button,
  Callout,
  Card,
  Flex,
  Separator,
  Text,
} from "@radix-ui/themes";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AppShell, { BackLink, PageHeading } from "../components/AppShell";
import CameraPreview from "../components/CameraPreview";
import { ErrorPanel, LoadingPanel } from "../components/PageState";
import { getExam, startExam } from "../services/exams";

function isSupportedBrowser() {
  const ua = navigator.userAgent;
  return (/Chrome|Edg/.test(ua)) && !/Firefox|OPR/.test(ua);
}

const RULES = [
  "The timer starts the moment you press Start and cannot be paused.",
  "Your answers save themselves as you pick them.",
  "Stay in frame, and keep the room to yourself.",
  "Read the questions silently — speech is flagged.",
  "Leaving fullscreen pauses the exam behind a blocking notice until you return.",
  "The exam submits itself when the timer reaches zero.",
];

export default function ExamInstructions() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const [exam, setExam] = useState(null);
  // Failing to load the exam and failing to start it are different
  // problems with different remedies, and they belong in different
  // places: one replaces the page, the other sits by the button.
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
    getExam(examId)
      .then(setExam)
      .catch(() => setLoadError("Could not load this exam."));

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
        "Camera and microphone permission is required to start the exam."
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
      setStartError(err.response?.data?.detail || "Could not start the exam.");
      setStarting(false);
    }
  }

  // Before the check runs, the camera and microphone are unknown rather
  // than broken. Showing a red cross for "not asked yet" reads as a fault
  // the student has to fix, which is the wrong first impression.
  const deviceState = stream ? "known" : deviceError ? "failed" : "unknown";
  const cameraStatus =
    deviceState === "known" ? (cameraOk ? "pass" : "fail") : deviceState === "failed" ? "fail" : "idle";
  const micStatus =
    deviceState === "known" ? (micOk ? "pass" : "fail") : deviceState === "failed" ? "fail" : "idle";

  if (!exam && !loadError) {
    return (
      <AppShell eyebrow="Exam briefing" size="2">
        <LoadingPanel label="Loading exam briefing" lines={4} />
      </AppShell>
    );
  }

  return (
    <AppShell eyebrow="Exam briefing" size="2">
      <BackLink to="/student">Back to your exams</BackLink>

      {loadError && <ErrorPanel title="Exam unavailable" message={loadError} />}

      {exam && (
        <>
          <PageHeading
            title={exam.title}
            description={exam.description}
            badge={
              <Badge color="gray" variant="soft" size="2">
                <ClockIcon />
                <span className="vg-tnum">{exam.duration_minutes} min</span>
              </Badge>
            }
          />

          <Flex direction="column" gap="4">
            <Card size="3">
              <Text as="div" size="3" weight="bold" mb="3">
                Before you begin
              </Text>
              <Flex direction="column" gap="2">
                {RULES.map((rule) => (
                  <Flex key={rule} gap="2" align="start">
                    <Box flexShrink="0" style={{ color: "var(--gray-8)", display: "flex" }} mt="1">
                      <DotFilledIcon />
                    </Box>
                    <Text size="2" color="gray">
                      {rule}
                    </Text>
                  </Flex>
                ))}
              </Flex>
            </Card>

            <Card size="3">
              <Flex justify="between" align="start" gap="3" mb="3" wrap="wrap">
                <Box>
                  <Text as="div" size="3" weight="bold">
                    Device check
                  </Text>
                  <Text as="p" size="2" color="gray" style={{ margin: "2px 0 0" }}>
                    All three have to pass before the exam will open.
                  </Text>
                </Box>
                {!stream && (
                  <Button onClick={runDeviceCheck} loading={checking} variant="solid">
                    Run device check
                  </Button>
                )}
              </Flex>

              <Flex direction="column" gap="1">
                <CheckRow
                  icon={<DesktopIcon />}
                  label="Chrome or Edge"
                  status={browserOk ? "pass" : "fail"}
                  hint={browserOk ? null : "Open this page in Chrome or Edge to continue."}
                />
                <CheckRow
                  icon={<VideoIcon />}
                  label="Camera"
                  status={cameraStatus}
                  hint={cameraStatus === "idle" ? "Not checked yet" : null}
                />
                <CheckRow
                  icon={<SpeakerLoudIcon />}
                  label="Microphone"
                  status={micStatus}
                  hint={micStatus === "idle" ? "Not checked yet" : null}
                />
              </Flex>

              {deviceError && (
                <Callout.Root color="red" variant="surface" size="1" mt="3">
                  <Callout.Icon>
                    <ExclamationTriangleIcon />
                  </Callout.Icon>
                  <Callout.Text>{deviceError}</Callout.Text>
                </Callout.Root>
              )}

              {stream && (
                <>
                  <Separator size="4" my="4" />
                  <Flex gap="4" wrap="wrap" align="center">
                    <Box style={{ width: "min(100%, 16rem)" }}>
                      <CameraPreview stream={stream} />
                    </Box>
                    <Text size="2" color="gray" style={{ flex: 1, minWidth: "14rem" }}>
                      This is what your proctor will see. If you are hard to make
                      out here, fix the lighting now rather than mid-exam.
                    </Text>
                  </Flex>
                </>
              )}
            </Card>

            <Card size="3">
              <Flex justify="between" align="center" gap="4" wrap="wrap">
                <Box style={{ flex: 1, minWidth: "16rem" }}>
                  <Text as="div" size="3" weight="bold" mb="1">
                    Ready to start?
                  </Text>
                  <Text as="p" size="2" color="gray" style={{ margin: 0 }}>
                    {canStart
                      ? `The exam opens in fullscreen and the ${exam.duration_minutes}-minute timer starts immediately.`
                      : "Finish the device check above to unlock this."}
                  </Text>
                </Box>
                <Button size="3" onClick={handleStart} disabled={!canStart} loading={starting}>
                  <EnterFullScreenIcon /> Start exam
                </Button>
              </Flex>

              {/* Right under the control that failed, so the cause and the
                  consequence are read together. */}
              {startError && (
                <Callout.Root color="red" variant="surface" size="2" mt="3">
                  <Callout.Icon>
                    <ExclamationTriangleIcon />
                  </Callout.Icon>
                  <Callout.Text>{startError}</Callout.Text>
                </Callout.Root>
              )}
            </Card>
          </Flex>
        </>
      )}
    </AppShell>
  );
}

function CheckRow({ icon, label, status, hint }) {
  const tone =
    status === "pass"
      ? { color: "var(--jade-11)", Icon: CheckCircledIcon }
      : status === "fail"
      ? { color: "var(--red-11)", Icon: CrossCircledIcon }
      : { color: "var(--gray-8)", Icon: DotFilledIcon };

  return (
    <Flex align="center" justify="between" gap="3" py="2">
      <Flex align="center" gap="2" minWidth="0">
        <Box style={{ color: "var(--gray-10)", display: "flex" }}>{icon}</Box>
        <Text size="2" weight="medium">
          {label}
        </Text>
        {hint && (
          <Text size="1" color="gray" truncate>
            — {hint}
          </Text>
        )}
      </Flex>
      <Box style={{ color: tone.color, display: "flex" }} flexShrink="0">
        <tone.Icon width="18" height="18" />
      </Box>
    </Flex>
  );
}
