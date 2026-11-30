import { Text } from "@radix-ui/themes";
import { useEffect, useMemo, useState } from "react";
import { loadEvidence } from "../services/evidenceCache";
import EvidenceViewer from "./EvidenceViewer";

const ADVANCE_MS = 800;

// The thumbnail answers "is there something here?", not "what happened" —
// that is the viewer's job. Four frames convey movement; cycling all twenty
// multiplied the fetching by five for no extra information at 5.5rem.
const PREVIEW_FRAMES = 4;

/**
 * A4 — a short flip-book of frames around the moment an event opened, rather
 * than a single screenshot, so a proctor can see movement without clicking.
 *
 * Clicking opens the strip full size, which is what actually confirming a
 * flag against a student requires.
 */
export default function EvidenceStrip({ frames = [], label, startedAt }) {
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  const [urls, setUrls] = useState({});

  // Sample evenly so the preview still spans the event rather than showing
  // four near-identical frames from the start of the lead-in.
  const preview = useMemo(() => {
    if (frames.length <= PREVIEW_FRAMES) return frames;
    const step = frames.length / PREVIEW_FRAMES;
    return Array.from({ length: PREVIEW_FRAMES }, (_, n) => frames[Math.floor(n * step)]);
  }, [frames]);

  const previewKey = preview.map((f) => f.id).join(",");

  useEffect(() => {
    if (!previewKey) return undefined;
    let cancelled = false;
    Promise.all(
      previewKey.split(",").map((id) => loadEvidence(Number(id)).then((url) => [id, url]))
    ).then((pairs) => {
      if (!cancelled) setUrls(Object.fromEntries(pairs));
    });
    return () => {
      cancelled = true;
    };
  }, [previewKey]);

  useEffect(() => {
    // Nothing to animate, the viewer has the proctor's attention, or the tab
    // is in the background — in every case, stop.
    if (preview.length < 2 || open) return undefined;
    const id = setInterval(() => {
      if (document.hidden) return;
      setI((prev) => (prev + 1) % preview.length);
    }, ADVANCE_MS);
    return () => clearInterval(id);
  }, [preview.length, open]);

  if (frames.length === 0) {
    return (
      <Text size="1" color="gray">
        —
      </Text>
    );
  }

  const index = Math.min(i, preview.length - 1);
  const url = urls[String(preview[index]?.id)];

  return (
    <>
      <button
        type="button"
        className="vg-evidence"
        onClick={() => setOpen(true)}
        aria-label={`Open ${frames.length} evidence frames at full size`}
        style={{ border: "none", padding: 0, cursor: "zoom-in", display: "block" }}
      >
        {url ? (
          <img
            src={url}
            alt={`Evidence frame ${index + 1} of ${frames.length}`}
            className="vg-evidence-frame"
          />
        ) : (
          <span className="vg-evidence-frame" style={{ display: "block" }} />
        )}
        {frames.length > 1 && (
          <span className="vg-evidence-count">{frames.length}</span>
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
