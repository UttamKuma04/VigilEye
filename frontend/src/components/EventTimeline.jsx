import {
  CheckIcon,
  Cross2Icon,
  DesktopIcon,
  EyeOpenIcon,
  LightningBoltIcon,
  PersonIcon,
  SpeakerLoudIcon,
} from "@radix-ui/react-icons";
import { Badge, Box, Button, Flex, Table, Text, Tooltip } from "@radix-ui/themes";
import {
  CHANNEL_LABELS,
  eventChannel,
  eventDetails,
  eventLabel,
  formatClock,
  formatDuration,
  formatRelative,
  reviewTone,
} from "../lib/format";
import EvidenceStrip from "./EvidenceStrip";

const CHANNEL_ICONS = {
  identity: PersonIcon,
  vision: EyeOpenIcon,
  audio: SpeakerLoudIcon,
  browser: DesktopIcon,
  behaviour: LightningBoltIcon,
  other: EyeOpenIcon,
};

export default function EventTimeline({ events, onReview }) {
  return (
    // vg-console: shared column-header treatment and sticky header, so the
    // session view and the session list read as one tool.
    <Box className="vg-console">
      <Table.Root variant="surface" size="1">
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeaderCell>When</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell>What was flagged</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell>Lasted</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell>Certainty</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell align="right">Score</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell>Evidence</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell>Decision</Table.ColumnHeaderCell>
          </Table.Row>
        </Table.Header>

        <Table.Body>
          {events.map((e) => {
            const channel = eventChannel(e.event_type);
            const Icon = CHANNEL_ICONS[channel];
            const duration = formatDuration(e.duration_seconds);

            return (
              <Table.Row key={e.id}>
                <Table.Cell>
                  {/* Relative time answers "is this now?"; the exact clock is
                      one hover away for anyone writing it up. */}
                  <Tooltip content={formatClock(e.started_at)}>
                    <Text size="1" color="gray">
                      {formatRelative(e.started_at)}
                    </Text>
                  </Tooltip>
                </Table.Cell>

                <Table.Cell>
                  <Flex align="center" gap="2">
                    <Tooltip content={CHANNEL_LABELS[channel]}>
                      <Box style={{ color: "var(--gray-10)", display: "flex" }}>
                        <Icon width="14" height="14" />
                      </Box>
                    </Tooltip>
                    <Text size="2" weight="medium">
                      {eventLabel(e.event_type)}
                    </Text>
                  </Flex>

                  {/* The findings behind the flag. For a voice event these are
                      the only evidence there is — no audio is ever stored. */}
                  {eventDetails(e.metadata).map((line) => (
                    <Text key={line} as="div" size="1" color="gray" mt="1">
                      {line}
                    </Text>
                  ))}
                </Table.Cell>

                <Table.Cell>
                  {duration ? (
                    <Text size="1" color="gray" className="vg-tnum">
                      {duration}
                    </Text>
                  ) : (
                    <Badge color="jade" variant="soft" size="1">
                      ongoing
                    </Badge>
                  )}
                </Table.Cell>

                <Table.Cell>
                  <Certainty value={e.confidence} />
                </Table.Cell>

                <Table.Cell align="right">
                  <Text size="2" weight="medium" className="vg-num">
                    +{e.score}
                  </Text>
                </Table.Cell>

                <Table.Cell>
                  <EvidenceStrip
                    frames={e.evidence_frames || []}
                    label={eventLabel(e.event_type)}
                    startedAt={e.started_at}
                  />
                </Table.Cell>

                <Table.Cell>
                  <Flex direction="column" gap="2" align="start">
                    {e.review_status === "PENDING" ? (
                      <Flex gap="2">
                        <Button
                          size="1"
                          variant="soft"
                          color="red"
                          onClick={() => onReview(e.id, "CONFIRMED")}
                        >
                          <CheckIcon /> Confirm
                        </Button>
                        <Button
                          size="1"
                          variant="soft"
                          color="gray"
                          onClick={() => onReview(e.id, "DISMISSED")}
                        >
                          <Cross2Icon /> Dismiss
                        </Button>
                      </Flex>
                    ) : (
                      <Badge color={reviewTone(e.review_status)} variant="soft" size="1">
                        {e.review_status === "CONFIRMED" ? "Confirmed" : "Dismissed"}
                      </Badge>
                    )}

                    {/* The student's reply belongs next to the decision, not
                        in a separate screen the proctor has to remember to
                        open — it exists to be read before deciding. */}
                    {e.student_explanation && (
                      <Box
                        p="2"
                        style={{
                          maxWidth: "15rem",
                          borderRadius: "var(--radius-2)",
                          background: "var(--accent-a2)",
                          borderLeft: "2px solid var(--accent-8)",
                        }}
                      >
                        <Text as="div" size="1" color="gray" mb="1">
                          Student says
                        </Text>
                        <Text as="div" size="1">
                          {e.student_explanation}
                        </Text>
                      </Box>
                    )}
                  </Flex>
                </Table.Cell>
              </Table.Row>
            );
          })}

          {events.length === 0 && (
            <Table.Row>
              <Table.Cell colSpan={7}>
                <Text size="2" color="gray">
                  Nothing flagged in this session yet.
                </Text>
              </Table.Cell>
            </Table.Row>
          )}
        </Table.Body>
      </Table.Root>
    </Box>
  );
}

/**
 * Detector confidence shown as a percentage with a bar. "0.62" asks a
 * proctor to do the conversion themselves, and the bar makes a weak
 * signal obviously weak — which is exactly when a flag deserves a second
 * look before it is confirmed.
 */
function Certainty({ value }) {
  const pct = Math.round((value ?? 0) * 100);
  const tone = pct >= 80 ? "var(--gray-11)" : pct >= 50 ? "var(--amber-9)" : "var(--gray-8)";

  return (
    <Tooltip content={`Detector confidence ${pct}%`}>
      <Flex align="center" gap="2">
        <Box
          style={{
            width: "2.5rem",
            height: 4,
            borderRadius: 2,
            background: "var(--gray-a4)",
            overflow: "hidden",
          }}
        >
          <Box style={{ width: `${pct}%`, height: "100%", background: tone }} />
        </Box>
        <Text size="1" color="gray" className="vg-tnum">
          {pct}%
        </Text>
      </Flex>
    </Tooltip>
  );
}
