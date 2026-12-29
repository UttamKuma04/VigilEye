// Runs the candidate's Python in the browser, off the main thread. The page
// terminates this worker to stop a runaway loop, so nothing here needs to be
// interruptible, and no candidate code ever executes on the server.
import { loadPyodide } from "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs";

const ready = loadPyodide();
ready.then(
  () => postMessage({ type: "ready" }),
  () => postMessage({ type: "unavailable" })
);

onmessage = async ({ data: code }) => {
  const pyodide = await ready;
  const lines = [];
  const collect = { batched: (line) => lines.push(line) };
  pyodide.setStdout(collect);
  pyodide.setStderr(collect);
  // A fresh namespace per run, so deleting a function really removes it.
  const globals = pyodide.toPy({ __name__: "__main__" });
  let failed = false;
  try {
    await pyodide.runPythonAsync(code, { globals, filename: "solution.py" });
  } catch (error) {
    failed = true;
    // Drop Pyodide's own frames; the candidate only cares about theirs.
    const trace = String(error.message);
    const own = trace.indexOf('File "solution.py"');
    lines.push(own === -1 ? trace.trim() : `Traceback:\n  ${trace.slice(own).trim()}`);
  }
  globals.destroy();
  postMessage({ type: "result", output: lines.join("\n"), failed });
};
