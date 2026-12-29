import { Callout, Card, Table, Text } from "@radix-ui/themes";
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
      .catch(() => setError("Refresh the page to try again."));
  }, [examId]);

  if (!data) {
    return (
      <AppShell size="4">
        <BackLink to="/proctor">All students</BackLink>
        {error ? (
          <ErrorPanel title="We couldn’t compare the answers" message={error} />
        ) : (
          <LoadingPanel label="Comparing answers" />
        )}
      </AppShell>
    );
  }

  const quick = Object.entries(data.flagged_students);
  const pairs = data.suspicious_pairs;

  return (
    <AppShell size="4">
      <BackLink to="/proctor">All students</BackLink>
      <PageHeading
        title="Compare answers"
        description="Patterns across everyone who took this exam. They tell you where to look, not what happened. Two students can match by chance, and a quick right answer may just mean someone studied."
      />

      <dl className="pr-panel pr-counts" style={{ marginBottom: 40 }}>
        <Count label="Students" value={data.student_count} />
        <Count label="Questions" value={data.question_count} />
        <Count label="Matching pairs" value={pairs.length} alert />
        <Count label="Quick on hard questions" value={quick.length} alert />
      </dl>

      {data.note && (
        <Callout.Root size="2" mb="6">
          <Callout.Text>{data.note}</Callout.Text>
        </Callout.Root>
      )}

      <Section
        title="Same wrong answers"
        hint="Two students who got the same questions wrong in the same way. The higher the last number, the less likely it is to be chance. Above 3 is rare."
      >
        {pairs.length === 0 ? (
          <EmptyPanel title="No matches" message="Nobody’s wrong answers matched more than chance would explain." />
        ) : (
          <Table.Root className="vg-console">
            <Table.Header>
              <Table.Row>
                <Table.ColumnHeaderCell>Student</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell>Matches with</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell align="right">Same wrong answers</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell align="right">How unusual (z-score)</Table.ColumnHeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {pairs.map((p, i) => (
                <Table.Row key={`${p.student_a}-${p.student_b}-${i}`} data-risk={p.z_score >= 3 ? "HIGH" : undefined}>
                  <Table.Cell>{p.student_a}</Table.Cell>
                  <Table.Cell>{p.student_b}</Table.Cell>
                  <Table.Cell align="right" className="vg-tnum">
                    {p.identical_wrong_answers}
                  </Table.Cell>
                  <Table.Cell align="right">
                    <Text size="4" className="vg-num">
                      {p.z_score}
                    </Text>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        )}
      </Section>

      <Section title="Hard questions" hint="At least half the students got these wrong.">
        <Card size="3">
          {data.hard_questions.length === 0
            ? "No question caught out half the students."
            : data.hard_questions.map((q) => `Question ${q}`).join(", ")}
        </Card>
      </Section>

      <Section title="Quick and right on hard questions" hint="Right answers that came unusually fast.">
        {quick.length === 0 ? (
          <EmptyPanel title="Nobody" message="No one answered a hard question both correctly and unusually fast." />
        ) : (
          <Card size="3">
            <ul className="ov-facts">
              {quick.map(([student, questions]) => (
                <li key={student}>
                  <strong>Student {student}</strong>
                  {questions.map((q) => `Question ${q}`).join(", ")}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </Section>
    </AppShell>
  );
}

function Section({ title, hint, children }) {
  return (
    <section style={{ marginBottom: 44 }}>
      <h2 className="ov-title">{title}</h2>
      <Text as="p" style={{ margin: "6px 0 16px", maxWidth: "68ch" }}>
        {hint}
      </Text>
      {children}
    </section>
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
