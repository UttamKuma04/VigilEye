import { Avatar, Badge, Box, Flex, Table, Text } from "@radix-ui/themes";
import { useNavigate } from "react-router-dom";
import { initials, personName, statusLabel, statusTone } from "../lib/format";
import RiskMeter from "./RiskMeter";

export default function StudentRow({ session }) {
  const navigate = useNavigate();
  const connected = session.connection_status === "CONNECTED";
  const name = personName(session);
  const open = () => navigate(`/proctor/sessions/${session.id}`);

  return (
    <Table.Row
      className="vg-row-link"
      onClick={open}
      // The row was already clickable but unreachable without a mouse.
      tabIndex={0}
      role="link"
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      }}
    >
      <Table.Cell>
        <Flex align="center" gap="2">
          <Avatar size="1" radius="full" fallback={initials(name)} color="gray" variant="soft" />
          <Text size="2" weight="medium">
            {name}
          </Text>
        </Flex>
      </Table.Cell>

      <Table.Cell>
        <Text size="2" color="gray">
          {session.exam}
        </Text>
      </Table.Cell>

      <Table.Cell>
        <Badge color={statusTone(session.status)} variant="soft" size="1">
          {statusLabel(session.status)}
        </Badge>
      </Table.Cell>

      <Table.Cell>
        <RiskMeter score={session.current_score} level={session.risk_level} />
      </Table.Cell>

      <Table.Cell align="right">
        <Text size="2" color="gray" className="vg-num">
          {session.peak_score}
        </Text>
      </Table.Cell>

      <Table.Cell>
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
      </Table.Cell>
    </Table.Row>
  );
}
