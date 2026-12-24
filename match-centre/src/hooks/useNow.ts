import { useEffect, useState } from 'react';
import { now } from '../store/match';

/** Server-aligned current time, re-rendering every `ms`. Use 100 for a clock, 1000 for labels. */
export function useNow(ms = 100, active = true): number {
  const [t, setT] = useState(now());
  useEffect(() => {
    if (!active) return;
    setT(now());
    const i = setInterval(() => setT(now()), ms);
    return () => clearInterval(i);
  }, [ms, active]);
  return t;
}
