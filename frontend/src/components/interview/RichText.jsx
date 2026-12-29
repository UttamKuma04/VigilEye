import { Code } from "@radix-ui/themes";

/** One line of model text, with `backticked` names set as code. */
export function Inline({ children }) {
  return String(children)
    .split(/`([^`\n]+)`/)
    .map((bit, i) => (i % 2 ? <Code key={i}>{bit}</Code> : bit));
}

const WORD_MS = 70;
const LONGEST_MS = 3200; // a long brief should not keep a fast reader waiting
const pieces = (text) => text.split(/(`[^`\n]+`|\s+)/).filter(Boolean);

/** The same text, each word fading in a beat after the one before it. */
function Words({ children, from, step }) {
  return pieces(children).map((piece, i) =>
    /^\s+$/.test(piece) ? (
      piece
    ) : (
      <span key={i} className="iv-word" style={{ animationDelay: `${Math.round((from + i) * step)}ms` }}>
        <Inline>{piece}</Inline>
      </span>
    )
  );
}

/**
 * The bits of markdown the interviewer uses: paragraphs, fenced and inline
 * code. With `reveal` the words arrive one after another.
 */
export default function RichText({ children, reveal = false }) {
  const blocks = String(children)
    .split(/```[\w+-]*\n?([\s\S]*?)```/)
    .flatMap((part, i) =>
      i % 2
        ? { code: part.trimEnd() }
        : part
            .split(/\n{2,}/)
            .filter((p) => p.trim())
            .map((p) => ({ text: p.trim() }))
    );
  const lengths = blocks.map((b) => (b.text ? pieces(b.text).length : 0));
  const total = lengths.reduce((sum, n) => sum + n, 0);
  const step = Math.min(WORD_MS, LONGEST_MS / (total || 1));

  return blocks.map(({ code, text }, i) => {
    if (code !== undefined) {
      return (
        <pre key={i} className="iv-pre">
          {code}
        </pre>
      );
    }
    const from = lengths.slice(0, i).reduce((sum, n) => sum + n, 0);
    return (
      <p key={i} className="iv-prose">
        {reveal ? (
          <Words from={from} step={step}>
            {text}
          </Words>
        ) : (
          <Inline>{text}</Inline>
        )}
      </p>
    );
  });
}
