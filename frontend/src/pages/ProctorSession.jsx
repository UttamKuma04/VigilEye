import { BarChartIcon, ExclamationTriangleIcon } from "@radix-ui/react-icons";
import {
  Badge,
  Box,
  Button,
  Callout,
  Card,
  Flex,
  Grid,
  Select,
  Separator,
  Text,
  Tooltip,
} from "@radix-ui/themes";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AppShell, { BackLink, PageHeading } from "../components/AppShell";
import AuthImage from "../components/AuthImage";
import EventTimeline from "../components/EventTimeline";
import { LoadingPanel } from "../components/PageState";
import SuspicionScore from "../components/SuspicionScore";
import { eventLabel, humanize, personName } from "../lib/format";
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
  PRACTICE: "Lowest weights — for mock runs where flags should not matter much.",
  STANDARD: "The default weighting.",
  STRICT: "Raised weights for high-stakes papers.",
  OPEN_BOOK: "Ignores visible books and looking down at notes.",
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
      setReviewError("That decision could not be saved. Check your connection and try again.");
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
      <AppShell eyebrow="Session" size="4">
        <LoadingPanel label="Loading session" lines={4} />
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
  const breakdownTotal = breakdownEntries.reduce((sum, [, score]) => sum + score, 0);
  const connected = session.connection_status === "CONNECTED";
  const pending = events.filter((e) => e.review_status === "PENDING").length;

  return (
    <AppShell eyebrow="Session" size="4">
      <BackLink to="/proctor">Back to all sessions</BackLink>

      <PageHeading
        title={personName(session)}
        description={session.exam}
        badge={
          pending > 0 ? (
            <Badge color="amber" variant="soft" size="2">
              {pending} awaiting your decision
            </Badge>
          ) : (
            <Badge color="gray" variant="soft" size="2">
              All flags reviewed
            </Badge>
          )
        }
        actions={
          <Button asChild variant="soft">
            <Link to={`/proctor/exams/${session.exam_id}/analytics`}>
              <BarChartIcon /> Answer analytics
            </Link>
          </Button>
        }
      />

      <Grid columns={{ initial: "1", md: "3" }} gap="4" mb="4">
        {/* Live view ------------------------------------------------- */}
        <Card size="3">
          <Flex justify="between" align="center" mb="3">
            <Text size="1" color="gray" weight="medium">
              Live view
            </Text>
            <Flex align="center" gap="2">
              <Box
                className="vg-pulse"
                data-live={connected}
                style={{ color: connected ? "var(--jade-9)" : "var(--red-9)" }}
                aria-hidden="true"
              />
              <Text size="1" color={connected ? "gray" : "red"}>
                {connected ? "Connected" : "Dropped"}
              </Text>
            </Flex>
          </Flex>
          <div className="vg-video-frame">
            <AuthImage
              src={snapshotUrl(sessionId)}
              alt={`Latest snapshot of ${personName(session)}`}
              className="vg-frame-raw"
              refreshKey={snapshotTick}
            />
          </div>
          <Text as="div" size="1" color="gray" mt="2">
            Refreshes every {SNAPSHOT_REFRESH_MS / 1000} seconds.
          </Text>
        </Card>

        {/* Score ----------------------------------------------------- */}
        <Card size="3">
          <Text as="div" size="1" color="gray" weight="medium" mb="3">
            Suspicion score
          </Text>
          <SuspicionScore
            score={session.current_score}
            level={session.risk_level}
            size="lg"
          />
          <Flex align="center" gap="2" mt="2" mb="4">
            <Text size="1" color="gray">
              Peak this session
            </Text>
            <Text size="1" weight="medium" className="vg-num">
              {session.peak_score}
            </Text>
          </Flex>

          <Separator size="4" mb="3" />

          <Flex justify="between" align="baseline" mb="2">
            <Text size="1" color="gray" weight="medium">
              Last {SCORE_WINDOW_SECONDS}s
            </Text>
            {breakdownTotal > 0 && (
              <Text size="1" color="gray" className="vg-num">
                +{breakdownTotal}
              </Text>
            )}
          </Flex>

          {breakdownEntries.length === 0 ? (
            <Text size="2" color="gray">
              Nothing active right now.
            </Text>
          ) : (
            <Flex direction="column" gap="2">
              {breakdownEntries.map(([type, score]) => (
                <Box key={type}>
                  <Flex justify="between" align="baseline" mb="1">
                    <Text size="1">{eventLabel(type)}</Text>
                    <Text size="1" weight="medium" className="vg-num">
                      +{score}
                    </Text>
                  </Flex>
                  {/* Share-of-current-score bars: shows at a glance whether
                      the number is one serious flag or a pile of small ones. */}
                  <Box
                    style={{
                      height: 4,
                      borderRadius: 2,
                      background: "var(--gray-a4)",
                      overflow: "hidden",
                    }}
                  >
                    <Box
                      style={{
                        width: `${(score / breakdownTotal) * 100}%`,
                        height: "100%",
                        background: "var(--amber-9)",
                      }}
                    />
                  </Box>
                </Box>
              ))}
            </Flex>
          )}
        </Card>

        {/* Session facts --------------------------------------------- */}
        <Card size="3">
          <Text as="div" size="1" color="gray" weight="medium" mb="3">
            Session checks
          </Text>

          <Flex direction="column" gap="3">
            <Box>
              <Text as="div" size="1" color="gray" mb="1">
                Proctoring profile
              </Text>
              <Select.Root
                value={session.profile}
                onValueChange={handleProfileChange}
                disabled={profileSaving}
                size="2"
              >
                <Select.Trigger style={{ width: "100%" }} />
                <Select.Content position="popper">
                  {PROFILES.map((p) => (
                    <Select.Item key={p} value={p}>
                      {humanize(p)}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select.Root>
              <Text as="div" size="1" color="gray" mt="1">
                {profileSaving
                  ? "Recomputing scores…"
                  : PROFILE_HINTS[session.profile] || ""}
              </Text>
            </Box>

            <Separator size="4" />

            <Flex justify="between" align="center" gap="2">
              <Text size="1" color="gray">
                Liveness
              </Text>
              {session.liveness_passed === null ? (
                <Badge color="gray" variant="soft" size="1">
                  Not yet checked
                </Badge>
              ) : session.liveness_passed ? (
                <Badge color="jade" variant="soft" size="1">
                  Passed
                </Badge>
              ) : (
                <Badge color="red" variant="soft" size="1">
                  Failed
                </Badge>
              )}
            </Flex>

            <Flex justify="between" align="center" gap="2">
              <Text size="1" color="gray">
                Camera at start
              </Text>
              {!session.environment_check ? (
                <Badge color="gray" variant="soft" size="1">
                  Not recorded
                </Badge>
              ) : session.environment_check.passed ? (
                <Badge color="jade" variant="soft" size="1">
                  Clean
                </Badge>
              ) : (
                <Tooltip
                  content={session.environment_check.issues
                    .map((i) => humanize(i.check))
                    .join(", ")}
                >
                  <Badge color="amber" variant="soft" size="1">
                    {session.environment_check.issues.length} issue
                    {session.environment_check.issues.length === 1 ? "" : "s"}
                  </Badge>
                </Tooltip>
              )}
            </Flex>
          </Flex>

          {/* Camera trouble at the start is the most common innocent
              explanation for a pile of vision flags, so say it plainly
              rather than leaving it as a badge to interpret. */}
          {session.environment_check && !session.environment_check.passed && (
            <Callout.Root color="amber" variant="surface" size="1" mt="3">
              <Callout.Icon>
                <ExclamationTriangleIcon />
              </Callout.Icon>
              <Callout.Text size="1">
                This camera had quality problems before the exam began — weigh
                camera-based flags accordingly.
              </Callout.Text>
            </Callout.Root>
          )}
        </Card>
      </Grid>

      <Text as="div" size="3" weight="bold" mb="3">
        Flag timeline
      </Text>

      {reviewError && (
        <Callout.Root color="red" variant="surface" size="1" mb="3">
          <Callout.Icon>
            <ExclamationTriangleIcon />
          </Callout.Icon>
          <Callout.Text>{reviewError}</Callout.Text>
        </Callout.Root>
      )}
      <EventTimeline events={events} onReview={handleReview} />
    </AppShell>
  );
}
