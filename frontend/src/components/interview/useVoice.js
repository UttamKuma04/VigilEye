import { useCallback, useEffect, useRef } from "react";
import useDictation from "./useDictation";
import useLiveCall from "./useLiveCall";
import useSpeaker from "./useSpeaker";

// How long after the last recognised word an answer counts as finished. On a
// live call the agent listens to the audio itself and normally decides sooner;
// this only catches voices too quiet for it.
const SILENCE_MS = { live: 7000, dictation: 3000 };

/**
 * The interview's voice, by whichever route works, taking strict turns: the
 * microphone is closed while the interviewer speaks or an answer is being
 * sent, and opens by itself otherwise. `onTurn` fires when the candidate has
 * stopped talking.
 *
 * It tries a live call first; if that is not set up, or its free minutes are
 * used up, dictation and played clips behave the same way.
 */
export default function useVoice({ interviewId, busy, onPhrase, onTurn }) {
  const latest = useRef({ onPhrase, onTurn });
  const silence = useRef(null);
  const redial = useRef(null);

  const speaker = useSpeaker(interviewId);
  const { speak: clipSpeak, stop: clipStop } = speaker;

  const heard = useCallback((wait) => {
    clearTimeout(silence.current);
    silence.current = setTimeout(() => latest.current.onTurn(), wait);
  }, []);

  const call = useLiveCall({
    interviewId,
    clipPlaying: speaker.speakingId !== null,
    busy,
    onPhrase: useCallback(
      (text) => {
        heard(SILENCE_MS.live);
        latest.current.onPhrase(text);
      },
      [heard]
    ),
    onTurn: useCallback(() => latest.current.onTurn(), []),
    onDrop: useCallback(() => redial.current(), []),
  });
  const { isLive, speak: callSpeak, hush: callHush, start: callStart, stop: callStop, flush: callFlush } = call;

  const speakingId = call.speakingId ?? speaker.speakingId;
  const closed = speakingId !== null || busy;

  const dictation = useDictation({
    interviewId,
    held: closed,
    onPhrase: useCallback(
      (text) => {
        heard(SILENCE_MS.dictation);
        latest.current.onPhrase(text);
      },
      [heard]
    ),
  });
  const { start: dictate, stop: dictateStop, flush: dictateFlush } = dictation;

  const live = call.status === "on";
  const mic = call.status !== "off" ? call : dictation;
  const { interim } = mic;

  // Every new word restarts the wait; a closed microphone cancels it.
  useEffect(() => {
    if (interim) heard(live ? SILENCE_MS.live : SILENCE_MS.dictation);
  }, [interim, live, heard]);
  useEffect(() => {
    if (closed) clearTimeout(silence.current);
  }, [closed]);
  useEffect(() => () => clearTimeout(silence.current), []);

  const start = useCallback(async () => {
    if (!(await callStart())) await dictate();
  }, [callStart, dictate]);

  const stop = useCallback(() => {
    clearTimeout(silence.current);
    callStop();
    dictateStop();
  }, [callStop, dictateStop]);

  useEffect(() => {
    latest.current = { onPhrase, onTurn };
    redial.current = start;
  });

  const speak = useCallback(
    (ids) => {
      if (!ids.length) return;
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

  const flush = useCallback(
    () => (isLive() ? callFlush() : dictateFlush()),
    [isLive, callFlush, dictateFlush]
  );

  return {
    status: mic.status,
    listening: mic.status === "on" && !closed,
    interim,
    error: call.error || dictation.error,
    notice: call.notice,
    speakingId,
    speakerNotice: speaker.notice,
    speak,
    hush,
    start,
    stop,
    flush,
  };
}
