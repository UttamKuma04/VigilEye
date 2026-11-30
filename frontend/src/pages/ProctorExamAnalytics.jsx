import { CheckCircledIcon, InfoCircledIcon } from "@radix-ui/react-icons";
import {
  Badge,
  Box,
  Callout,
  Card,
  Flex,
  Grid,
  Table,
  Text,
  Tooltip,
} from "@radix-ui/themes";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import AppShell, { BackLink, PageHeading } from "../components/AppShell";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "../components/PageState";
import { getExamAnalytics } from "../services/proctor";

export default function ProctorExamAnalytics() {
  const { examId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getExamAnalytics(examId)
      .then(setData)
      .catch(() => setError("Could not load analytics for this exam."));
  }, [examId]);

  if (error) {
    return (
      <AppShell eyebrow="Answer analytics" size="4">
        <ErrorPanel title="Analytics unavailable" message={error} />
      </AppShell>
    );
  }

  if (!data) {
    return (
      <AppShell eyebrow="Answer analytics" size="4">
        <LoadingPanel label="Loading analytics" lines={4} />
      </AppShell>
    );
  }

  const flagged = Object.entries(data.flagged_students);

  return (
    <AppShell eyebrow="Answer analytics" size="4">
      <BackLink to="/proctor">Back to all sessions</BackLink>

      <PageHeading
        title="Answer-behaviour analytics"
        description="Statistical patterns across everyone who sat this paper. These are leads to look into, not findings — a pair of students can match by coincidence, and a fast correct answer can just mean somebody revised."
      />

      {/* The backend's own caveat, kept prominent rather than set in small
          italics at the bottom where it was before. */}
      {data.note && (
        <Callout.Root color="gray" variant="surface" size="1" mb="4">
          <Callout.Icon>
            <InfoCircledIcon />
          </Callout.Icon>
          <Callout.Text size="1">{data.note}</Callout.Text>
        </Callout.Root>
      )}

      <Grid columns={{ initial: "2", sm: "4" }} gap="3" mb="5">
        <Stat label="Students" value={data.student_count} />
        <Stat label="Questions" value={data.question_count} />
        <Stat
          label="Suspicious pairs"
          value={data.suspicious_pairs.length}
          tone={data.suspicious_pairs.length > 0 ? "amber" : undefined}
        />
        <Stat
          label="Flagged students"
          value={flagged.length}
          tone={flagged.length > 0 ? "amber" : undefined}
        />
      </Grid>

      <Section
        title="Pairs with identical wrong answers"
        hint="Two students getting the same questions wrong the same way. The z-score says how unusual that overlap is for this cohort — higher is more unusual."
      >
        {data.suspicious_pairs.length === 0 ? (
          <EmptyPanel
            icon={<CheckCircledIcon width="20" height="20" />}
            title="No statistical outliers"
            message="No pair of students matched each other's wrong answers more closely than chance would explain."
          />
        ) : (
          <Table.Root variant="surface" size="1">
            <Table.Header>
              <Table.Row>
                <Table.ColumnHeaderCell>Student A</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell>Student B</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell align="right">
                  Identical wrong answers
                </Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell align="right">Z-score</Table.ColumnHeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {data.suspicious_pairs.map((p, i) => (
                <Table.Row key={`${p.student_a}-${p.student_b}-${i}`}>
                  <Table.Cell>
                    <Text size="2" weight="medium">
                      {p.student_a}
                    </Text>
                  </Table.Cell>
                  <Table.Cell>
                    <Text size="2" weight="medium">
                      {p.student_b}
                    </Text>
                  </Table.Cell>
                  <Table.Cell align="right">
                    <Text size="2" className="vg-num">
                      {p.identical_wrong_answers}
                    </Text>
                  </Table.Cell>
                  <Table.Cell align="right">
                    <Tooltip content="Standard deviations above the cohort mean">
                      <Badge
                        color={p.z_score >= 3 ? "red" : "amber"}
                        variant="soft"
                        size="1"
                      >
                        <span className="vg-num">{p.z_score}</span>
                      </Badge>
                    </Tooltip>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        )}
      </Section>

      <Section
        title="Hard questions"
        hint="At least half the cohort got these wrong. A fast correct answer on one of them is what the next section looks for."
      >
        <Card size="3">
          {data.hard_questions.length === 0 ? (
            <Text size="2" color="gray">
              No question tripped up half the cohort.
            </Text>
          ) : (
            <Flex gap="2" wrap="wrap">
              {data.hard_questions.map((q) => (
                <Badge key={q} color="gray" variant="soft" size="2">
                  <span className="vg-num">Q{q}</span>
                </Badge>
              ))}
            </Flex>
          )}
        </Card>
      </Section>

      <Section
        title="Fast correct answers on hard questions"
        hint="Answered correctly and unusually quickly on questions most of the cohort got wrong."
      >
        {flagged.length === 0 ? (
          <EmptyPanel
            icon={<CheckCircledIcon width="20" height="20" />}
            title="Nobody flagged"
            message="No student answered a hard question both correctly and unusually fast."
          />
        ) : (
          <Card size="3">
            <Flex direction="column" gap="3">
              {flagged.map(([student, questions]) => (
                <Flex key={student} align="center" justify="between" gap="3" wrap="wrap">
                  <Text size="2" weight="medium">
                    Student {student}
                  </Text>
                  <Flex gap="1" wrap="wrap">
                    {questions.map((q) => (
                      <Badge key={q} color="amber" variant="soft" size="1">
                        <span className="vg-num">Q{q}</span>
                      </Badge>
                    ))}
                  </Flex>
                </Flex>
              ))}
            </Flex>
          </Card>
        )}
      </Section>
    </AppShell>
  );
}

function Section({ title, hint, children }) {
  return (
    <Box mb="5">
      <Text as="div" size="3" weight="bold" mb="1">
        {title}
      </Text>
      {hint && (
        <Text as="p" size="2" color="gray" style={{ margin: "0 0 12px", maxWidth: "72ch" }}>
          {hint}
        </Text>
      )}
      {children}
    </Box>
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
