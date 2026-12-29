import { useEffect, useRef, useState } from "react";

/** Milliseconds until `endsAt`, once a second. Calls `onExpire` once, at zero. */
export default function useCountdown(endsAt, onExpire) {
  const [remaining, setRemaining] = useState(() => new Date(endsAt) - new Date());
  const expire = useRef(onExpire);

  useEffect(() => {
    expire.current = onExpire;
  });

  useEffect(() => {
    const interval = setInterval(() => {
      const left = new Date(endsAt) - new Date();
      setRemaining(left);
      if (left <= 0) {
        clearInterval(interval);
        expire.current?.();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [endsAt]);

  return Math.max(0, remaining);
}
