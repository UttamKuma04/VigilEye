import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ImageIcon,
  PauseIcon,
  PlayIcon,
} from "@radix-ui/react-icons";
import {
  Badge,
  Box,
  Dialog,
  Flex,
  IconButton,
  Spinner,
  Text,
  VisuallyHidden,
} from "@radix-ui/themes";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import api from "../services/api";
import { evidenceUrl } from "../services/proctor";
import { formatClock } from "../lib/format";

const PLAY_INTERVAL_MS = 500;

/**
 * Fetches every frame of a strip up front.
 *
 * These endpoints need the JWT in a header, so each frame has to be pulled as
 * a blob rather than pointed at with an <img src>. Loading them one at a time
 * while scrubbing would mean a blank panel on every keypress, so the whole
 * strip is fetched when the dialog opens — around 600KB for 20 frames, which
 * is a fair trade for an action the proctor took deliberately.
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
    const created = [];
    const ids = key.split(",").map(Number);

    Promise.all(
      ids.map((id) =>
        api
          .get(evidenceUrl(id), { responseType: "blob" })
          .then((res) => {
            const url = URL.createObjectURL(res.data);
            created.push(url);
            return [id, url];
          })
          .catch(() => [id, null])
      )
    ).then((pairs) => {
      if (!cancelled) setUrls(Object.fromEntries(pairs));
    });

    return () => {
      cancelled = true;
      created.forEach(URL.revokeObjectURL);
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
  const url = urls?.[current?.id];
  const loaded = urls !== null;
  const position = current?.order < 0 ? "Before the flag" : "After the flag";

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
        <Dialog.Title size="3">{label}</Dialog.Title>
        <Dialog.Description size="2" color="gray" mb="3">
          {frames.length} frames captured around {formatClock(startedAt)}. Arrow
          keys step, space plays.
        </Dialog.Description>

        <Box
          style={{
            position: "relative",
            background: "var(--gray-12)",
            borderRadius: "var(--radius-3)",
            overflow: "hidden",
            aspectRatio: "4 / 3",
          }}
        >
          {!loaded && (
            <Flex align="center" justify="center" height="100%" gap="2">
              <Spinner />
              <Text size="2" style={{ color: "var(--gray-1)" }}>
                Loading {frames.length} frames
              </Text>
            </Flex>
          )}

          {loaded && url && (
            <img
              src={url}
              alt={`Evidence frame ${index + 1} of ${frames.length}`}
              style={{ width: "100%", height: "100%", objectFit: "contain" }}
            />
          )}

          {loaded && !url && (
            <Flex align="center" justify="center" direction="column" gap="2" height="100%">
              <Box style={{ color: "var(--gray-8)" }}>
                <ImageIcon width="22" height="22" />
              </Box>
              <Text size="2" style={{ color: "var(--gray-8)" }}>
                This frame is no longer available
              </Text>
            </Flex>
          )}

          <Box
            style={{
              position: "absolute",
              left: 12,
              bottom: 12,
              padding: "2px 8px",
              borderRadius: "var(--radius-2)",
              background: "color-mix(in oklab, var(--gray-1) 72%, transparent)",
              backdropFilter: "blur(6px)",
            }}
          >
            <Text size="1" className="vg-tnum">
              {position} · {index + 1}/{frames.length}
            </Text>
          </Box>
        </Box>

        <Flex align="center" gap="3" mt="3">
          <IconButton
            variant="soft"
            color="gray"
            onClick={() => {
              setPlaying(false);
              step(-1);
            }}
            disabled={index === 0}
            aria-label="Previous frame"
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
            color="gray"
            onClick={() => {
              setPlaying(false);
              step(1);
            }}
            disabled={index === frames.length - 1}
            aria-label="Next frame"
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
                aria-label={`Frame ${i + 1}, ${f.order < 0 ? "before" : "after"} the flag`}
                aria-current={i === index ? "true" : undefined}
                style={{
                  flex: 1,
                  height: i === index ? 14 : 8,
                  minWidth: 4,
                  padding: 0,
                  border: "none",
                  cursor: "pointer",
                  borderRadius: 2,
                  transition: "height 120ms ease",
                  background:
                    i === index
                      ? "var(--accent-9)"
                      : f.order < 0
                      ? "var(--gray-a6)"
                      : "var(--amber-a7)",
                }}
              />
            ))}
          </Flex>

          <Badge color="gray" variant="soft" size="1">
            <span className="vg-tnum">{index + 1}</span>/
            <span className="vg-tnum">{frames.length}</span>
          </Badge>
        </Flex>

        <VisuallyHidden aria-live="polite">
          {position}, frame {index + 1} of {frames.length}
        </VisuallyHidden>
      </Dialog.Content>
    </Dialog.Root>
  );
}
