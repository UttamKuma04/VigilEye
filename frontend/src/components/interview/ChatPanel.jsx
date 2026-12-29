import { ArrowDownIcon, SpeakerLoudIcon, StopIcon } from "@radix-ui/react-icons";
import { Badge, Box, Button, Flex, IconButton, Text, Tooltip } from "@radix-ui/themes";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import RichText from "./RichText";

const NEAR_BOTTOM_PX = 80;

/**
 * The conversation. It follows the newest message, except while the reader
 * has scrolled up: yanking them back mid-sentence is worse than a button.
 */
export default function ChatPanel({ messages, pending, thinking, speakingId, onSpeak, onStop, children }) {
  const scroller = useRef(null);
  const following = useRef(true);
  const gliding = useRef(false); // our own smooth scroll is under way
  const [behind, setBehind] = useState(false);

  function toLatest() {
    const el = scroller.current;
    following.current = true;
    gliding.current = true;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    setBehind(false);
  }

  // The box below grows as words arrive and the messages reflow with the
  // window. Either one would otherwise leave the newest message half hidden.
  useEffect(() => {
    const el = scroller.current;
    const watch = new ResizeObserver(() => {
      if (following.current) el.scrollTop = el.scrollHeight;
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // Sending is a clear sign they are done reading older messages.
  useLayoutEffect(() => {
    if (pending) following.current = true;
  }, [pending]);

  useLayoutEffect(() => {
    if (following.current) toLatest();
    else setBehind(true);
  }, [messages.length, pending, thinking]);

  function handleScrollEnd() {
    // A smooth scroll cut short by a layout change is not the reader
    // scrolling up, so finish it instead of giving up on following.
    if (gliding.current && following.current) {
      gliding.current = false;
      const el = scroller.current;
      el.scrollTop = el.scrollHeight;
      return;
    }
    handleScroll();
  }

  function handleScroll() {
    gliding.current = false;
    const el = scroller.current;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    following.current = near;
    if (near) setBehind(false);
  }

  return (
    <Box className="iv-chat">
      {/* Only a person's own scrolling should stop the follow, so wheel and
          touch are what is watched; smooth scrolling fires `scroll` too. */}
      <Box
        ref={scroller}
        className="iv-chat-scroll"
        onWheel={handleScroll}
        onTouchMove={handleScroll}
        onKeyUp={handleScroll}
        onScrollEnd={handleScrollEnd}
        role="log"
        aria-label="Interview conversation"
        tabIndex={0}
      >
        <Flex direction="column" gap="4" p="4">
          {messages.map((m) => (
            <Message
              key={m.id}
              message={m}
              speaking={speakingId === m.id}
              onSpeak={onSpeak && (() => onSpeak(m.id))}
              onStop={onStop}
            />
          ))}
          {pending && <Message message={{ role: "CANDIDATE", kind: "ANSWER", ...pending }} />}
          {thinking && (
            <Flex align="center" gap="2" role="status">
              <span className="iv-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <Text size="1" color="gray">
                {thinking}
              </Text>
            </Flex>
          )}
          {children}
        </Flex>
      </Box>
      {behind && (
        <Button className="iv-latest" size="1" radius="full" onClick={toLatest}>
          <ArrowDownIcon /> Latest message
        </Button>
      )}
    </Box>
  );
}

export function Message({ message, speaking, onSpeak, onStop }) {
  const mine = message.role === "CANDIDATE";
  if (message.kind === "SKIP") {
    return (
      <Text size="1" color="gray" align="center">
        {message.text}
      </Text>
    );
  }
  return (
    <Box className="iv-message" data-mine={mine} data-kind={message.kind}>
      <Flex align="center" gap="2" mb="1" minHeight="20px" justify={mine ? "end" : "start"}>
        <Text size="1" weight="medium" color="gray">
          {mine ? "You" : "Interviewer"}
        </Text>
        {message.kind === "FOLLOW_UP" && (
          <Badge size="1" color="gray">
            Follow-up
          </Badge>
        )}
        {!mine && onSpeak && (
          <Tooltip content={speaking ? "Stop" : "Hear this"}>
            <IconButton
              size="1"
              variant="ghost"
              color={speaking ? "indigo" : "gray"}
              onClick={speaking ? onStop : onSpeak}
              aria-label={speaking ? "Stop speaking" : "Hear this message"}
            >
              {speaking ? <StopIcon /> : <SpeakerLoudIcon />}
            </IconButton>
          </Tooltip>
        )}
      </Flex>
      <Box className="iv-bubble">
        {/* Candidate text is shown as typed; only the interviewer writes markup. */}
        {mine ? <p className="iv-prose">{message.text}</p> : <RichText>{message.text}</RichText>}
        {message.has_workspace && (
          <Text as="div" size="1" mt="1" className="iv-attached">
            Work attached
          </Text>
        )}
      </Box>
    </Box>
  );
}
