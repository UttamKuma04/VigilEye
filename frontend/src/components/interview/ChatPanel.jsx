import { ArrowDownIcon, SpeakerLoudIcon, StopIcon } from "@radix-ui/react-icons";
import { Box, Button, Flex, IconButton, Text, Tooltip } from "@radix-ui/themes";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Dots } from "../Signals";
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
  // Lines that were here on arrival are simply there. New ones, and the
  // opening, appear word by word as they are spoken.
  const [seen] = useState(() =>
    messages.some((m) => m.role === "CANDIDATE") ? messages.at(-1).id : 0
  );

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
        <Flex direction="column" gap="4" className="iv-chat-lines">
          {messages.map((m) => (
            <Message
              key={m.id}
              message={m}
              fresh={m.id > seen}
              speaking={speakingId === m.id}
              onSpeak={onSpeak && (() => onSpeak(m.id))}
              onStop={onStop}
            />
          ))}
          {pending && <Message fresh message={{ role: "CANDIDATE", kind: "ANSWER", ...pending }} />}
          {thinking && (
            <div className="iv-thinking" role="status">
              <span className="iv-bubble">
                <Dots />
              </span>
              {thinking.trim() || <span className="ov-sr">Thinking</span>}
            </div>
          )}
          {children}
        </Flex>
      </Box>
      {behind && (
        <Button className="iv-latest" size="2" onClick={toLatest}>
          <ArrowDownIcon /> Newest
        </Button>
      )}
    </Box>
  );
}

export function Message({ message, fresh = false, speaking, onSpeak, onStop }) {
  const mine = message.role === "CANDIDATE";
  if (message.kind === "SKIP") {
    return (
      <Text color="gray" align="center">
        {message.text}
      </Text>
    );
  }
  return (
    // A sent answer already popped in while it was pending, so once the server
    // has it only the swap happens, unseen.
    <Box className="iv-message" data-mine={mine} data-kind={message.kind} data-fresh={fresh && (!mine || !message.id)}>
      <Flex align="center" gap="2" mb="1" minHeight="24px" justify={mine ? "end" : "start"}>
        <Text size="2" weight="medium">
          {mine ? "You" : message.kind === "FOLLOW_UP" ? "OvynAI follows up" : "OvynAI"}
        </Text>
        {!mine && onSpeak && (
          <Tooltip content={speaking ? "Stop" : "Hear it again"}>
            <IconButton
              size="1"
              variant="ghost"
              onClick={speaking ? onStop : onSpeak}
              aria-label={speaking ? "Stop speaking" : "Hear this again"}
            >
              {speaking ? <StopIcon /> : <SpeakerLoudIcon />}
            </IconButton>
          </Tooltip>
        )}
      </Flex>
      <div className="iv-bubble">
        {/* Candidate text is shown as typed; only the interviewer writes markup. */}
        {mine ? (
          <p className="iv-prose">{message.text}</p>
        ) : (
          <RichText reveal={fresh}>{message.text}</RichText>
        )}
        {message.has_workspace && <p className="iv-attached">Your work is attached</p>}
      </div>
    </Box>
  );
}
