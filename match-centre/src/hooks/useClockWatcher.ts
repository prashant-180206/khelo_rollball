// Fires the automatic clock events: end of period, end of a team time-out.
// Every connected device runs this; the engine ignores a duplicate, so it does
// not matter which one gets there first.
import { useEffect } from 'react';
import { elapsedAt, pdur } from '../engine';
import { now, useMatch } from '../store/match';

export function useClockWatcher() {
  useEffect(() => {
    const fired = new Set<string>();
    const i = setInterval(() => {
      const { S, dispatch } = useMatch.getState();
      if (!S.setup) return;
      const t = now(), d = pdur(S, S.period);
      if (S.clock.running && d != null && elapsedAt(S, t) >= d) {
        const k = `exp:${S.period}:${S.clock.startedAt}`;
        if (!fired.has(k)) { fired.add(k); dispatch({ type: 'CLOCK_EXPIRE', period: S.period }); }
      }
      if (S.timeout && S.timeout.dur - (t - S.timeout.startedAt) <= 0) {
        const k = 'to:' + S.timeout.id;
        if (!fired.has(k)) { fired.add(k); dispatch({ type: 'TIMEOUT_END', tid: S.timeout.id }); }
      }
    }, 200);
    return () => clearInterval(i);
  }, []);
}
