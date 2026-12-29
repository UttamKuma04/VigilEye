import { useEffect, useRef, useState } from "react";

/** True while the element is on screen; with `once`, stays true after that. */
export function useInView({ once = false, threshold = 0.35 } = {}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    const watch = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting && once) watch.disconnect();
      },
      { threshold }
    );
    watch.observe(el);
    return () => watch.disconnect();
  }, [once, threshold]);

  return [ref, inView];
}

const query = "(prefers-reduced-motion: reduce)";

export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const update = () => setReduced(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduced;
}
