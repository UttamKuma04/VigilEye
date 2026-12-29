import { Flex, SegmentedControl, Table, Text, Tooltip, VisuallyHidden } from "@radix-ui/themes";
import { useEffect, useRef, useState } from "react";
import AppShell, { PageHeading } from "../components/AppShell";
import { EmptyPanel, LoadingPanel } from "../components/PageState";
import StudentRow from "../components/StudentRow";
import { listSessions } from "../services/proctor";
import { ProctorSocket } from "../services/websocket";

const POLL_MS = 8000;
const STATUS_FILTERS = [
  { value: "ALL", label: "All" },
  { value: "ACTIVE", label: "Taking it now" },
  { value: "SUBMITTED", label: "Handed in" },
  { value: "AUTO_SUBMITTED", label: "Ran out of time" },
  { value: "TERMINATED", label: "Ended early" },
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
    <AppShell size="4" actions={<LiveIndicator live={wsConnected} />}>
      <PageHeading
        title="Who needs a look?"
        description="Students with the most flagged activity are at the top. Open one to see what happened."
      />

      <dl className="pr-panel pr-counts">
        <Count label="Students" value={counts.total} />
        <Count label="High" value={counts.HIGH || 0} alert />
        <Count label="Medium" value={counts.MEDIUM || 0} alert />
        <Count label="Normal" value={counts.NORMAL || 0} />
        <Count label="Not connected" value={counts.disconnected} />
      </dl>

      <Flex mt="5" mb="3" style={{ overflowX: "auto" }}>
        <SegmentedControl.Root value={statusFilter} onValueChange={setStatusFilter} aria-label="Show">
          {STATUS_FILTERS.map((f) => (
            <SegmentedControl.Item key={f.value} value={f.value}>
              {f.label}
            </SegmentedControl.Item>
          ))}
        </SegmentedControl.Root>
      </Flex>

      {sessions === null ? (
        <LoadingPanel label="Loading students" />
      ) : sorted.length === 0 ? (
        <EmptyPanel
          title="Nobody here"
          message={
            statusFilter === "ALL"
              ? "Students show up as soon as they start an exam."
              : "No students match this. Choose All to see everyone."
          }
        />
      ) : (
        <Table.Root className="vg-console vg-stack">
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeaderCell>Student</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Exam</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Status</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Score now</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell align="right">Highest</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>
                <VisuallyHidden>Open</VisuallyHidden>
              </Table.ColumnHeaderCell>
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

function Count({ label, value, alert = false }) {
  return (
    <div data-zero={!value} data-alert={alert}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/** Whether this page is really live is the thing a proctor has to trust. */
function LiveIndicator({ live }) {
  return (
    <Tooltip
      content={live ? "Updates arrive as they happen" : "Reconnecting. The list still refreshes every few seconds"}
    >
      <Flex align="center" gap="2">
        <span
          className="vg-pulse"
          data-live={live}
          style={{ color: live ? "var(--blue)" : "var(--rust)" }}
          aria-hidden="true"
        />
        <Text weight="medium">{live ? "Live" : "Reconnecting"}</Text>
      </Flex>
    </Tooltip>
  );
}
