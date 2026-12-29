import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import { useAuth } from "./context/AuthContext";
import Exam from "./pages/Exam";
import ExamInstructions from "./pages/ExamInstructions";
import ExamResult from "./pages/ExamResult";
import FaceEnrollment from "./pages/FaceEnrollment";
import IntegrityReport from "./pages/IntegrityReport";
import InterviewReport from "./pages/InterviewReport";
import InterviewSetup from "./pages/InterviewSetup";
import Login from "./pages/Login";
import ProctorDashboard from "./pages/ProctorDashboard";
import ProctorExamAnalytics from "./pages/ProctorExamAnalytics";
import ProctorSession from "./pages/ProctorSession";
import Register from "./pages/Register";
import StudentDashboard from "./pages/StudentDashboard";

// Only logged-out visitors see it, with its own font and artwork.
const Landing = lazy(() => import("./pages/Landing"));
// Carries the code editor and whiteboard, which nothing else needs.
const InterviewRoom = lazy(() => import("./pages/InterviewRoom"));

function Home() {
  const { user } = useAuth();
  if (!user) {
    return (
      <Suspense fallback={null}>
        <Landing />
      </Suspense>
    );
  }
  return <Navigate to={user.role === "PROCTOR" ? "/proctor" : "/student"} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route
        path="/student"
        element={
          <ProtectedRoute role="STUDENT">
            <StudentDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/enroll-face"
        element={
          <ProtectedRoute role="STUDENT">
            <FaceEnrollment />
          </ProtectedRoute>
        }
      />
      <Route
        path="/exam/:examId/instructions"
        element={
          <ProtectedRoute role="STUDENT">
            <ExamInstructions />
          </ProtectedRoute>
        }
      />
      <Route
        path="/exam/session/:sessionId"
        element={
          <ProtectedRoute role="STUDENT">
            <Exam />
          </ProtectedRoute>
        }
      />
      <Route
        path="/exam/session/:sessionId/result"
        element={
          <ProtectedRoute role="STUDENT">
            <ExamResult />
          </ProtectedRoute>
        }
      />
      <Route
        path="/exam/session/:sessionId/integrity-report"
        element={
          <ProtectedRoute role="STUDENT">
            <IntegrityReport />
          </ProtectedRoute>
        }
      />
      <Route
        path="/interviews"
        element={
          <ProtectedRoute role="STUDENT">
            <InterviewSetup />
          </ProtectedRoute>
        }
      />
      <Route
        path="/interviews/:interviewId"
        element={
          <ProtectedRoute role="STUDENT">
            <Suspense fallback={null}>
              <InterviewRoom />
            </Suspense>
          </ProtectedRoute>
        }
      />
      <Route
        path="/interviews/:interviewId/report"
        element={
          <ProtectedRoute role="STUDENT">
            <InterviewReport />
          </ProtectedRoute>
        }
      />
      <Route
        path="/proctor"
        element={
          <ProtectedRoute role="PROCTOR">
            <ProctorDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/proctor/sessions/:sessionId"
        element={
          <ProtectedRoute role="PROCTOR">
            <ProctorSession />
          </ProtectedRoute>
        }
      />
      <Route
        path="/proctor/exams/:examId/analytics"
        element={
          <ProtectedRoute role="PROCTOR">
            <ProctorExamAnalytics />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
