import { PaperPlaneIcon } from "@radix-ui/react-icons";
import { Box, Button, Flex, Switch, Text, TextArea } from "@radix-ui/themes";
import { useEffect, useRef } from "react";
import MicIcon from "./MicIcon";

/**
 * Speech lands here as editable text: recognition mangles technical terms, and
 * people pause to think. On a live call the candidate can choose to have it
 * sent when they stop talking; otherwise they decide when it is finished.
 */
export default function Composer({
  text,
  onChange,
  voice,
  handsFree,
  onHandsFree,
  canSend,
  busy,
  sendLabel,
  onSend,
  onSkip,
}) {
  const field = useRef(null);
  const listening = voice.status === "on";
  const interviewerSpeaking = voice.speakingId !== null;

  // Keep the newest dictated words in view.
  useEffect(() => {
    const el = field.current;
    if (el && document.activeElement !== el) el.scrollTop = el.scrollHeight;
  }, [text]);

  let hint = "Press Speak and talk, or type your answer.";
  if (voice.error) hint = voice.error;
  else if (voice.status === "connecting") hint = "Connecting the microphone…";
  else if (listening && voice.interim) hint = voice.interim;
  else if (listening && interviewerSpeaking)
    hint = voice.interruptible
      ? "The interviewer is speaking. You can cut in."
      : "Listening starts when the interviewer finishes.";
  else if (listening && voice.live && handsFree)
    hint = "Listening. Your answer is sent when you stop talking.";
  else if (listening) hint = "Listening. Take your time, then send.";
  else if (voice.notice) hint = voice.notice;

  return (
    <Box className="iv-composer">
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
        placeholder="Your answer"
        aria-label="Your answer"
        disabled={busy}
      />
      <Text
        as="div"
        size="1"
        color={voice.error ? "red" : "gray"}
        className="iv-hint"
        data-interim={Boolean(listening && voice.interim)}
        role={voice.error ? "alert" : undefined}
      >
        {hint}
      </Text>
      {voice.live && (
        <Text as="label" size="2" mb="3" className="iv-handsfree">
          <Switch size="1" checked={handsFree} onCheckedChange={onHandsFree} />
          Send when I stop talking
        </Text>
      )}
      <Flex align="center" justify="between" gap="2">
        <Button
          variant={listening ? "solid" : "soft"}
          color={listening ? "red" : "indigo"}
          onClick={listening ? voice.stop : voice.start}
          loading={voice.status === "connecting"}
          disabled={busy}
          aria-pressed={listening}
        >
          <MicIcon />
          {listening ? "Stop mic" : "Speak"}
        </Button>
        <Flex gap="2">
          <Button variant="soft" color="gray" onClick={onSkip} disabled={busy}>
            Skip
          </Button>
          <Button onClick={onSend} disabled={!canSend || busy} title="Ctrl + Enter">
            {sendLabel} <PaperPlaneIcon />
          </Button>
        </Flex>
      </Flex>
    </Box>
  );
}
