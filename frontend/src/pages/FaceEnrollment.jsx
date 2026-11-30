import {
  ArrowLeftIcon,
  ChatBubbleIcon,
  CheckIcon,
  ExclamationTriangleIcon,
  LockClosedIcon,
  SpeakerOffIcon,
  TrashIcon,
  VideoIcon,
} from "@radix-ui/react-icons";
import {
  Badge,
  Box,
  Button,
  Callout,
  Card,
  Checkbox,
  Flex,
  Progress,
  Separator,
  Text,
} from "@radix-ui/themes";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell, { PageHeading } from "../components/AppShell";
import SlideDeck from "../components/SlideDeck";
import { enrollFace } from "../services/face";

const CAPTURE_COUNT = 3;
const CAPTURE_INTERVAL_MS = 1000;

export default function FaceEnrollment() {
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [consent, setConsent] = useState(false);
  const [stream, setStream] = useState(null);
  const [capturing, setCapturing] = useState(false);
  const [captureCount, setCaptureCount] = useState(0);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => streamRef.current?.getTracks().forEach((t) => t.stop());
  }, []);

  // The <video> element lives on a slide that is mounted from the start, but
  // srcObject still has to be assigned after render rather than inside
  // startCamera, because the ref is only attached once React has committed.
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  function stopCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
  }

  function handleConsentChange(value) {
    const agreed = value === true;
    setConsent(agreed);
    // Withdrawing consent has to actually turn the camera off, not just
    // slide the wizard back a step.
    if (!agreed) stopCamera();
  }

  async function startCamera() {
    setError("");
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
      });
      streamRef.current = media;
      setStream(media);
    } catch {
      setError("Camera permission is required for face enrollment.");
    }
  }

  function captureFrame() {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 480;
    canvas.getContext("2d").drawImage(videoRef.current, 0, 0, 640, 480);
    return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  }

  async function runEnrollment() {
    setCapturing(true);
    setError("");
    setCaptureCount(0);
    const blobs = [];

    try {
      for (let i = 0; i < CAPTURE_COUNT; i++) {
        await new Promise((r) => setTimeout(r, CAPTURE_INTERVAL_MS));
        const blob = await captureFrame();
        blobs.push(blob);
        setCaptureCount(i + 1);
      }

      setSubmitting(true);
      await enrollFace(blobs);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      navigate("/student");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Enrollment failed. Please check your lighting and try again."
      );
    } finally {
      setCapturing(false);
      setSubmitting(false);
    }
  }

  const step = !consent ? 0 : !stream ? 1 : 2;
  const busy = capturing || submitting;

  return (
    <AppShell eyebrow="Face check" size="2">
      <PageHeading
        title="Set up your face check"
        description="This happens once. We use it to confirm that the person sitting each exam is you."
      />

      <Steps current={step} labels={["Consent", "Camera", "Capture"]} />

      {/* Errors sit outside the deck: whichever step produced one, the
          student needs to keep seeing it while they react. */}
      {error && (
        <Callout.Root color="red" variant="surface" size="2" mt="4">
          <Callout.Icon>
            <ExclamationTriangleIcon />
          </Callout.Icon>
          <Callout.Text>{error}</Callout.Text>
        </Callout.Root>
      )}

      <Box mt="4">
        <SlideDeck step={step} label="Face check steps">
          {/* 1 — consent ------------------------------------------------ */}
          <Card size="3">
            <Text as="div" size="3" weight="bold" mb="1">
              What we record, and what we do not
            </Text>
            <Text as="p" size="2" color="gray" style={{ margin: "0 0 16px", maxWidth: "62ch" }}>
              VigilEye watches your camera, microphone and browser activity while
              an exam is open. Nothing here is a judgement — a person reviews
              every flag before it affects you.
            </Text>

            <Flex direction="column" gap="3">
              <Disclosure
                tone="accent"
                icon={<LockClosedIcon />}
                title="A numeric face template"
                body="Your profile holds a list of numbers derived from three frames, not a picture of you. The frames themselves are not stored."
              />
              <Disclosure
                tone="accent"
                icon={<VideoIcon />}
                title="Screenshots, only when something is flagged"
                body="There is no continuous recording. A short burst of frames is kept around a flagged moment so your proctor can see the context."
              />
              <Disclosure
                tone="jade"
                icon={<SpeakerOffIcon />}
                title="No audio recordings"
                body="Audio is analysed for voices as it arrives. No recording is kept, and nothing can be played back."
              />
              <Disclosure
                tone="jade"
                icon={<TrashIcon />}
                title="Evidence is deleted after 30 days"
                body="Removal is automatic — nobody has to request it."
              />
              <Disclosure
                tone="jade"
                icon={<ChatBubbleIcon />}
                title="You get the last word"
                body="Your report lists everything that was flagged. You can add an explanation to any item for 48 hours afterwards, and your proctor sees it before they decide."
              />
            </Flex>

            <Separator size="4" my="4" />

            <Text as="label" size="2">
              <Flex gap="2" align="start">
                <Checkbox checked={consent} onCheckedChange={handleConsentChange} />
                <Text>I have read the above and agree to be monitored during exams.</Text>
              </Flex>
            </Text>
          </Card>

          {/* 2 — camera permission -------------------------------------- */}
          <Card size="3">
            <Flex direction="column" gap="3" align="start">
              <Box>
                <Text as="div" size="3" weight="bold" mb="1">
                  Turn on your camera
                </Text>
                <Text as="p" size="2" color="gray" style={{ margin: 0, maxWidth: "58ch" }}>
                  Your browser will ask for permission. Nothing is sent anywhere
                  until you press capture on the next step.
                </Text>
              </Box>
              <Flex gap="2" align="center" wrap="wrap">
                <Button size="3" onClick={startCamera}>
                  <VideoIcon /> Allow camera access
                </Button>
                <BackButton onClick={() => handleConsentChange(false)}>
                  Back to consent
                </BackButton>
              </Flex>
            </Flex>
          </Card>

          {/* 3 — capture ------------------------------------------------ */}
          <Card size="3">
            <Flex gap="4" wrap="wrap" align="start">
              <Box style={{ width: "min(100%, 20rem)" }}>
                <div className="vg-video-frame" data-reticle="true">
                  <video ref={videoRef} autoPlay playsInline muted className="vg-video" />
                </div>
              </Box>

              <Box style={{ flex: 1, minWidth: "16rem" }}>
                <Text as="div" size="3" weight="bold" mb="2">
                  Get into position
                </Text>
                <Flex direction="column" gap="2" mb="4">
                  <Hint>Face the camera straight on, eyes level with the lens.</Hint>
                  <Hint>Even light on your face — avoid a bright window behind you.</Hint>
                  <Hint>Take off hats and sunglasses; glasses are fine.</Hint>
                  <Hint>Make sure nobody else is in frame.</Hint>
                </Flex>

                {capturing && (
                  <Box mb="3">
                    <Flex justify="between" mb="1">
                      <Text size="1" color="gray">
                        Capturing
                      </Text>
                      <Text size="1" color="gray" className="vg-tnum">
                        {captureCount} of {CAPTURE_COUNT}
                      </Text>
                    </Flex>
                    <Progress value={(captureCount / CAPTURE_COUNT) * 100} size="2" />
                  </Box>
                )}

                <Flex gap="2" align="center" wrap="wrap">
                  <Button size="3" onClick={runEnrollment} loading={busy}>
                    {submitting ? "Submitting" : capturing ? "Hold still" : "Capture and finish"}
                  </Button>
                  {/* Disabled mid-capture: pulling the camera out from under
                      a run in progress would fail confusingly. */}
                  <BackButton onClick={stopCamera} disabled={busy}>
                    Back
                  </BackButton>
                </Flex>
              </Box>
            </Flex>
          </Card>
        </SlideDeck>
      </Box>
    </AppShell>
  );
}

function BackButton({ onClick, disabled, children }) {
  return (
    <Button size="2" variant="ghost" color="gray" onClick={onClick} disabled={disabled}>
      <ArrowLeftIcon /> {children}
    </Button>
  );
}

/**
 * A three-dot stepper. Worth the space here because the consent text is
 * long, and a student needs to know the reading is not the whole task.
 */
function Steps({ current, labels }) {
  return (
    <Flex align="center" gap="2" wrap="wrap">
      {labels.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <Flex key={label} align="center" gap="2">
            {i > 0 && (
              <Box
                style={{
                  width: "1.5rem",
                  height: 2,
                  borderRadius: 2,
                  background: done || active ? "var(--accent-8)" : "var(--gray-a4)",
                  transition: "background-color 300ms ease",
                }}
              />
            )}
            <Badge
              size="2"
              variant={active ? "solid" : done ? "soft" : "surface"}
              color={done || active ? "indigo" : "gray"}
            >
              {done ? <CheckIcon /> : <span className="vg-num">{i + 1}</span>}
              {label}
            </Badge>
          </Flex>
        );
      })}
    </Flex>
  );
}

function Disclosure({ icon, title, body, tone }) {
  return (
    <Flex gap="3" align="start">
      <Flex
        align="center"
        justify="center"
        flexShrink="0"
        mt="1"
        style={{
          width: "1.5rem",
          height: "1.5rem",
          borderRadius: "var(--radius-2)",
          background: tone === "jade" ? "var(--jade-a3)" : "var(--accent-a3)",
          color: tone === "jade" ? "var(--jade-11)" : "var(--accent-11)",
        }}
      >
        {icon}
      </Flex>
      <Box>
        <Text as="div" size="2" weight="medium">
          {title}
        </Text>
        <Text as="p" size="2" color="gray" style={{ margin: 0, maxWidth: "62ch" }}>
          {body}
        </Text>
      </Box>
    </Flex>
  );
}

function Hint({ children }) {
  return (
    <Flex gap="2" align="start">
      <Box flexShrink="0" mt="1" style={{ color: "var(--gray-9)", display: "flex" }}>
        <CheckIcon width="14" height="14" />
      </Box>
      <Text size="2" color="gray">
        {children}
      </Text>
    </Flex>
  );
}
