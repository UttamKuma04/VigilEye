import { useCallback, useEffect, useRef, useState } from "react";
import { wsBaseUrl } from "../../services/api";

// Longer when a phrase is visibly unfinished; otherwise there is probably
// nothing left to settle and the wait would only delay sending.
const FINALIZE_TIMEOUT_MS = { unfinished: 1500, settled: 500 };

/**
 * Microphone to text. Audio streams to our server, which relays it to
 * Deepgram; settled phrases go to `onPhrase`, the phrase still being spoken
 * is `interim`. While `held` is true the mic stays open but nothing is sent,
 * so the interviewer's own voice is never transcribed as an answer.
 */
export default function useDictation({ interviewId, held, onPhrase }) {
  const [status, setStatus] = useState("off"); // off | connecting | on
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const session = useRef(null);
  const latest = useRef({ held, onPhrase, interim: "" });

  useEffect(() => {
    latest.current.held = held;
    latest.current.onPhrase = onPhrase;
  });

  const showInterim = useCallback((text) => {
    latest.current.interim = text;
    setInterim(text);
  }, []);

  const stop = useCallback(() => {
    const s = session.current;
    session.current = null;
    s?.finalized?.();
    s?.stream?.getTracks().forEach((t) => t.stop());
    s?.context?.close();
    if (s?.socket) {
      s.socket.onclose = null;
      s.socket.close();
    }
    showInterim("");
    setStatus("off");
  }, [showInterim]);

  const start = useCallback(async () => {
    if (session.current) return;
    const s = { stream: null, context: null, socket: null, finalized: null };
    session.current = s;
    const live = () => session.current === s;
    const fail = (message) => {
      if (!live()) return;
      stop();
      setError(message);
    };

    setError("");
    setStatus("connecting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      if (!live()) return stream.getTracks().forEach((t) => t.stop());
      s.stream = stream;
      stream.getAudioTracks()[0].onended = () => fail("The microphone was disconnected.");
    } catch (err) {
      return fail(
        err.name === "NotFoundError"
          ? "No microphone was found. You can type your answer instead."
          : "Microphone access is blocked. Allow it in your browser, or type your answer."
      );
    }

    try {
      s.context = new AudioContext();
      await s.context.audioWorklet.addModule("/pcm-worklet.js");
    } catch {
      return fail("This browser cannot capture audio. You can type your answer instead.");
    }
    if (!live()) return;

    const query = new URLSearchParams({
      token: localStorage.getItem("access") ?? "",
      rate: s.context.sampleRate,
    });
    const socket = new WebSocket(
      `${wsBaseUrl()}/ws/interviews/${interviewId}/transcribe/?${query}`
    );
    s.socket = socket;
    socket.onclose = () => fail("Live transcription disconnected. Press Speak to reconnect.");
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.type === "ready") {
        const node = new AudioWorkletNode(s.context, "pcm-worklet");
        node.port.onmessage = (e) => {
          if (!latest.current.held && socket.readyState === WebSocket.OPEN) socket.send(e.data);
        };
        s.context.createMediaStreamSource(s.stream).connect(node);
        // Silent output; connecting it is what keeps the graph running.
        node.connect(s.context.destination);
        setStatus("on");
      } else if (message.type === "transcript") {
        if (message.final) {
          if (message.text) latest.current.onPhrase(message.text);
          showInterim("");
        } else {
          showInterim(message.text);
        }
        if (message.finalized) s.finalized?.();
      } else if (message.type === "error") {
        fail(message.detail);
      }
    };
  }, [interviewId, showInterim, stop]);

  /**
   * Settles the last words before an answer is sent. Resolves with anything
   * that was still provisional if the service does not confirm in time.
   */
  const flush = useCallback(async () => {
    const s = session.current;
    if (s?.socket?.readyState === WebSocket.OPEN) {
      await new Promise((resolve) => {
        s.finalized = resolve;
        s.socket.send("finalize");
        setTimeout(
          resolve,
          latest.current.interim ? FINALIZE_TIMEOUT_MS.unfinished : FINALIZE_TIMEOUT_MS.settled
        );
      });
      s.finalized = null;
    }
    const leftover = latest.current.interim;
    showInterim("");
    return leftover;
  }, [showInterim]);

  useEffect(() => stop, [stop]);

  return { status, interim, error, start, stop, flush };
}
