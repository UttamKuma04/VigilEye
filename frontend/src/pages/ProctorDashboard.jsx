import { DesktopIcon } from "@radix-ui/react-icons";
import {
  Box,
  Card,
  Flex,
  SegmentedControl,
  Separator,
  Table,
  Text,
  Tooltip,
  VisuallyHidden,
} from "@radix-ui/themes";
import { useEffect, useRef, useState } from "react";
import AppShell from "../components/AppShell";
import { EmptyPanel, LoadingRows } from "../components/PageState";
import StudentRow from "../components/StudentRow";
import { listSessions } from "../services/proctor";
import { ProctorSocket } from "../services/websocket";

const POLL_MS = 8000;
const STATUS_FILTERS = [
  { value: "ALL", label: "All" },
  { value: "ACTIVE", label: "Live" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "AUTO_SUBMITTED", label: "Timed out" },
  { value: "TERMINATED", label: "Terminated" },
];

export default function ProctorDashboard() {
  const [sessions, setSessions] = useState(null);
  // SegmentedControl needs a non-empty value, so "all" is a sentinel here
  // and is translated back to `undefined` for the API.
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [wsConnected, setWsConnected] = useState(false);
  const socketRef = useRef(null);
  const sessionsRef = useRef(sessions);
  const statusFilterRef = useRef(statusFilter);
  sessionsRef.current = sessions;
  statusFilterRef.current = statusFilter;

  function refresh() {
    const filter = statusFilterRef.current;
    listSessions(filter === "ALL" ? undefined : filter).then(setSessions);
  }

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, POLL_MS);
    return () => clearInterval(interval);
  }, [statusFilter]);

  useEffect(() => {
    const token = localStorage.getItem("access");
    const socket = new ProctorSocket({
      token,
      onStatusChange: (status) => setWsConnected(status === "CONNECTED"),
      onMessage: (msg) => {
        const known = (sessionsRef.current ?? []).some((s) => s.id === msg.session_id);
        if (!known) {
          // A session we don't currently have (new, or just changed into/out
          // of the current filter) — re-fetch rather than silently drop the
          // update, so a student starting or submitting an exam is reflected
          // without a manual page reload.
          refresh();
          return;
        }
        setSessions((prev) =>
          prev.map((s) => {
            if (s.id !== msg.session_id) return s;
            if (msg.kind === "score_update") {
              return { ...s, current_score: msg.score, peak_score: msg.peak_score, risk_level: msg.level };
            }
            if (msg.kind === "connection") {
              return { ...s, connection_status: msg.status };
            }
            return s;
          })
        );
      },
    });
    socketRef.current = socket;
    return () => socket.close();
  }, []);

  const rows = sessions ?? [];

  const counts = rows.reduce(
    (acc, s) => {
      acc.total += 1;
      acc[s.risk_level] = (acc[s.risk_level] || 0) + 1;
      if (s.connection_status !== "CONNECTED") acc.disconnected += 1;
      return acc;
    },
    { total: 0, disconnected: 0 }
  );

  // Highest score first: the console's whole job is putting the session
  // that needs attention at the top of the screen.
  const sorted = [...rows].sort((a, b) => b.current_score - a.current_score);

  return (
    <AppShell eyebrow="Proctor console" size="4" actions={<LiveIndicator live={wsConnected} />}>
      <Flex align="baseline" justify="between" gap="3" wrap="wrap" mb="3">
        <Text size="5" weight="bold" style={{ letterSpacing: "-0.02em" }}>
          Live sessions
        </Text>
        <Text size="1" color="gray">
          Highest suspicion first
        </Text>
      </Flex>

      <SummaryStrip counts={counts} />

      <Flex justify="between" align="center" gap="3" mt="4" mb="2" wrap="wrap">
        <SegmentedControl.Root value={statusFilter} onValueChange={setStatusFilter} size="1">
          {STATUS_FILTERS.map((f) => (
            <SegmentedControl.Item key={f.value} value={f.value}>
              {f.label}
            </SegmentedControl.Item>
          ))}
        </SegmentedControl.Root>

        {sessions !== null && (
          <Text size="1" color="gray" className="vg-tnum">
            {sorted.length} shown
          </Text>
        )}
      </Flex>

      {sessions === null ? (
        <Card size="3">
          <LoadingRows rows={6} columns={6} label="Loading sessions" />
        </Card>
      ) : sorted.length === 0 ? (
        <EmptyPanel
          icon={<DesktopIcon width="20" height="20" />}
          title="No sessions match this filter"
          message={
            statusFilter === "ALL"
              ? "Nobody is sitting an exam right now. Sessions appear here the moment a student starts."
              : "Try the All filter to see every session."
          }
        />
      ) : (
        <Box className="vg-console">
          <Table.Root variant="surface" size="1">
            <Table.Header>
              <Table.Row>
                <Table.ColumnHeaderCell>Student</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell>Exam</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell>Status</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell>Suspicion</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell align="right">Peak</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell align="right">
                  <VisuallyHidden>Open session</VisuallyHidden>
                </Table.ColumnHeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {sorted.map((s) => (
                <StudentRow key={s.id} session={s} />
              ))}
            </Table.Body>
          </Table.Root>
        </Box>
      )}
    </AppShell>
  );
}

/**
 * One line instead of five cards.
 *
 * A grid of equal tiles gives "0 high risk" the same weight as "4 high risk"
 * and spends a third of the first screen doing it. Here the total anchors the
 * left, the risk counts sit together so they can be compared, and a zero
 * recedes to gray — the console should look calm when it is calm.
 */
function SummaryStrip({ counts }) {
  return (
    <Card size="2">
      <Flex align="center" gap="4" wrap="wrap">
        <Stat label="Sessions" value={counts.total} size="6" />

        <Separator orientation="vertical" size="2" />

        <Stat label="Normal" value={counts.NORMAL || 0} />
        <Stat label="Medium" value={counts.MEDIUM || 0} tone="amber" />
        <Stat label="High" value={counts.HIGH || 0} tone="red" />

        <Separator orientation="vertical" size="2" />

        <Stat label="Disconnected" value={counts.disconnected} tone="amber" />
      </Flex>
    </Card>
  );
}

function Stat({ label, value, tone, size = "4" }) {
  const zero = !value;
  return (
    <Box>
      <Text
        as="div"
        size="1"
        color="gray"
        style={{ textTransform: "uppercase", letterSpacing: "0.07em", fontSize: 10 }}
      >
        {label}
      </Text>
      <Text
        as="div"
        className="vg-stat-value vg-num"
        data-zero={zero}
        size={size}
        weight="bold"
        color={zero ? undefined : tone}
      >
        {value}
      </Text>
    </Box>
  );
}

/**
 * Whether the console is actually live is the one thing a proctor must be
 * able to trust, so it sits in the top bar rather than inline with the data.
 */
function LiveIndicator({ live }) {
  return (
    <Tooltip
      content={
        live
          ? "Receiving score and connection updates in real time"
          : "Reconnecting — the table still refreshes every few seconds"
      }
    >
      <Flex align="center" gap="2">
        <Box
          className="vg-pulse"
          data-live={live}
          style={{ color: live ? "var(--jade-9)" : "var(--amber-9)" }}
          aria-hidden="true"
        />
        <Text size="1" color="gray">
          {live ? "Live" : "Reconnecting"}
        </Text>
      </Flex>
    </Tooltip>
  );
}
