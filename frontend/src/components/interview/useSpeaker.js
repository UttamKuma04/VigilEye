import { useCallback, useEffect, useRef, useState } from "react";
import { getMessageAudio } from "../../services/interviews";

/**
 * Speaks interviewer messages one after another. A failure never blocks the
 * interview: the words are already on screen, so it only reports a notice.
 */
export default function useSpeaker(interviewId) {
  const [speakingId, setSpeakingId] = useState(null);
  const [notice, setNotice] = useState("");
  const cache = useRef(new Map());
  const audio = useRef(null);
  const run = useRef(0);

  const stop = useCallback(() => {
    run.current += 1; // orphans any loop still awaiting audio
    audio.current?.pause();
    audio.current = null;
    setSpeakingId(null);
  }, []);

  const speak = useCallback(
    async (ids) => {
      stop();
      const current = run.current;
      setNotice("");
      try {
        for (const id of ids) {
          setSpeakingId(id);
          if (!cache.current.has(id)) {
            const blob = await getMessageAudio(interviewId, id);
            cache.current.set(id, URL.createObjectURL(blob));
          }
          if (run.current !== current) return;
          const element = new Audio(cache.current.get(id));
          audio.current = element;
          await new Promise((resolve, reject) => {
            element.onended = resolve;
            element.onpause = resolve;
            element.onerror = () => reject(new Error("playback"));
            element.play().catch(reject);
          });
          if (run.current !== current) return;
        }
      } catch (err) {
        if (run.current !== current) return;
        setNotice(
          err.name === "NotAllowedError"
            ? "Your browser blocked the sound. Press the speaker beside a question to hear it."
            : "The interviewer's voice is unavailable, so please read the questions."
        );
      }
      if (run.current === current) setSpeakingId(null);
    },
    [interviewId, stop]
  );

  useEffect(() => {
    const urls = cache.current;
    return () => {
      stop();
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, [stop]);

  return { speak, stop, speakingId, notice };
}
