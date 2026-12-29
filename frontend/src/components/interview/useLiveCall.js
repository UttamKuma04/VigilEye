import { useCallback, useEffect, useRef, useState } from "react";
import { openVoiceCall } from "../../services/interviews";

const TOPIC = "interview";
const READY_TIMEOUT_MS = 10000;
// A call that lasted this long and then dropped is worth redialling; one that
// keeps failing at once is not.
const REDIAL_AFTER_MS = 15000;
const FINALIZE_TIMEOUT_MS = 3500; // the interviewer answers at once if nothing is unfinished

/**
 * A live voice call with the interviewer over LiveKit. It only listens and
 * speaks: phrases go to `onPhrase`, `onTurn` fires when the candidate seems to
 * have finished, and sending the answer is still the page's decision.
 *
 * The microphone is closed by silencing it rather than by unpublishing, so it
 * opens instantly and the first word of an answer is not clipped.
 */
export default function useLiveCall({ interviewId, clipPlaying, busy, onPhrase, onTurn, onDrop }) {
  const [status, setStatus] = useState("off"); // off | connecting | on
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [speakingId, setSpeakingId] = useState(null);
  const call = useRef(null);
  const closed = clipPlaying || busy || speakingId !== null;
  const latest = useRef({ onPhrase, onTurn, onDrop, closed, interim: "" });

  useEffect(() => {
    Object.assign(latest.current, { onPhrase, onTurn, onDrop, closed });
  });

  const showInterim = useCallback((text) => {
    latest.current.interim = text;
    setInterim(text);
  }, []);

  const send = useCallback((message) => {
    const c = call.current;
    if (!c?.ready) return;
    c.room.localParticipant
      .publishData(new TextEncoder().encode(JSON.stringify(message)), {
        reliable: true,
        topic: TOPIC,
      })
      .catch(() => {}); // a dropped call reports itself through Disconnected
  }, []);

  const stop = useCallback(() => {
    const c = call.current;
    call.current = null;
    c?.settle?.(false);
    c?.finalized?.();
    c?.mic?.stop();
    c?.room?.disconnect();
    c?.players.forEach((el) => el.remove());
    showInterim("");
    setSpeakingId(null);
    setStatus("off");
  }, [showInterim]);

  /** Resolves false when no call could be made, so another path can be tried. */
  const start = useCallback(async () => {
    if (call.current) return true;
    const c = { room: null, mic: null, players: [], ready: false, settle: null, finalized: null };
    call.current = c;
    const live = () => call.current === c;
    setError("");
    setNotice("");
    setStatus("connecting");

    const unavailable = () => {
      if (!live()) return true; // the candidate cancelled; nothing to fall back to
      stop();
      return false;
    };

    let livekit, ticket;
    try {
      [ticket, livekit] = await Promise.all([openVoiceCall(interviewId), import("livekit-client")]);
    } catch {
      return unavailable();
    }
    if (!live()) return true;

    try {
      const mic = await livekit.createLocalAudioTrack({
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      });
      if (!live()) {
        mic.stop();
        return true;
      }
      c.mic = mic;
    } catch {
      return unavailable(); // the other path asks again and explains what is wrong
    }

    const room = new livekit.Room();
    c.room = room;
    const ready = new Promise((resolve) => {
      c.settle = resolve;
      setTimeout(() => resolve(false), READY_TIMEOUT_MS);
    });
    const dropped = () => {
      if (!live()) return;
      if (!c.ready) return c.settle(false);
      stop();
      if (Date.now() - c.readyAt > REDIAL_AFTER_MS) latest.current.onDrop();
      else setError("The voice connection dropped.");
    };
    room
      .on(livekit.RoomEvent.TrackSubscribed, (track) => {
        if (track.kind !== "audio") return;
        const player = track.attach();
        c.players.push(player);
        document.body.append(player);
      })
      .on(livekit.RoomEvent.Disconnected, dropped)
      // The interviewer is the only other participant; without it we would sit
      // in an empty room using up free minutes.
      .on(livekit.RoomEvent.ParticipantDisconnected, dropped)
      .on(livekit.RoomEvent.DataReceived, (payload, _from, _kind, topic) => {
        if (topic !== TOPIC || !live()) return;
        const message = JSON.parse(new TextDecoder().decode(payload));
        if (message.type === "ready") c.settle(true);
        else if (message.type === "transcript" && message.final) {
          if (message.text) latest.current.onPhrase(message.text);
          showInterim("");
        } else if (message.type === "transcript") showInterim(message.text);
        else if (message.type === "turn") latest.current.onTurn();
        else if (message.type === "speaking") setSpeakingId(message.id);
        else if (message.type === "finalized") c.finalized?.();
        else if (message.type === "idle") {
          stop();
          setNotice("It was turned off after five quiet minutes.");
        }
      });

    try {
      await room.connect(ticket.url, ticket.token);
      await room.localParticipant.publishTrack(c.mic);
    } catch {
      return unavailable(); // includes the free minutes having run out
    }
    if (!(await ready) || !live()) return unavailable();
    c.ready = true;
    c.readyAt = Date.now();
    c.mic.mediaStreamTrack.enabled = !latest.current.closed;
    setStatus("on");
    return true;
  }, [interviewId, showInterim, stop]);

  useEffect(() => {
    const c = call.current;
    if (!c?.ready) return;
    c.mic.mediaStreamTrack.enabled = !closed;
  }, [closed]);

  const isLive = useCallback(() => Boolean(call.current?.ready), []);
  const speak = useCallback(
    (ids) => {
      setSpeakingId(ids[0]); // now, not when the agent confirms: the mic must not open first
      send({ type: "speak", ids });
    },
    [send]
  );
  const hush = useCallback(() => {
    send({ type: "stop" });
    setSpeakingId(null);
  }, [send]);

  /** Settles the last words; resolves with any that never were. */
  const flush = useCallback(async () => {
    const c = call.current;
    if (c?.ready) {
      await new Promise((resolve) => {
        c.finalized = resolve;
        send({ type: "finalize" });
        setTimeout(resolve, FINALIZE_TIMEOUT_MS);
      });
      c.finalized = null;
    }
    const leftover = latest.current.interim;
    showInterim("");
    return leftover;
  }, [send, showInterim]);

  useEffect(() => stop, [stop]);

  return { status, interim, error, notice, speakingId, start, stop, isLive, speak, hush, flush };
}
