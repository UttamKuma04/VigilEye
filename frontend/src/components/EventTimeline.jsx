import { Button, Flex, Table, Text, Tooltip } from "@radix-ui/themes";
import {
  eventDetails,
  eventLabel,
  formatClock,
  formatDuration,
  formatRelative,
} from "../lib/format";
import EvidenceStrip from "./EvidenceStrip";

export default function EventTimeline({ events, onReview }) {
  return (
    <Table.Root className="vg-console vg-stack">
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeaderCell>What happened</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>When</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>How sure</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell align="right">Score</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>Pictures</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell>Your decision</Table.ColumnHeaderCell>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {events.map((e) => (
          <EventRow key={e.id} event={e} onReview={onReview} />
        ))}
      </Table.Body>
    </Table.Root>
  );
}

function EventRow({ event: e, onReview }) {
  const label = eventLabel(e.event_type);
  const duration = formatDuration(e.duration_seconds);
  return (
    <Table.Row>
      <Table.Cell>
        <Text as="div" size="3" weight="medium">
          {label}
        </Text>
        {/* No sound is ever kept, so for a voice these lines are the evidence. */}
        {eventDetails(e.metadata).map((line) => (
          <Text key={line} as="div" color="gray">
            {line}
          </Text>
        ))}
      </Table.Cell>
      <Table.Cell>
        <Tooltip content={formatClock(e.started_at)}>
          <Text as="div">{formatRelative(e.started_at)}</Text>
        </Tooltip>
        <Text as="div" color="gray">
          {duration ? `for ${duration}` : "still going on"}
        </Text>
      </Table.Cell>
      <Table.Cell className="vg-tnum" data-label="Sure">{Math.round((e.confidence ?? 0) * 100)}%</Table.Cell>
      <Table.Cell align="right" data-label="Score">
        <Text size="4" className="vg-num">
          +{e.score}
        </Text>
      </Table.Cell>
      <Table.Cell>
        <EvidenceStrip frames={e.evidence_frames || []} label={label} startedAt={e.started_at} />
      </Table.Cell>
      <Table.Cell>
        {/* Next to the buttons, because it should be read before deciding. */}
        {e.student_explanation && (
          <div className="ov-note" style={{ maxWidth: "18rem", marginBottom: 10 }}>
            <Text as="div" weight="medium">
              The student says
            </Text>
            {e.student_explanation}
          </div>
        )}
        {e.review_status === "PENDING" ? (
          <Flex gap="2">
            <Button onClick={() => onReview(e.id, "CONFIRMED")} aria-label={`Confirm: ${label}`}>
              Confirm
            </Button>
            <Button
              variant="soft"
              onClick={() => onReview(e.id, "DISMISSED")}
              aria-label={`Dismiss: ${label}`}
            >
              Dismiss
            </Button>
          </Flex>
        ) : (
          <Text weight="medium">{e.review_status === "CONFIRMED" ? "Confirmed" : "Dismissed"}</Text>
        )}
      </Table.Cell>
    </Table.Row>
  );
}
