import { ChevronRightIcon } from "@radix-ui/react-icons";
import { Table, Text } from "@radix-ui/themes";
import { useNavigate } from "react-router-dom";
import { personName, statusLabel } from "../lib/format";
import RiskMeter from "./RiskMeter";

export default function StudentRow({ session }) {
  const navigate = useNavigate();
  const connected = session.connection_status === "CONNECTED";
  const open = () => navigate(`/proctor/sessions/${session.id}`);

  return (
    <Table.Row
      className="vg-row-link"
      data-risk={session.risk_level}
      onClick={open}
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
        <Text as="div" size="3" weight="medium">
          {personName(session)}
        </Text>
        {/* Only worth saying when it is wrong. */}
        {!connected && session.status === "ACTIVE" && (
          <Text as="div" color="red">
            Lost connection
          </Text>
        )}
      </Table.Cell>
      <Table.Cell>{session.exam}</Table.Cell>
      <Table.Cell>{statusLabel(session.status)}</Table.Cell>
      <Table.Cell>
        <RiskMeter score={session.current_score} level={session.risk_level} />
      </Table.Cell>
      <Table.Cell align="right" className="vg-tnum" data-label="Highest">
        {session.peak_score}
      </Table.Cell>
      <Table.Cell align="right">
        <ChevronRightIcon width="20" height="20" />
      </Table.Cell>
    </Table.Row>
  );
}
