import { Button, Card, Text, TextArea } from "@radix-ui/themes";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import AppShell, { BackLink, PageHeading } from "../components/AppShell";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "../components/PageState";
import { eventLabel, formatDateTime, formatDuration } from "../lib/format";
import { explainEvent, getIntegrityReport } from "../services/exams";

export default function IntegrityReport() {
  const { sessionId } = useParams();
  const [events, setEvents] = useState(null);
  const [error, setError] = useState("");
  const [drafts, setDrafts] = useState({});
  const [submitting, setSubmitting] = useState({});

  useEffect(() => {
    getIntegrityReport(sessionId)
      .then(setEvents)
      .catch(() => setError("We couldn’t load this page. Refresh to try again."));
  }, [sessionId]);

  async function submitExplanation(eventId) {
    const text = (drafts[eventId] || "").trim();
    if (!text) return;
    setSubmitting((prev) => ({ ...prev, [eventId]: true }));
    try {
      const updated = await explainEvent(eventId, text);
      setEvents((prev) => prev.map((e) => (e.id === eventId ? updated : e)));
    } catch {
      setError("Your note wasn’t saved. The 48 hours may have passed.");
    } finally {
      setSubmitting((prev) => ({ ...prev, [eventId]: false }));
    }
  }

  return (
    <AppShell size="2">
      <BackLink to={`/exam/session/${sessionId}/result`}>Your result</BackLink>
      <PageHeading
        title="What was flagged"
        description="A flag means a person will take a look. It doesn’t mean you did anything wrong. You have 48 hours after the exam to explain, and your proctor reads your note before deciding."
      />

      {error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorPanel title="That didn’t work" message={error} />
        </div>
      )}
      {!error && events === null && <LoadingPanel label="Loading your report" />}
      {events?.length === 0 && (
        <EmptyPanel title="Nothing was flagged" message="There’s nothing for you to explain." />
      )}

      <div style={{ display: "grid", gap: 14 }}>
        {events?.map((e) => (
          <EventItem
            key={e.id}
            event={e}
            draft={drafts[e.id] || ""}
            onDraftChange={(value) => setDrafts((prev) => ({ ...prev, [e.id]: value }))}
            submitting={!!submitting[e.id]}
            onSubmit={() => submitExplanation(e.id)}
          />
        ))}
      </div>
    </AppShell>
  );
}

function EventItem({ event, draft, onDraftChange, submitting, onSubmit }) {
  const duration = formatDuration(event.duration_seconds);
  const label = eventLabel(event.event_type);

  return (
    <Card size="3">
      <h2 className="ov-title" data-size="s">
        {label}
      </h2>
      <Text as="p" color="gray" style={{ margin: "4px 0 16px" }}>
        {formatDateTime(event.started_at)}
        {duration && `, for about ${duration}`}
      </Text>

      {event.student_explanation ? (
        <div className="ov-note">
          <Text as="div" weight="medium">
            You wrote
          </Text>
          {event.student_explanation}
        </div>
      ) : (
        <>
          <TextArea
            placeholder="What was happening? You can leave this empty."
            aria-label={`Your note about: ${label}`}
            value={draft}
            onChange={(ev) => onDraftChange(ev.target.value)}
            rows={2}
            size="3"
            mb="3"
          />
          <Button variant="soft" onClick={onSubmit} loading={submitting} disabled={!draft.trim()}>
            Send to my proctor
          </Button>
        </>
      )}
    </Card>
  );
}
