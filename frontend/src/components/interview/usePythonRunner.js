import { useCallback, useEffect, useRef, useState } from "react";

const RUN_LIMIT_MS = 10_000;
const MAX_OUTPUT = 4000;

/** Runs Python in a throwaway browser worker, downloaded on first use. */
export default function usePythonRunner() {
  const [state, setState] = useState("idle"); // idle | loading | running
  const worker = useRef(null);

  const discard = useCallback(() => {
    worker.current?.terminate();
    worker.current = null;
  }, []);

  useEffect(() => discard, [discard]);

  const run = useCallback(
    (code) =>
      new Promise((resolve) => {
        let timer = null;
        const finish = (output, failed) => {
          clearTimeout(timer);
          setState("idle");
          const text =
            output.length > MAX_OUTPUT
              ? `${output.slice(0, MAX_OUTPUT - 30)}\n... output shortened`
              : output;
          resolve({ output: text, failed });
        };
        const execute = () => {
          setState("running");
          timer = setTimeout(() => {
            discard();
            finish("Stopped after 10 seconds. Is there a loop that never ends?", true);
          }, RUN_LIMIT_MS);
          worker.current.postMessage(code);
        };
        const unavailable = () => {
          discard();
          finish("Python didn’t load. Check your internet. You can still send your code.", true);
        };

        const isNew = !worker.current;
        if (isNew) {
          setState("loading");
          worker.current = new Worker("/py-worker.js", { type: "module" });
        }
        worker.current.onerror = unavailable;
        worker.current.onmessage = ({ data }) => {
          if (data.type === "ready") execute();
          else if (data.type === "unavailable") unavailable();
          else finish(data.output || "It ran but printed nothing. Use print() to see a result.", data.failed);
        };
        if (!isNew) execute();
      }),
    [discard]
  );

  return { run, state };
}
