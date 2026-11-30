import { DesktopIcon } from "@radix-ui/react-icons";
import {
  Box,
  Card,
  Flex,
  Grid,
  SegmentedControl,
  Table,
  Text,
  Tooltip,
} from "@radix-ui/themes";
import { useEffect, useRef, useState } from "react";
import AppShell, { PageHeading } from "../components/AppShell";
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
      <PageHeading
        title="Live sessions"
        description="Sorted by current suspicion score, so whatever needs you most is at the top. Open a session to see its flags and decide on them."
      />

      <Grid columns={{ initial: "2", sm: "3", md: "5" }} gap="3" mb="5">
        <Stat label="Sessions" value={counts.total} />
        <Stat label="Normal" value={counts.NORMAL || 0} />
        <Stat label="Medium risk" value={counts.MEDIUM || 0} tone="amber" />
        <Stat label="High risk" value={counts.HIGH || 0} tone="red" />
        <Stat
          label="Disconnected"
          value={counts.disconnected}
          tone={counts.disconnected > 0 ? "amber" : undefined}
        />
      </Grid>

      <Flex justify="between" align="center" gap="3" mb="3" wrap="wrap">
        <SegmentedControl.Root
          value={statusFilter}
          onValueChange={setStatusFilter}
          size="1"
        >
          {STATUS_FILTERS.map((f) => (
            <SegmentedControl.Item key={f.value} value={f.value}>
              {f.label}
            </SegmentedControl.Item>
          ))}
        </SegmentedControl.Root>

        <Text size="1" color="gray">
          Refreshes automatically
        </Text>
      </Flex>

      {sessions === null ? (
        <Card size="3">
          <LoadingRows rows={5} columns={6} label="Loading sessions" />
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
        <Table.Root variant="surface" size="1">
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeaderCell>Student</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Exam</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Status</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Suspicion now</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell align="right">Peak</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Connection</Table.ColumnHeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {sorted.map((s) => (
              <StudentRow key={s.id} session={s} />
            ))}
          </Table.Body>
        </Table.Root>
      )}
    </AppShell>
  );
}

function Stat({ label, value, tone }) {
  return (
    <Card size="2">
      <Text as="div" size="1" color="gray" mb="1">
        {label}
      </Text>
      <Text as="div" size="6" weight="bold" className="vg-num" color={tone}>
        {value}
      </Text>
    </Card>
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
