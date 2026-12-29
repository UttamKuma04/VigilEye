import { PaperPlaneIcon } from "@radix-ui/react-icons";
import { Box, Button, Flex, Text, TextArea } from "@radix-ui/themes";
import { useEffect, useRef } from "react";
import MicIcon from "./MicIcon";

/**
 * Whose turn it is, and the answer so far. The microphone needs no button: it
 * opens when a question ends and closes when the candidate stops talking.
 * Speech lands in the text box, so a misheard term can be corrected; typing
 * there switches off automatic sending for that answer.
 */
export default function Composer({
  text,
  onChange,
  voice,
  autoSend,
  canSend,
  busy,
  sendLabel,
  onSend,
  onSkip,
}) {
  const field = useRef(null);
  const turn = describeTurn({ voice, autoSend, busy, started: Boolean(text || voice.interim) });

  // Keep the newest dictated words in view.
  useEffect(() => {
    const el = field.current;
    if (el && document.activeElement !== el) el.scrollTop = el.scrollHeight;
  }, [text]);

  return (
    <Box className="iv-composer">
      <Flex align="center" gap="3" mb="3" className="iv-turn" data-state={turn.state}>
        <span className="iv-turn-mic" aria-hidden="true">
          <MicIcon />
        </span>
        <Box flexGrow="1" minWidth="0">
          <Text as="div" size="2" weight="medium" role={turn.state === "error" ? "alert" : "status"}>
            {turn.title}
          </Text>
          <Text as="div" size="1" className="iv-hint" data-interim={Boolean(voice.interim)}>
            {voice.interim || turn.detail}
          </Text>
        </Box>
        {turn.retry && (
          <Button size="1" variant="soft" onClick={voice.start}>
            Turn on mic
          </Button>
        )}
      </Flex>
      <TextArea
        ref={field}
        size="2"
        rows={3}
        resize="vertical"
        value={text}
        maxLength={10000}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && canSend) onSend();
        }}
        placeholder="Your words appear here. You can also type."
        aria-label="Your answer"
        disabled={busy}
      />
      <Flex justify="end" gap="2" mt="3">
        <Button variant="soft" color="gray" onClick={onSkip} disabled={busy}>
          Skip
        </Button>
        <Button onClick={onSend} disabled={!canSend || busy} title="Ctrl + Enter">
          {sendLabel} <PaperPlaneIcon />
        </Button>
      </Flex>
    </Box>
  );
}

function describeTurn({ voice, autoSend, busy, started }) {
  if (busy) return { state: "closed", title: "Microphone off", detail: "Your answer is with the interviewer." };
  if (voice.speakingId !== null)
    return {
      state: "closed",
      title: "The interviewer is speaking",
      detail: "Your microphone turns on when they finish.",
    };
  if (voice.listening)
    return {
      state: "open",
      title: started ? "Listening" : "Your turn. Speak now.",
      detail: autoSend
        ? "Your answer is sent a few seconds after you stop talking."
        : "Talk while you work, then press Send when you are ready.",
    };
  if (voice.status === "connecting")
    return { state: "closed", title: "Turning on your microphone", detail: "Allow it if your browser asks." };
  if (voice.error) return { state: "error", title: voice.error, detail: "", retry: true };
  return { state: "closed", title: "Microphone off", detail: voice.notice, retry: true };
}
