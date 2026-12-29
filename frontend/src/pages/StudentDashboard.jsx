import {
  ArrowRightIcon,
  ChatBubbleIcon,
  CheckCircledIcon,
  ClockIcon,
  FaceIcon,
  FileTextIcon,
} from "@radix-ui/react-icons";
import {
  Badge,
  Box,
  Button,
  Card,
  Flex,
  Separator,
  Text,
  Tooltip,
} from "@radix-ui/themes";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell, { PageHeading } from "../components/AppShell";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "../components/PageState";
import { useAuth } from "../context/AuthContext";
import { listExams } from "../services/exams";
import { getFaceStatus } from "../services/face";

export default function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [exams, setExams] = useState(null);
  const [enrolled, setEnrolled] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    listExams()
      .then(setExams)
      .catch(() => setError("Could not load exams."));
    getFaceStatus()
      .then((s) => setEnrolled(s.enrolled))
      .catch(() => setEnrolled(false));
  }, []);

  const firstName = (user.full_name || user.username).split(" ")[0];

  return (
    <AppShell eyebrow="Student" size="3">
      <PageHeading
        title={`Hello, ${firstName}`}
        description="Your scheduled exams are below. Check your camera and microphone before you start — the timer begins the moment you do."
      />

      {/* The face check gates everything else on this page, so it is the
          first thing resolved rather than a notice floating above a list
          of buttons that cannot be pressed. */}
      {enrolled === false && <EnrollmentPrompt onStart={() => navigate("/enroll-face")} />}
      {enrolled === true && <EnrollmentDone />}

      <Text as="div" size="3" weight="bold" mb="3" mt="5">
        Available exams
      </Text>

      {error && <ErrorPanel title="Exams unavailable" message={error} />}
      {!error && exams === null && <LoadingPanel label="Loading your exams" lines={2} />}

      {!error && exams?.length === 0 && (
        <EmptyPanel
          icon={<FileTextIcon width="20" height="20" />}
          title="No exams scheduled"
          message="When your institution opens an exam for you, it will appear here. Nothing to do until then."
        />
      )}

      {!error && exams && exams.length > 0 && (
        <Flex direction="column" gap="3">
          {exams.map((exam) => (
            <ExamCard
              key={exam.id}
              exam={exam}
              locked={!enrolled}
              onStart={() => navigate(`/exam/${exam.id}/instructions`)}
            />
          ))}
        </Flex>
      )}

      <Text as="div" size="3" weight="bold" mb="3" mt="6">
        Practice
      </Text>
      <InterviewCard onOpen={() => navigate("/interviews")} />
    </AppShell>
  );
}

function ExamCard({ exam, locked, onStart }) {
  const startButton = (
    <Button size="3" disabled={locked} onClick={onStart}>
      Start <ArrowRightIcon />
    </Button>
  );

  return (
    <Card size="3">
      <Flex align="center" justify="between" gap="4" wrap="wrap">
        <Box style={{ minWidth: "16rem", flex: 1 }}>
          <Text as="div" size="4" weight="bold" mb="1">
            {exam.title}
          </Text>
          {exam.description && (
            <Text as="p" size="2" color="gray" style={{ margin: "0 0 10px", maxWidth: "60ch" }}>
              {exam.description}
            </Text>
          )}
          <Flex align="center" gap="2">
            <Badge color="gray" variant="soft" size="1">
              <ClockIcon />
              <span className="vg-tnum">{exam.duration_minutes} min</span>
            </Badge>
          </Flex>
        </Box>

        {/* A disabled button with no explanation is a dead end. */}
        {locked ? (
          <Tooltip content="Complete your face check first">
            <Box>{startButton}</Box>
          </Tooltip>
        ) : (
          startButton
        )}
      </Flex>
    </Card>
  );
}

function InterviewCard({ onOpen }) {
  return (
    <Card size="3">
      <Flex align="center" justify="between" gap="4" wrap="wrap">
        <Box style={{ minWidth: "16rem", flex: 1 }}>
          <Text as="div" size="4" weight="bold" mb="1">
            AI mock interview
          </Text>
          <Text as="p" size="2" color="gray" style={{ margin: 0, maxWidth: "60ch" }}>
            Answer backend theory, coding or system design questions out loud and get a
            report at the end. No face check needed, and it does not affect your exams.
          </Text>
        </Box>
        <Button size="3" variant="soft" onClick={onOpen}>
          <ChatBubbleIcon /> Practise
        </Button>
      </Flex>
    </Card>
  );
}

function EnrollmentPrompt({ onStart }) {
  return (
    <Card size="3">
      <Flex gap="4" align="start" wrap="wrap">
        <Flex
          align="center"
          justify="center"
          flexShrink="0"
          style={{
            width: "2.5rem",
            height: "2.5rem",
            borderRadius: "var(--radius-3)",
            background: "var(--accent-a3)",
            color: "var(--accent-11)",
          }}
        >
          <FaceIcon width="20" height="20" />
        </Flex>
        <Box style={{ flex: 1, minWidth: "18rem" }}>
          <Text as="div" size="3" weight="bold" mb="1">
            One-time face check
          </Text>
          <Text as="p" size="2" color="gray" style={{ margin: "0 0 12px", maxWidth: "62ch" }}>
            Before your first exam we record three frames and keep a numeric
            template of your face — not the photos — so we can confirm it is
            you sitting the paper. It takes about a minute.
          </Text>
          <Button onClick={onStart}>
            Set up face check <ArrowRightIcon />
          </Button>
        </Box>
      </Flex>
    </Card>
  );
}

function EnrollmentDone() {
  return (
    <Card size="2">
      <Flex align="center" gap="3">
        <Box style={{ color: "var(--jade-11)", display: "flex" }}>
          <CheckCircledIcon width="18" height="18" />
        </Box>
        <Separator orientation="vertical" size="1" />
        <Text size="2" color="gray">
          Face check complete — you are cleared to start an exam.
        </Text>
      </Flex>
    </Card>
  );
}
