import { useCallback } from "react";
import useDictation from "./useDictation";
import useLiveCall from "./useLiveCall";
import useSpeaker from "./useSpeaker";

/**
 * The interview's voice, by whichever route works. Speak tries a live call
 * first; if that is not set up, or its free minutes are used up, the same
 * button gives push-to-talk dictation with questions played as clips.
 */
export default function useVoice({ interviewId, busy, onPhrase, onTurn }) {
  const speaker = useSpeaker(interviewId);
  const call = useLiveCall({
    interviewId,
    // A clip that began before the call would otherwise be heard as an answer.
    muted: speaker.speakingId !== null,
    onPhrase,
    onTurn,
  });
  const dictation = useDictation({
    interviewId,
    held: speaker.speakingId !== null || busy,
    onPhrase,
  });

  const { isLive, speak: callSpeak, hush: callHush, start: callStart, stop: callStop, flush: callFlush } = call;
  const { speak: clipSpeak, stop: clipStop } = speaker;
  const { start: dictate, stop: dictateStop, flush: dictateFlush } = dictation;

  const speak = useCallback(
    (ids) => {
      if (!isLive()) return clipSpeak(ids);
      clipStop();
      callSpeak(ids);
    },
    [isLive, callSpeak, clipSpeak, clipStop]
  );

  const hush = useCallback(() => {
    clipStop();
    callHush();
  }, [clipStop, callHush]);

  const start = useCallback(async () => {
    if (!(await callStart())) await dictate();
  }, [callStart, dictate]);

  const stop = useCallback(() => {
    callStop();
    dictateStop();
  }, [callStop, dictateStop]);

  const flush = useCallback(
    () => (isLive() ? callFlush() : dictateFlush()),
    [isLive, callFlush, dictateFlush]
  );

  const live = call.status === "on";
  const mic = call.status !== "off" ? call : dictation;
  return {
    status: mic.status,
    interim: mic.interim,
    error: call.error || dictation.error,
    notice: call.notice,
    live,
    interruptible: call.speakingId !== null,
    speakingId: call.speakingId ?? speaker.speakingId,
    speakerNotice: speaker.notice,
    speak,
    hush,
    start,
    stop,
    flush,
  };
}
