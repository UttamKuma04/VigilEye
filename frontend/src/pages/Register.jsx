import { Button, Flex, Select, Text } from "@radix-ui/themes";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FocusLayout } from "../components/AppShell";
import Field, { FieldLabel } from "../components/Field";
import { ErrorPanel } from "../components/PageState";
import { useAuth } from "../context/AuthContext";
import { describeApiError } from "../services/api";
import { MonitoringNote } from "./Login";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  // Set by the landing page for people who came to practise interviews,
  // which need no face check. Everyone else sets theirs up first.
  const { state } = useLocation();
  const [form, setForm] = useState({
    username: "",
    email: "",
    full_name: "",
    password: "",
    role: "STUDENT",
  });
  const [hiding, setHiding] = useState(false); // eyes shut while a password is typed
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (value) => setForm({ ...form, [field]: value });

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await register(form);
      navigate(user.role === "PROCTOR" ? "/proctor" : state?.next || "/enroll-face");
    } catch (err) {
      setError(describeApiError(err, "Please check the details and try again."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FocusLayout
      line={state?.next ? "Let’s get you talking." : "Nice to meet you."}
      mood={hiding ? "happy" : "rest"}
      footer={<MonitoringNote />}
    >
      <form onSubmit={handleSubmit}>
        <Flex direction="column" gap="4">
          <div>
            <h1 className="ov-title" data-size="l">
              Create your account
            </h1>
            <Text as="p" style={{ margin: "8px 0 0" }}>
              {state?.next
                ? "Then you can go straight to your first interview."
                : "If you’re a student, you’ll set up a face check next. It takes about a minute."}
            </Text>
          </div>
          {error && <ErrorPanel title="That didn’t work" message={error} />}
          <Field
            id="full_name"
            label="Full name"
            value={form.full_name}
            onChange={update("full_name")}
            autoComplete="name"
          />
          <Field
            id="username"
            label="Username"
            value={form.username}
            onChange={update("username")}
            autoComplete="username"
          />
          <Field
            id="email"
            label="Email"
            type="email"
            value={form.email}
            onChange={update("email")}
            autoComplete="email"
          />
          <Field
            id="password"
            label="Password"
            type="password"
            value={form.password}
            onChange={update("password")}
            onFocus={() => setHiding(true)}
            onBlur={() => setHiding(false)}
            autoComplete="new-password"
            placeholder="At least 8 characters"
          />
          <div>
            <FieldLabel htmlFor="role">I’m a</FieldLabel>
            <Select.Root size="3" value={form.role} onValueChange={update("role")}>
              <Select.Trigger id="role" style={{ width: "100%" }} />
              <Select.Content position="popper">
                <Select.Item value="STUDENT">Student, here to practise or take exams</Select.Item>
                <Select.Item value="PROCTOR">Proctor, here to look after exams</Select.Item>
              </Select.Content>
            </Select.Root>
          </div>
          <Button type="submit" size="3" loading={submitting} mt="2">
            Create account
          </Button>
          <Text>
            Already have an account?{" "}
            <Link to="/login" state={state} className="ov-link">
              Sign in
            </Link>
          </Text>
        </Flex>
      </form>
    </FocusLayout>
  );
}
