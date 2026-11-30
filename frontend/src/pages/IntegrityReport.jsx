import {
  CheckCircledIcon,
  DesktopIcon,
  EyeOpenIcon,
  LightningBoltIcon,
  PersonIcon,
  SpeakerLoudIcon,
} from "@radix-ui/react-icons";
import {
  Badge,
  Box,
  Button,
  Card,
  Flex,
  Separator,
  Text,
  TextArea,
  Tooltip,
} from "@radix-ui/themes";
import { useEffect, useState } from "react";
import AppShell, { BackLink, PageHeading } from "../components/AppShell";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "../components/PageState";
import {
  CHANNEL_LABELS,
  eventChannel,
  eventLabel,
  formatDateTime,
  formatDuration,
} from "../lib/format";
import { explainEvent, getIntegrityReport } from "../services/exams";
import { useParams } from "react-router-dom";

const CHANNEL_ICONS = {
  identity: PersonIcon,
  vision: EyeOpenIcon,
  audio: SpeakerLoudIcon,
  browser: DesktopIcon,
  behaviour: LightningBoltIcon,
  other: EyeOpenIcon,
};

export default function IntegrityReport() {
  const { sessionId } = useParams();
  const [events, setEvents] = useState(null);
  const [error, setError] = useState("");
  const [drafts, setDrafts] = useState({});
  const [submitting, setSubmitting] = useState({});

  useEffect(() => {
    getIntegrityReport(sessionId)
      .then(setEvents)
      .catch(() => setError("Could not load your monitoring report."));
  }, [sessionId]);

  async function submitExplanation(eventId) {
    const text = (drafts[eventId] || "").trim();
    if (!text) return;
    setSubmitting((prev) => ({ ...prev, [eventId]: true }));
    try {
      const updated = await explainEvent(eventId, text);
      setEvents((prev) => prev.map((e) => (e.id === eventId ? updated : e)));
    } catch {
      setError("Could not save your explanation. It may be outside the 48-hour window.");
    } finally {
      setSubmitting((prev) => ({ ...prev, [eventId]: false }));
    }
  }

  return (
    <AppShell eyebrow="Monitoring report" size="2">
      <BackLink to={`/exam/session/${sessionId}/result`}>Back to your result</BackLink>

      <PageHeading
        title="What was flagged during your exam"
        description="These are the moments VigilEye asked a human proctor to look at. A flag is not an accusation and carries no score — you can add your side to any of them for 48 hours, and your proctor reads it before deciding."
      />

      {error && <ErrorPanel title="Report unavailable" message={error} />}

      {!error && events === null && <LoadingPanel label="Loading your report" lines={4} />}

      {!error && events?.length === 0 && (
        <EmptyPanel
          icon={<CheckCircledIcon width="20" height="20" />}
          title="Nothing was flagged"
          message="Your exam ran clean from start to finish. There is nothing here to explain and nothing for a proctor to review."
        />
      )}

      {!error && events && events.length > 0 && (
        <Flex direction="column" gap="3">
          {events.map((e) => (
            <EventItem
              key={e.id}
              event={e}
              draft={drafts[e.id] || ""}
              onDraftChange={(value) =>
                setDrafts((prev) => ({ ...prev, [e.id]: value }))
              }
              submitting={!!submitting[e.id]}
              onSubmit={() => submitExplanation(e.id)}
            />
          ))}
        </Flex>
      )}
    </AppShell>
  );
}

function EventItem({ event, draft, onDraftChange, submitting, onSubmit }) {
  const channel = eventChannel(event.event_type);
  const Icon = CHANNEL_ICONS[channel];
  const duration = formatDuration(event.duration_seconds);

  return (
    <Card size="3">
      <Flex gap="3" align="start">
        <Flex
          align="center"
          justify="center"
          flexShrink="0"
          style={{
            width: "2rem",
            height: "2rem",
            borderRadius: "var(--radius-2)",
            background: "var(--gray-a3)",
            color: "var(--gray-11)",
          }}
        >
          <Icon width="16" height="16" />
        </Flex>

        <Box style={{ flex: 1, minWidth: 0 }}>
          <Flex align="center" justify="between" gap="3" wrap="wrap" mb="1">
            <Text as="div" size="3" weight="medium">
              {eventLabel(event.event_type)}
            </Text>
            <Tooltip content={formatDateTime(event.started_at)}>
              <Badge color="gray" variant="soft" size="1">
                {CHANNEL_LABELS[channel]}
              </Badge>
            </Tooltip>
          </Flex>

          <Text as="div" size="1" color="gray" mb="3">
            {formatDateTime(event.started_at)}
            {duration && <> · lasted about <span className="vg-tnum">{duration}</span></>}
          </Text>

          {event.student_explanation ? (
            <Box
              p="3"
              style={{
                borderRadius: "var(--radius-2)",
                background: "var(--accent-a2)",
                borderLeft: "2px solid var(--accent-8)",
              }}
            >
              <Text as="div" size="1" color="gray" mb="1">
                Your explanation
              </Text>
              <Text as="p" size="2" style={{ margin: 0 }}>
                {event.student_explanation}
              </Text>
            </Box>
          ) : (
            <>
              <Separator size="4" mb="3" />
              <Flex direction="column" gap="2" align="start">
                <TextArea
                  placeholder="Optional — if there is context your proctor should know, write it here."
                  value={draft}
                  onChange={(ev) => onDraftChange(ev.target.value)}
                  rows={2}
                  size="2"
                  style={{ width: "100%" }}
                />
                <Button
                  size="2"
                  variant="soft"
                  onClick={onSubmit}
                  loading={submitting}
                  disabled={!draft.trim()}
                >
                  Send to my proctor
                </Button>
              </Flex>
            </>
          )}
        </Box>
      </Flex>
    </Card>
  );
}
