import { Text } from "@radix-ui/themes";
import { useEffect, useState } from "react";
import { evidenceUrl } from "../services/proctor";
import AuthImage from "./AuthImage";
import EvidenceViewer from "./EvidenceViewer";

const ADVANCE_MS = 800;

/**
 * A4 — a short flip-book of frames around the moment an event opened, rather
 * than a single screenshot. It auto-advances so the proctor can see what
 * happened just before and after without clicking.
 *
 * At thumbnail size this is a notice, not an examination: it answers "is there
 * something here?" Clicking opens the strip full size, which is what
 * confirming a flag against a student actually requires.
 */
export default function EvidenceStrip({ frames = [], label, startedAt }) {
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Pause the preview while the full viewer has the proctor's attention.
    if (frames.length < 2 || open) return undefined;
    const id = setInterval(() => setI((prev) => (prev + 1) % frames.length), ADVANCE_MS);
    return () => clearInterval(id);
  }, [frames.length, open]);

  if (frames.length === 0) {
    return (
      <Text size="1" color="gray">
        —
      </Text>
    );
  }

  const index = Math.min(i, frames.length - 1);

  return (
    <>
      <button
        type="button"
        className="vg-evidence"
        onClick={() => setOpen(true)}
        aria-label={`Open ${frames.length} evidence frames at full size`}
        style={{ border: "none", padding: 0, cursor: "zoom-in", display: "block" }}
      >
        <AuthImage
          src={evidenceUrl(frames[index].id)}
          alt={`Evidence frame ${index + 1} of ${frames.length}`}
          className="vg-evidence-frame"
        />
        {frames.length > 1 && (
          <span className="vg-evidence-count">
            {index + 1}/{frames.length}
          </span>
        )}
      </button>

      <EvidenceViewer
        frames={frames}
        label={label}
        startedAt={startedAt}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
