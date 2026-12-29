import { Button, Checkbox, Flex, Text } from "@radix-ui/themes";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import AppShell, { BackLink, PageHeading } from "../components/AppShell";
import { ErrorPanel } from "../components/PageState";
import SlideDeck from "../components/SlideDeck";
import { enrollFace } from "../services/face";

const CAPTURE_COUNT = 3;
const CAPTURE_INTERVAL_MS = 1000;

export default function FaceEnrollment() {
  const navigate = useNavigate();
  const { state } = useLocation(); // the exam that asked for this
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
      setError("We need your camera for this. Allow it in your browser, then try again.");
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
      navigate(state?.next || "/student", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "That didn’t work. Try again with more light on your face."
      );
    } finally {
      setCapturing(false);
      setSubmitting(false);
    }
  }

  const step = !consent ? 0 : !stream ? 1 : 2;
  const busy = capturing || submitting;

  return (
    <AppShell size="2">
      <BackLink to="/student">Your exams</BackLink>
      <PageHeading
        title="Set up your face check"
        description="You do this once, before your first exam. We use it to check that it’s really you taking each one."
      />

      <Steps current={step} labels={["Read this", "Camera", "Three pictures"]} />

      {/* Outside the deck, so it stays in view whichever step caused it. */}
      {error && (
        <div style={{ marginTop: 20 }}>
          <ErrorPanel title="Not done yet" message={error} />
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <SlideDeck step={step} label="Face check steps">
          <section className="ex-question">
            <h2 className="ov-title">What we keep, and what we don’t</h2>
            <Text as="p" style={{ margin: "12px 0 20px" }}>
              While an exam is open, OvynAI watches your camera, microphone and browser. If something
              looks unusual it adds a flag, and a person looks at the flag before it affects you.
            </Text>
            <ul className="ov-facts">
              <li>
                <strong>Your face becomes a list of numbers</strong>
                We work them out from three pictures, then keep the numbers and not the pictures.
              </li>
              <li>
                <strong>Pictures are kept only around a flag</strong>
                There is no video of your exam. Your proctor can see your latest camera picture while
                you work.
              </li>
              <li>
                <strong>Sound is never recorded</strong>
                We listen for voices as you go. Nothing can be played back.
              </li>
              <li>
                <strong>Flag pictures are deleted after 30 days</strong>
                You don’t need to ask.
              </li>
              <li>
                <strong>You can explain</strong>
                After the exam you see everything that was flagged. You have 48 hours to add a note,
                and your proctor reads it before deciding.
              </li>
            </ul>
            <Text as="label" size="3" weight="medium" style={{ display: "block", marginTop: 26 }}>
              <Flex gap="3" align="start">
                <Checkbox size="3" checked={consent} onCheckedChange={handleConsentChange} />
                I’ve read this and I’m happy to be watched during exams.
              </Flex>
            </Text>
          </section>

          <section className="ex-question">
            <h2 className="ov-title">Turn on your camera</h2>
            <Text as="p" style={{ margin: "12px 0 24px" }}>
              Your browser will ask first. Nothing is sent until you take the pictures.
            </Text>
            <Flex gap="4" align="center" wrap="wrap">
              <Button size="3" onClick={startCamera}>
                Turn on camera
              </Button>
              <Button size="3" variant="soft" onClick={() => handleConsentChange(false)}>
                Back
              </Button>
            </Flex>
          </section>

          <section className="ex-question">
            <Flex gap="6" wrap="wrap" align="start">
              <div className="fc-camera" data-count={captureCount}>
                <div className="vg-video-frame">
                  <video ref={videoRef} autoPlay playsInline muted className="vg-video" />
                  {/* A blink of white for each picture, as a camera would. */}
                  {captureCount > 0 && <i key={captureCount} className="fc-flash" />}
                </div>
                <div
                  className="fc-shots"
                  role="status"
                  aria-label={`${captureCount} of ${CAPTURE_COUNT} pictures taken`}
                >
                  {Array.from({ length: CAPTURE_COUNT }, (_, i) => (
                    <i key={i} data-taken={i < captureCount} />
                  ))}
                </div>
              </div>

              <div style={{ flex: "1 1 15rem" }}>
                <h2 className="ov-title">{capturing ? "Hold still" : "Look at the camera"}</h2>
                <ul className="ov-list" style={{ margin: "14px 0 24px" }}>
                  <li>Face it straight on</li>
                  <li>Put the light in front of you, not behind</li>
                  <li>Take off hats and sunglasses. Glasses are fine</li>
                  <li>Make sure you’re alone in the picture</li>
                </ul>
                <Flex gap="3" align="center" wrap="wrap">
                  <Button size="3" onClick={runEnrollment} loading={busy}>
                    Take three pictures
                  </Button>
                  {/* Not while capturing: the camera would vanish mid-run. */}
                  <Button size="3" variant="soft" onClick={stopCamera} disabled={busy}>
                    Back
                  </Button>
                </Flex>
              </div>
            </Flex>
          </section>
        </SlideDeck>
      </div>
    </AppShell>
  );
}

function Steps({ current, labels }) {
  return (
    <ol className="ov-steps">
      {labels.map((label, i) => (
        <li key={label} aria-current={i === current ? "step" : undefined} data-done={i < current}>
          <span>{i + 1}</span>
          {label}
        </li>
      ))}
    </ol>
  );
}
