import { ChevronRightIcon, ExclamationTriangleIcon } from "@radix-ui/react-icons";
import { Avatar, Badge, Box, Flex, Table, Text, Tooltip } from "@radix-ui/themes";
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
      // Drives the coloured edge on the first cell. The only decoration in
      // the table, and it marks the rows that need a decision.
      data-risk={session.risk_level}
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
          {/* Silent while connected. A green dot on every row would be noise;
              a dropped feed is the only state worth interrupting a scan for. */}
          {!connected && (
            <Tooltip content="This student's feed has dropped">
              <Box style={{ color: "var(--red-11)", display: "flex" }}>
                <ExclamationTriangleIcon width="13" height="13" />
              </Box>
            </Tooltip>
          )}
        </Flex>
      </Table.Cell>

      <Table.Cell>
        <Text size="2" color="gray" truncate>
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
        <Tooltip content="Highest score reached in this session">
          <Text size="2" color="gray" className="vg-num">
            {session.peak_score}
          </Text>
        </Tooltip>
      </Table.Cell>

      <Table.Cell align="right">
        <Box style={{ color: "var(--gray-9)", display: "inline-flex" }}>
          <ChevronRightIcon />
        </Box>
      </Table.Cell>
    </Table.Row>
  );
}
