import { Code } from "@radix-ui/themes";

/** One line of model text, with `backticked` names set as code. */
export function Inline({ children }) {
  return String(children)
    .split(/`([^`\n]+)`/)
    .map((bit, i) => (i % 2 ? <Code key={i}>{bit}</Code> : bit));
}

/** The two bits of markdown the interviewer uses: fenced and inline code. */
export default function RichText({ children }) {
  return String(children)
    .split(/```[\w+-]*\n?([\s\S]*?)```/)
    .map((part, i) => {
      if (i % 2) {
        return (
          <pre key={i} className="iv-pre">
            {part.trimEnd()}
          </pre>
        );
      }
      if (!part.trim()) return null;
      return (
        <p key={i} className="iv-prose">
          <Inline>{part.trim()}</Inline>
        </p>
      );
    });
}
