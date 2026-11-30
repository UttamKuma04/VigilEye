import { ExclamationTriangleIcon, LockClosedIcon, PersonIcon } from "@radix-ui/react-icons";
import { Box, Button, Callout, Card, Flex, Text, TextField } from "@radix-ui/themes";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FocusLayout } from "../components/AppShell";
import { useAuth } from "../context/AuthContext";
import { describeApiError } from "../services/api";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await login(username, password);
      navigate(user.role === "PROCTOR" ? "/proctor" : "/student");
    } catch (err) {
      setError(describeApiError(err, "Login failed."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FocusLayout footer={<MonitoringNote />}>
      <Card size="4" style={{ width: "100%" }}>
        <form onSubmit={handleSubmit}>
          <Flex direction="column" gap="4">
            <Box>
              <Text as="div" size="5" weight="bold" style={{ letterSpacing: "-0.02em" }}>
                Sign in
              </Text>
              <Text as="p" size="2" color="gray" mt="1" style={{ margin: "4px 0 0" }}>
                Use the account your institution issued you.
              </Text>
            </Box>

            {error && (
              <Callout.Root color="red" variant="surface" size="1">
                <Callout.Icon>
                  <ExclamationTriangleIcon />
                </Callout.Icon>
                <Callout.Text>{error}</Callout.Text>
              </Callout.Root>
            )}

            <Box>
              <Text
                as="label"
                htmlFor="username"
                size="2"
                weight="medium"
                style={{ display: "block", marginBottom: 6 }}
              >
                Username
              </Text>
              <TextField.Root
                id="username"
                size="3"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoFocus
                autoComplete="username"
                placeholder="your.username"
              >
                <TextField.Slot>
                  <PersonIcon />
                </TextField.Slot>
              </TextField.Root>
            </Box>

            <Box>
              <Text
                as="label"
                htmlFor="password"
                size="2"
                weight="medium"
                style={{ display: "block", marginBottom: 6 }}
              >
                Password
              </Text>
              <TextField.Root
                id="password"
                size="3"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                placeholder="••••••••"
              >
                <TextField.Slot>
                  <LockClosedIcon />
                </TextField.Slot>
              </TextField.Root>
            </Box>

            <Button type="submit" size="3" loading={submitting} mt="1">
              Sign in
            </Button>

            <Text size="2" color="gray" align="center">
              No account?{" "}
              <Link to="/register" style={{ color: "var(--accent-11)", fontWeight: 500 }}>
                Create one
              </Link>
            </Text>
          </Flex>
        </form>
      </Card>
    </FocusLayout>
  );
}

/**
 * Said before sign-in, not buried in the consent step. Someone about to be
 * monitored should learn that from the front door, and the promise of human
 * review is the part that makes it reasonable.
 */
export function MonitoringNote() {
  return (
    <Text size="1" color="gray" align="center" style={{ maxWidth: "44ch" }}>
      Exams here are monitored by camera, microphone and browser activity.
      Every flag is reviewed by a person before it counts.
    </Text>
  );
}
