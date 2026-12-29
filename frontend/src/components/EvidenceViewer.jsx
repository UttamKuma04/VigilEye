import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ImageIcon,
  PauseIcon,
  PlayIcon,
} from "@radix-ui/react-icons";
import {
  Box,
  Dialog,
  Flex,
  IconButton,
  Spinner,
  Text,
  VisuallyHidden,
} from "@radix-ui/themes";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadEvidence } from "../services/evidenceCache";
import { formatClock } from "../lib/format";

const PLAY_INTERVAL_MS = 500;

/**
 * Resolves every frame of a strip through the shared cache.
 *
 * Loading on demand while scrubbing would blank the panel on every keypress,
 * so the whole strip is resolved when the dialog opens. Frames the timeline
 * thumbnail already pulled are reused rather than re-fetched.
 */
function useStripBlobs(frames, enabled) {
  const [urls, setUrls] = useState(null);
  // Frames arrive as a fresh array each render; key on identity, not reference.
  const key = useMemo(() => frames.map((f) => f.id).join(","), [frames]);

  useEffect(() => {
    if (!enabled || !key) {
      setUrls(null);
      return undefined;
    }

    let cancelled = false;
    Promise.all(
      key.split(",").map((id) => loadEvidence(Number(id)).then((url) => [id, url]))
    ).then((pairs) => {
      if (!cancelled) setUrls(Object.fromEntries(pairs));
    });

    return () => {
      cancelled = true;
    };
  }, [key, enabled]);

  return urls;
}

/**
 * The evidence strip at full size.
 *
 * A 5.5rem thumbnail cycling on its own was enough to notice that something
 * happened; deciding whether to confirm a flag against a student needs the
 * frame large, paused, and steppable.
 */
export default function EvidenceViewer({ frames, label, startedAt, open, onOpenChange }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const urls = useStripBlobs(frames, open);
  const timer = useRef(null);

  // Always open on the flag itself rather than the start of the lead-in —
  // that is the frame the proctor came to see.
  const flagIndex = useMemo(() => {
    const i = frames.findIndex((f) => f.order > 0);
    return i === -1 ? 0 : i;
  }, [frames]);

  useEffect(() => {
    if (open) {
      setIndex(flagIndex);
      setPlaying(false);
    }
  }, [open, flagIndex]);

  const step = useCallback(
    (delta) => {
      setIndex((i) => {
        const next = i + delta;
        if (next < 0) return 0;
        if (next > frames.length - 1) return frames.length - 1;
        return next;
      });
    },
    [frames.length]
  );

  useEffect(() => {
    clearInterval(timer.current);
    if (!playing) return undefined;
    timer.current = setInterval(() => {
      setIndex((i) => {
        if (i >= frames.length - 1) {
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, PLAY_INTERVAL_MS);
    return () => clearInterval(timer.current);
  }, [playing, frames.length]);

  if (!frames.length) return null;

  const current = frames[index];
  const url = urls?.[String(current?.id)];
  const loaded = urls !== null;
  const position = current?.order < 0 ? "Before it was flagged" : "After it was flagged";

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Content
        maxWidth="min(94vw, 920px)"
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            setPlaying(false);
            step(-1);
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            setPlaying(false);
            step(1);
          } else if (e.key === " ") {
            e.preventDefault();
            setPlaying((p) => !p);
          }
        }}
      >
        <Dialog.Title>{label}</Dialog.Title>
        <Dialog.Description size="3" mb="4">
          {frames.length} pictures from around {formatClock(startedAt)}. Use the arrow keys to step
          through them, or space to play.
        </Dialog.Description>

        <Box
          style={{
            position: "relative",
            background: "var(--ink)",
            color: "#fff",
            borderRadius: "var(--corner-m)",
            overflow: "hidden",
            aspectRatio: "4 / 3",
            // Leave room for the controls under it on a short screen.
            width: "min(100%, calc((100svh - 290px) * 4 / 3))",
            minWidth: "min(100%, 240px)",
            marginInline: "auto",
          }}
        >
          {!loaded && (
            <Flex align="center" justify="center" height="100%" gap="2">
              <Spinner />
              <Text>
                Loading {frames.length} pictures
              </Text>
            </Flex>
          )}

          {loaded && url && (
            <img
              src={url}
              alt={`Picture ${index + 1} of ${frames.length}`}
              style={{ width: "100%", height: "100%", objectFit: "contain" }}
            />
          )}

          {loaded && !url && (
            <Flex align="center" justify="center" direction="column" gap="2" height="100%">
              <ImageIcon width="22" height="22" />
              <Text>
                This picture has been deleted
              </Text>
            </Flex>
          )}

          <Box
            style={{
              position: "absolute",
              left: 12,
              bottom: 12,
              padding: "4px 12px",
              borderRadius: "var(--corner-s)",
              background: "var(--ink)",
            }}
          >
            <Text className="vg-tnum">
              {position}, {index + 1} of {frames.length}
            </Text>
          </Box>
        </Box>

        <Flex align="center" gap="3" mt="3">
          <IconButton
            variant="soft"
            onClick={() => {
              setPlaying(false);
              step(-1);
            }}
            disabled={index === 0}
            aria-label="Previous picture"
          >
            <ChevronLeftIcon />
          </IconButton>

          <IconButton
            variant="soft"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? <PauseIcon /> : <PlayIcon />}
          </IconButton>

          <IconButton
            variant="soft"
            onClick={() => {
              setPlaying(false);
              step(1);
            }}
            disabled={index === frames.length - 1}
            aria-label="Next picture"
          >
            <ChevronRightIcon />
          </IconButton>

          {/* Scrub rail. The colour break is the moment of the flag, so the
              run-up and the aftermath are distinguishable at a glance. */}
          <Flex gap="1" align="center" style={{ flex: 1 }}>
            {frames.map((f, i) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setIndex(i);
                }}
                aria-label={`Picture ${i + 1}, ${f.order < 0 ? "before" : "after"} it was flagged`}
                aria-current={i === index ? "true" : undefined}
                className="vg-scrub"
                data-after={f.order >= 0}
              />
            ))}
          </Flex>
        </Flex>

        <VisuallyHidden aria-live="polite">
          {position}, picture {index + 1} of {frames.length}
        </VisuallyHidden>
      </Dialog.Content>
    </Dialog.Root>
  );
}
