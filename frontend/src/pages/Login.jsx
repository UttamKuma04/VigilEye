import { Button, Flex, Text } from "@radix-ui/themes";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FocusLayout } from "../components/AppShell";
import Field from "../components/Field";
import { ErrorPanel } from "../components/PageState";
import { useAuth } from "../context/AuthContext";
import { describeApiError } from "../services/api";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [hiding, setHiding] = useState(false); // eyes shut while a password is typed
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await login(username, password);
      navigate(user.role === "PROCTOR" ? "/proctor" : state?.next || "/student");
    } catch (err) {
      setError(
        err.response?.status === 401
          ? "That username and password don’t match. Try again."
          : describeApiError(err, "Please try again in a moment.")
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FocusLayout
      line="Good to see you again."
      mood={hiding ? "happy" : "rest"}
      footer={<MonitoringNote />}
    >
      <form onSubmit={handleSubmit}>
        <Flex direction="column" gap="4">
          <h1 className="ov-title" data-size="l">
            Sign in
          </h1>
          {error && <ErrorPanel title="That didn’t work" message={error} />}
          <Field
            id="username"
            label="Username"
            value={username}
            onChange={setUsername}
            autoFocus
            autoComplete="username"
          />
          <Field
            id="password"
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            onFocus={() => setHiding(true)}
            onBlur={() => setHiding(false)}
            autoComplete="current-password"
          />
          <Button type="submit" size="3" loading={submitting} mt="2">
            Sign in
          </Button>
          <Text>
            New here?{" "}
            <Link to="/register" state={state} className="ov-link">
              Create an account
            </Link>
          </Text>
        </Flex>
      </form>
    </FocusLayout>
  );
}

/** Said at the front door: nobody should find out later that exams are watched. */
export function MonitoringNote() {
  return (
    <Text as="p" size="2" color="gray" style={{ margin: 0 }}>
      Exams on OvynAI are watched through your camera, microphone and browser. A person checks every
      flag before it counts. Practice interviews are not watched.
    </Text>
  );
}
