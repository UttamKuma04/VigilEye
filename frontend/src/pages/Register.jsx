import {
  EnvelopeClosedIcon,
  ExclamationTriangleIcon,
  IdCardIcon,
  LockClosedIcon,
  PersonIcon,
} from "@radix-ui/react-icons";
import {
  Box,
  Button,
  Callout,
  Card,
  Flex,
  Select,
  Text,
  TextField,
} from "@radix-ui/themes";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FocusLayout } from "../components/AppShell";
import { useAuth } from "../context/AuthContext";
import { describeApiError } from "../services/api";
import { MonitoringNote } from "./Login";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: "",
    email: "",
    full_name: "",
    password: "",
    role: "STUDENT",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function update(field) {
    return (e) => setForm({ ...form, [field]: e.target.value });
  }

  // Radix Select hands back the value directly rather than an event.
  function updateValue(field) {
    return (value) => setForm({ ...form, [field]: value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await register(form);
      navigate(user.role === "PROCTOR" ? "/proctor" : "/enroll-face");
    } catch (err) {
      setError(describeApiError(err, "Registration failed."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FocusLayout width="440px" footer={<MonitoringNote />}>
      <Card size="4" style={{ width: "100%" }}>
        <form onSubmit={handleSubmit}>
          <Flex direction="column" gap="4">
            <Box>
              <Text as="div" size="5" weight="bold" style={{ letterSpacing: "-0.02em" }}>
                Create your account
              </Text>
              <Text as="p" size="2" color="gray" style={{ margin: "4px 0 0" }}>
                Students set up a face check next; it takes about a minute.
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

            <Field id="full_name" label="Full name">
              <TextField.Root
                id="full_name"
                size="3"
                value={form.full_name}
                onChange={update("full_name")}
                required
                autoComplete="name"
                placeholder="As it appears on your student record"
              >
                <TextField.Slot>
                  <IdCardIcon />
                </TextField.Slot>
              </TextField.Root>
            </Field>

            <Field id="username" label="Username">
              <TextField.Root
                id="username"
                size="3"
                value={form.username}
                onChange={update("username")}
                required
                autoComplete="username"
                placeholder="your.username"
              >
                <TextField.Slot>
                  <PersonIcon />
                </TextField.Slot>
              </TextField.Root>
            </Field>

            <Field id="email" label="Email">
              <TextField.Root
                id="email"
                size="3"
                type="email"
                value={form.email}
                onChange={update("email")}
                required
                autoComplete="email"
                placeholder="you@university.edu"
              >
                <TextField.Slot>
                  <EnvelopeClosedIcon />
                </TextField.Slot>
              </TextField.Root>
            </Field>

            <Field id="password" label="Password">
              <TextField.Root
                id="password"
                size="3"
                type="password"
                value={form.password}
                onChange={update("password")}
                required
                autoComplete="new-password"
                placeholder="At least 8 characters"
              >
                <TextField.Slot>
                  <LockClosedIcon />
                </TextField.Slot>
              </TextField.Root>
            </Field>

            <Field id="role" label="I am a">
              <Select.Root size="3" value={form.role} onValueChange={updateValue("role")}>
                <Select.Trigger id="role" style={{ width: "100%" }} />
                <Select.Content position="popper">
                  <Select.Item value="STUDENT">Student — sitting exams</Select.Item>
                  <Select.Item value="PROCTOR">Proctor — reviewing exams</Select.Item>
                </Select.Content>
              </Select.Root>
            </Field>

            <Button type="submit" size="3" loading={submitting} mt="1">
              Create account
            </Button>

            <Text size="2" color="gray" align="center">
              Already have an account?{" "}
              <Link to="/login" style={{ color: "var(--accent-11)", fontWeight: 500 }}>
                Sign in
              </Link>
            </Text>
          </Flex>
        </form>
      </Card>
    </FocusLayout>
  );
}

/** Label + control, so every field in the form is spaced identically. */
function Field({ id, label, children }) {
  return (
    <Box>
      <Text
        as="label"
        htmlFor={id}
        size="2"
        weight="medium"
        style={{ display: "block", marginBottom: 6 }}
      >
        {label}
      </Text>
      {children}
    </Box>
  );
}
