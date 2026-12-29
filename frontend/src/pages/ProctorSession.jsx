import { Button, Callout, Card, Flex, Grid, Select, Text } from "@radix-ui/themes";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AppShell, { BackLink, PageHeading } from "../components/AppShell";
import AuthImage from "../components/AuthImage";
import EventTimeline from "../components/EventTimeline";
import { EmptyPanel, LoadingPanel } from "../components/PageState";
import { eventLabel, humanize, personName, riskLabel } from "../lib/format";
import {
  getEvents,
  getSession,
  reviewEvent,
  setExamProfile,
  snapshotUrl,
} from "../services/proctor";
import { ProctorSocket } from "../services/websocket";

const SNAPSHOT_REFRESH_MS = 5000;
const SCORE_WINDOW_SECONDS = 60;
const PROFILES = ["PRACTICE", "STANDARD", "STRICT", "OPEN_BOOK"];

const PROFILE_HINTS = {
  PRACTICE: "For practice runs. Scores the same as standard for now.",
  STANDARD: "The usual scoring.",
  STRICT: "For important exams. Scores the same as standard for now.",
  OPEN_BOOK: "Books and looking down don’t count.",
};

export default function ProctorSession() {
  const { sessionId } = useParams();
  const [session, setSession] = useState(null);
  const [events, setEvents] = useState([]);
  const [snapshotTick, setSnapshotTick] = useState(0);
  const [profileSaving, setProfileSaving] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const socketRef = useRef(null);

  const refresh = useCallback(() => {
    getSession(sessionId).then(setSession);
    getEvents(sessionId).then(setEvents);
  }, [sessionId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const interval = setInterval(() => setSnapshotTick((t) => t + 1), SNAPSHOT_REFRESH_MS);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("access");
    const socket = new ProctorSocket({
      token,
      onMessage: (msg) => {
        if (msg.session_id !== Number(sessionId)) return;
        if (msg.kind === "score_update") {
          setSession((prev) =>
            prev ? { ...prev, current_score: msg.score, peak_score: msg.peak_score, risk_level: msg.level } : prev
          );
        } else if (msg.kind === "connection") {
          setSession((prev) => (prev ? { ...prev, connection_status: msg.status } : prev));
        } else if (msg.kind === "new_event") {
          getEvents(sessionId).then(setEvents);
        }
      },
    });
    socketRef.current = socket;
    return () => socket.close();
  }, [sessionId]);

  async function handleReview(eventId, status) {
    // Apply the decision immediately and reconcile afterwards. Waiting on the
    // round trip before changing anything made the button look dead whenever
    // the request was slow, and an unhandled rejection left no trace at all.
    const previous = events;
    setReviewError("");
    setEvents((prev) =>
      prev.map((e) => (e.id === eventId ? { ...e, review_status: status } : e))
    );

    try {
      const updated = await reviewEvent(eventId, status);
      setEvents((prev) => prev.map((e) => (e.id === eventId ? { ...e, ...updated } : e)));
    } catch {
      // Put the row back rather than leaving a decision shown that was never
      // recorded — a proctor must not believe they have confirmed a flag.
      setEvents(previous);
      setReviewError("Your decision wasn’t saved. Check your internet and try again.");
    }
  }

  async function handleProfileChange(profile) {
    setProfileSaving(true);
    try {
      await setExamProfile(session.exam_id, profile);
      await refresh();
    } finally {
      setProfileSaving(false);
    }
  }

  if (!session) {
    return (
      <AppShell size="4">
        <LoadingPanel label="Opening this student" />
      </AppShell>
    );
  }

  const now = Date.now();
  const breakdown = {};
  for (const e of events) {
    const endedMs = e.ended_at ? new Date(e.ended_at).getTime() : now;
    const active = e.ended_at == null || (now - endedMs) / 1000 <= SCORE_WINDOW_SECONDS;
    if (active) breakdown[e.event_type] = (breakdown[e.event_type] || 0) + e.score;
  }

  const breakdownEntries = Object.entries(breakdown).sort((a, b) => b[1] - a[1]);
  const connected = session.connection_status === "CONNECTED";
  const pending = events.filter((e) => e.review_status === "PENDING").length;

  const environment = session.environment_check;
  const liveness = { true: "Passed", false: "Not passed", null: "Not done yet" }[session.liveness_passed];

  return (
    <AppShell size="4">
      <BackLink to="/proctor">All students</BackLink>
      <PageHeading
        title={personName(session)}
        description={`${session.exam}. ${
          pending > 0
            ? `${pending} ${pending === 1 ? "flag needs" : "flags need"} your decision.`
            : "Nothing is waiting for you."
        }`}
        actions={
          <Button asChild variant="soft" size="3">
            <Link to={`/proctor/exams/${session.exam_id}/analytics`}>Compare answers</Link>
          </Button>
        }
      />

      <Grid columns={{ initial: "1", md: "3" }} gap="4" mb="7">
        <Card size="3">
          <div className="vg-video-frame">
            <AuthImage
              src={snapshotUrl(sessionId)}
              alt={`Latest picture of ${personName(session)}`}
              className="vg-frame-raw"
              refreshKey={snapshotTick}
            />
          </div>
          <Flex align="center" gap="3" mt="4">
            <span
              className="vg-pulse"
              data-live={connected}
              style={{ color: connected ? "var(--blue)" : "var(--rust)" }}
              aria-hidden="true"
            />
            <Text>
              {connected
                ? `Connected. New picture every ${SNAPSHOT_REFRESH_MS / 1000} seconds.`
                : "Not connected. This is the last picture we got."}
            </Text>
          </Flex>
        </Card>

        <div className="pr-panel">
          <div className="pr-score">
            <b>{session.current_score}</b>
            {riskLabel(session.risk_level)}
          </div>
          <div className="pr-meter" data-level={session.risk_level} aria-hidden="true">
            <i style={{ scale: `${Math.min(session.current_score, 100) / 100} 1` }} />
            <span style={{ left: "30%" }}>30</span>
            <span style={{ left: "60%" }}>60</span>
          </div>
          <Text as="div">
            {breakdownEntries.length === 0
              ? "Nothing in the last minute."
              : "What added to it in the last minute:"}
          </Text>
          <ul className="pr-reasons">
            {breakdownEntries.map(([type, score]) => (
              <li key={type}>
                {eventLabel(type)} <b className="vg-tnum">+{score}</b>
              </li>
            ))}
            <li>
              Highest so far <b className="vg-tnum">{session.peak_score}</b>
            </li>
          </ul>
        </div>

        <Card size="3">
          <Text as="label" htmlFor="profile" weight="medium" mb="2" style={{ display: "block" }}>
            How strict should this exam be?
          </Text>
          <Select.Root
            value={session.profile}
            onValueChange={handleProfileChange}
            disabled={profileSaving}
            size="3"
          >
            <Select.Trigger id="profile" style={{ width: "100%" }} />
            <Select.Content position="popper">
              {PROFILES.map((p) => (
                <Select.Item key={p} value={p}>
                  {humanize(p)}
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
          <Text as="p" color="gray" style={{ margin: "8px 0 20px" }}>
            {profileSaving ? "Working out the scores again…" : PROFILE_HINTS[session.profile]}
          </Text>

          <ul className="ov-facts">
            <li>
              <strong>Head-turn check</strong>
              {liveness}
            </li>
            <li>
              <strong>Camera at the start</strong>
              {!environment
                ? "Not recorded"
                : environment.passed
                  ? "Clear picture"
                  : `${environment.issues.map((i) => humanize(i.check)).join(", ")}. Keep that in mind when you look at camera flags.`}
            </li>
          </ul>
        </Card>
      </Grid>

      <h2 className="ov-title" style={{ marginBottom: 16 }}>
        What was flagged
      </h2>
      {reviewError && (
        <Callout.Root color="red" size="2" mb="3" role="alert">
          <Callout.Text>{reviewError}</Callout.Text>
        </Callout.Root>
      )}
      {events.length === 0 ? (
        <EmptyPanel title="Nothing so far" message="Flags show up here as they happen." />
      ) : (
        <EventTimeline events={events} onReview={handleReview} />
      )}
    </AppShell>
  );
}
