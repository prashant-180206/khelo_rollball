// Live updates for one match over WebSocket. The message only says that
// something changed; the caller then reads the events over REST, so nothing is
// lost if a message is missed. Reconnects with a growing delay.
import { refreshSession } from '../api/client';
import { API_URL } from '../config';
import { tokens } from './secureStore';

export function openLive(matchId: string, onChange: () => void, onStatus: (live: boolean) => void): () => void {
  let socket: WebSocket | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let delay = 1000;
  let closed = false;

  const connect = () => {
    if (closed) return;
    const ws = new WebSocket(`${API_URL.replace(/^http/, 'ws')}/ws/matches/${matchId}`);
    socket = ws;
    // the token goes in the first message, never in the URL
    ws.onopen = () => ws.send(JSON.stringify({ type: 'auth', token: tokens.getAccess() ?? '' }));
    ws.onmessage = () => {
      delay = 1000;
      onStatus(true);
      onChange();
    };
    ws.onclose = e => {
      onStatus(false);
      if (closed || e.code === 4403) return; // not assigned to this match: retrying will not help
      const again = () => { retry = setTimeout(connect, delay); delay = Math.min(delay * 2, 30_000); };
      if (e.code === 4401) refreshSession().then(again, again);
      else again();
    };
  };
  connect();

  return () => {
    closed = true;
    if (retry) clearTimeout(retry);
    socket?.close();
  };
}
