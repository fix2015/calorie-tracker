import { useEffect, useRef, useState } from 'react';

export const prefersReducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Animates a number towards `value`; jumps straight to it when the user prefers reduced motion. */
export function useCountUp(value, duration = 450) {
  const [shown, setShown] = useState(value);
  const current = useRef(value);
  useEffect(() => {
    const from = current.current;
    if (from === value) return undefined;
    const length = prefersReducedMotion() ? 0 : duration;
    const start = performance.now();
    let frame;
    const tick = (now) => {
      const p = length ? Math.min(1, Math.max(0, (now - start) / length)) : 1;
      current.current = Math.round(from + (value - from) * (1 - (1 - p) ** 3));
      setShown(current.current);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);
  return shown;
}
