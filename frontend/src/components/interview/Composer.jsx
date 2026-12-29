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
  skipLabel,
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
          <Text as="div" size="3" className="iv-turn-title" role={turn.state === "error" ? "alert" : "status"}>
            {turn.title}
          </Text>
          <Text as="div" className="iv-hint" data-interim={Boolean(voice.interim)}>
            <span>{voice.interim || turn.detail}</span>
          </Text>
        </Box>
        {turn.retry && (
          <Button variant="soft" onClick={voice.start}>
            Turn it on
          </Button>
        )}
      </Flex>
      <TextArea
        ref={field}
        size="3"
        rows={3}
        resize="vertical"
        value={text}
        maxLength={10000}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && canSend) onSend();
        }}
        placeholder="Your words show up here. You can type too."
        aria-label="Your answer"
        disabled={busy}
      />
      <Flex justify="end" gap="2" mt="3">
        <Button size="3" variant="soft" onClick={onSkip} disabled={busy}>
          {skipLabel}
        </Button>
        <Button size="3" onClick={onSend} disabled={!canSend || busy} title="Ctrl + Enter">
          {sendLabel}
        </Button>
      </Flex>
    </Box>
  );
}

function describeTurn({ voice, autoSend, busy, started }) {
  if (busy) return { state: "closed", title: "Answer sent", detail: "Your microphone is off for now." };
  if (voice.speakingId !== null)
    return {
      state: "closed",
      title: "OvynAI is talking",
      detail: "Your microphone comes on when it stops.",
    };
  if (voice.listening)
    return {
      state: "open",
      title: started ? "I’m listening" : "Your turn, go ahead",
      detail: autoSend
        ? "Pause for a few seconds and your answer is sent."
        : "Talk while you work. Press send when you’re done.",
    };
  if (voice.status === "connecting")
    return { state: "closed", title: "Turning on your microphone", detail: "Say yes if your browser asks." };
  if (voice.error) return { state: "error", title: voice.error, detail: "", retry: true };
  return { state: "closed", title: "Your microphone is off", detail: voice.notice, retry: true };
}
