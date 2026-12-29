import { python } from "@codemirror/lang-python";
import { sql } from "@codemirror/lang-sql";
import { PlayIcon } from "@radix-ui/react-icons";
import { Badge, Button, Flex, Text } from "@radix-ui/themes";
import CodeMirror from "@uiw/react-codemirror";
import { useState } from "react";
import usePythonRunner from "./usePythonRunner";

const EXTENSIONS = { python: [python()], sql: [sql()], other: [] };
const LANGUAGE_LABELS = { python: "Python", sql: "SQL", other: "Plain text" };

export default function CodeWorkspace({ item, value, onChange, readOnly = false }) {
  const { run, state } = usePythonRunner();
  const [failed, setFailed] = useState(false);

  async function handleRun() {
    const code = value.code;
    const result = await run(code);
    setFailed(result.failed);
    // Function form: they may have kept typing while it ran.
    onChange((current) => ({ ...current, output: result.output }));
  }

  return (
    <Flex direction="column" className="iv-work">
      <Flex align="center" justify="between" gap="3" className="iv-work-bar">
        <Badge color="gray">{LANGUAGE_LABELS[item.language]}</Badge>
        {!readOnly &&
          (item.runnable ? (
            <Button size="1" variant="soft" onClick={handleRun} disabled={state !== "idle"}>
              <PlayIcon />
              {{ idle: "Run", loading: "Loading Python…", running: "Running…" }[state]}
            </Button>
          ) : (
            <Text size="1" color="gray">
              The interviewer reads this one; it cannot be run here.
            </Text>
          ))}
      </Flex>
      <CodeMirror
        className="iv-editor"
        value={value.code}
        height="100%"
        extensions={EXTENSIONS[item.language]}
        readOnly={readOnly}
        basicSetup={{ autocompletion: false, highlightActiveLine: !readOnly }}
        onChange={(code) => onChange?.((current) => ({ ...current, code }))}
        aria-label="Code editor"
      />
      {value.output && (
        <pre className="iv-output" data-failed={failed} aria-label="Program output">
          {value.output}
        </pre>
      )}
    </Flex>
  );
}
