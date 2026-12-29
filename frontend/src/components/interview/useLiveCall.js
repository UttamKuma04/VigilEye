import { useCallback, useEffect, useRef, useState } from "react";
import { openVoiceCall } from "../../services/interviews";

const TOPIC = "interview";
const READY_TIMEOUT_MS = 10000;
const FINALIZE_TIMEOUT_MS = 3500; // the interviewer answers at once if nothing is unfinished

/**
 * A live voice call with the interviewer over LiveKit. It only listens and
 * speaks: phrases go to `onPhrase`, `onTurn` fires when the candidate seems to
 * have finished, and sending the answer is still the page's decision.
 *
 * Connected only between Speak and Stop, because LiveKit's free minutes are
 * counted for as long as anyone is in the room.
 */
export default function useLiveCall({ interviewId, muted, onPhrase, onTurn }) {
  const [status, setStatus] = useState("off"); // off | connecting | on
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [speakingId, setSpeakingId] = useState(null);
  const call = useRef(null);
  const latest = useRef({ onPhrase, onTurn, muted, interim: "" });

  useEffect(() => {
    Object.assign(latest.current, { onPhrase, onTurn, muted });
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
      setError("The voice call dropped. Press Speak to reconnect.");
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
          setNotice("The mic was turned off after five quiet minutes. Press Speak to go on.");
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
    if (latest.current.muted) c.mic.mute();
    setStatus("on");
    return true;
  }, [interviewId, showInterim, stop]);

  useEffect(() => {
    const c = call.current;
    if (!c?.ready) return;
    if (muted) c.mic.mute();
    else c.mic.unmute();
  }, [muted]);

  const isLive = useCallback(() => Boolean(call.current?.ready), []);
  const speak = useCallback((ids) => send({ type: "speak", ids }), [send]);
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
