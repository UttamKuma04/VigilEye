import { Button, Card, Flex, Text } from "@radix-ui/themes";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/AppShell";
import PageHero from "../components/PageHero";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "../components/PageState";
import { useAuth } from "../context/AuthContext";
import { listExams } from "../services/exams";

export default function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [exams, setExams] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    listExams()
      .then(setExams)
      .catch(() => setError("Refresh the page to try again."));
  }, []);

  const firstName = (user.full_name || user.username).split(" ")[0];

  return (
    <AppShell
      hero={
        <PageHero title={`Hello, ${firstName}`} mood="happy">
          <p>Take an exam your school has opened for you, or practise an interview out loud.</p>
        </PageHero>
      }
    >
      <Flex direction="column" gap="7">
        <section>
          <h2 className="ov-title" style={{ marginBottom: 16 }}>
            Your exams
          </h2>
          {error && <ErrorPanel title="We couldn’t load your exams" message={error} />}
          {!error && exams === null && <LoadingPanel label="Loading your exams" />}
          {!error && exams?.length === 0 && (
            <EmptyPanel
              title="No exams for now"
              message="When your school opens one for you, it will show up here."
            />
          )}
          <Flex direction="column" gap="3">
            {exams?.map((exam) => (
              <ExamCard
                key={exam.id}
                exam={exam}
                onStart={() => navigate(`/exam/${exam.id}/instructions`)}
              />
            ))}
          </Flex>
        </section>

        <section className="db-practice">
          <div>
            <h2 className="ov-title">Practise an interview</h2>
            <Text as="p">
              Talk through backend questions out loud and get a written report. It has nothing to do
              with your exams.
            </Text>
          </div>
          <Button size="3" onClick={() => navigate("/interviews")}>
            Start practising
          </Button>
        </section>
      </Flex>
    </AppShell>
  );
}

function ExamCard({ exam, onStart }) {
  return (
    <Card size="3">
      <Flex align="center" justify="between" gap="4" wrap="wrap">
        <div style={{ flex: "1 1 18rem" }}>
          <h3 className="ov-title" data-size="s">
            {exam.title}
          </h3>
          {exam.description && (
            <Text as="p" style={{ margin: "6px 0 0", maxWidth: "60ch" }}>
              {exam.description}
            </Text>
          )}
          <Text as="p" color="gray" style={{ margin: "6px 0 0" }}>
            {exam.duration_minutes} minutes
          </Text>
        </div>
        <Button size="3" onClick={onStart}>
          Get ready
        </Button>
      </Flex>
    </Card>
  );
}
