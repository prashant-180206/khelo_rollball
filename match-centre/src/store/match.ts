// The open match: action log, derived state and offline-first sync.
//
//  serverLog  actions the server has accepted (ordered by seq)
//  pending    actions made on this device that the server has not confirmed yet
//  State      = replay(serverLog + pending). Local actions show instantly, even
//               with no connection, and are pushed in order when it returns.
//
// Timestamps use `now()` = device clock + offset to the server clock, so the
// game clock agrees across devices (and survives a tablet with a wrong clock).
import { create } from 'zustand';
import {
  apply, derive, initState, takeFX,
  type Action, type Derived, type Effect, type MatchState,
} from '../engine';
import { API_URL, CONFIG } from '../config';
import { actionService } from '../services/actionService';
import { matchService } from '../services/matchService';
import { openLive } from '../lib/live';
import { onReconnect } from '../lib/network';
import { storage } from '../lib/storage';
import { toApiError } from '../api/client';
import { useAuth } from './auth';

export interface Notice { id: string; kind: 'toast' | 'banner' | 'buzz'; text: string; level?: Effect['level']; undo?: string }

interface Persisted { serverLog: Action[]; pending: Action[]; pulledSeq: number; offset: number }

interface MatchStore {
  matchId: string | null;
  loaded: boolean;
  S: MatchState;
  D: Derived;
  serverLog: Action[];
  pending: Action[];
  pulledSeq: number;
  offset: number;
  notices: Notice[];
  syncing: boolean;
  lastSyncAt: number | null;
  open: (id: string) => Promise<void>;
  close: () => void;
  dispatch: (a: { type: string; [k: string]: unknown }) => string;
  syncNow: () => Promise<void>;
  notify: (text: string, o?: Partial<Notice>) => void;
  dismiss: (id: string) => void;
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const mine = new Set<string>();
let timer: ReturnType<typeof setInterval> | null = null;
let unsubReconnect: (() => void) | null = null;
let closeLive: (() => void) | null = null;
let live = false;
let inflight = false;
let again = false; // a change was announced while a sync was already running
let blocked = ''; // the last "server will not take these" message shown
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let noticeSeq = 0;

/** Saved logs are per server, so switching servers never mixes two histories. */
const logKey = (id: string) => `match:${API_URL}:${id}`;
/** Sent automatically by every screen, so a refusal is not worth a message. */
const AUTOMATIC = new Set(['CLOCK_EXPIRE', 'TIMEOUT_END']);

const empty = () => { const S = initState(); return { S, D: derive(S) }; };

/** Replay a log. Effects are collected only for actions listed in `fxFor`. */
function rebuild(log: Action[], fxFor: Set<string>, remote: boolean) {
  let S = initState();
  const out: Notice[] = [];
  takeFX();
  for (const a of log) {
    S = apply(S, a);
    const fx = takeFX();
    if (!fxFor.has(a.id)) continue;
    for (const f of fx) {
      // Other operators' toasts (and their Undo buttons) are not ours to show.
      if (remote && f.kind === 'toast') continue;
      out.push({ id: `n${++noticeSeq}`, kind: f.kind, text: f.text, level: f.level, undo: f.undo });
    }
  }
  return { S, D: derive(S), notices: out };
}

const ordered = (log: Action[]) => [...log].sort((x, y) => (x.seq ?? 0) - (y.seq ?? 0));

export const useMatch = create<MatchStore>((set, get) => {
  const persist = () => {
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      const { matchId, serverLog, pending, pulledSeq, offset } = get();
      if (matchId) void storage.set(logKey(matchId), { serverLog, pending, pulledSeq, offset } satisfies Persisted);
    }, 250);
  };

  const addNotices = (n: Notice[]) => { if (n.length) set(s => ({ notices: [...s.notices, ...n].slice(-6) })); };

  return {
    matchId: null, loaded: false, ...empty(), serverLog: [], pending: [], pulledSeq: 0, offset: 0,
    notices: [], syncing: false, lastSyncAt: null,

    async open(id) {
      get().close();
      mine.clear();
      const saved = await storage.get<Persisted>(logKey(id));
      const serverLog = saved?.serverLog ?? [], pending = saved?.pending ?? [];
      pending.forEach(a => mine.add(a.id));
      const { S, D } = rebuild([...ordered(serverLog), ...pending], new Set(), false);
      set({ matchId: id, serverLog, pending, pulledSeq: saved?.pulledSeq ?? 0, offset: saved?.offset ?? 0, notices: [], loaded: true, S, D });
      timer = setInterval(() => {
        // with live updates up, only push what is waiting and pull now and then
        const { pending, lastSyncAt } = get();
        if (!live || pending.length || Date.now() - (lastSyncAt ?? 0) >= CONFIG.livePullIntervalMs) void get().syncNow();
      }, CONFIG.pullIntervalMs);
      closeLive = openLive(id, () => { void get().syncNow(); }, up => { live = up; });
      unsubReconnect = onReconnect(() => { void get().syncNow(); });
      void get().syncNow();
    },

    close() {
      if (timer) clearInterval(timer);
      timer = null;
      unsubReconnect?.(); unsubReconnect = null;
      closeLive?.(); closeLive = null;
      live = false; again = false; blocked = '';
      if (persistTimer) { clearTimeout(persistTimer); persistTimer = null; }
      const { matchId, serverLog, pending, pulledSeq, offset } = get();
      if (matchId) void storage.set(logKey(matchId), { serverLog, pending, pulledSeq, offset } satisfies Persisted);
      set({ matchId: null, loaded: false, ...empty(), serverLog: [], pending: [], pulledSeq: 0, notices: [] });
    },

    dispatch(partial) {
      const s = get();
      const a: Action = {
        ...(partial as Action),
        id: (partial.id as string) || uid(),
        ts: Date.now() + s.offset,
        by: useAuth.getState().user?.role ?? 'local',
      };
      mine.add(a.id);
      const pending = [...s.pending, a];
      const r = rebuild([...ordered(s.serverLog), ...pending], new Set([a.id]), false);
      set({ pending, S: r.S, D: r.D });
      addNotices(r.notices);
      persist();
      void get().syncNow();
      return a.id;
    },

    async syncNow() {
      const id = get().matchId;
      if (!id) return;
      if (inflight) { again = true; return; }
      inflight = true;
      set({ syncing: true });
      try {
        // 1. push what this device did, in order
        const batch = get().pending.slice(0, 100);
        if (batch.length) {
          const res = await actionService.push(id, batch);
          blocked = '';
          const done = new Set(batch.map(b => b.id));
          const refused = (res.rejected ?? []).filter(r => !AUTOMATIC.has(r.type));
          const have = new Set(get().serverLog.map(a => a.id));
          set(s => ({
            serverLog: [...s.serverLog, ...res.actions.filter(a => !have.has(a.id))],
            pending: s.pending.filter(p => !done.has(p.id)),
          }));
          // Drop what the server refused and show the state it actually has.
          if (res.rejected?.length) {
            const r = rebuild([...ordered(get().serverLog), ...get().pending], new Set(), false);
            set({ S: r.S, D: r.D });
          }
          if (refused.length) {
            const more = refused.length > 1 ? ` (and ${refused.length - 1} more)` : '';
            get().notify(`Not saved: ${refused[0].message}${more}`, { level: 'danger', kind: 'banner' });
          }
        }
        // 2. pull what other devices did
        const t0 = Date.now();
        let res = await actionService.pull(id, get().pulledSeq);
        const t1 = Date.now();
        let serverLog = get().serverLog;
        let base = get().pulledSeq;
        if (res.seq < base) { // the server log was reset: start again from the beginning
          serverLog = []; base = 0;
          res = await actionService.pull(id, 0);
        }
        const known = new Set(serverLog.map(a => a.id));
        const fresh = res.actions.filter(a => !known.has(a.id));
        // Only recent actions from other devices raise banners or the buzzer. Catching up on a
        // match's history (first open, back online) must not replay old "Full time" alerts.
        const recent = Date.now() + get().offset - 20_000;
        const remoteIds = new Set(fresh.filter(a => !mine.has(a.id) && a.ts >= recent).map(a => a.id));
        const nextLog = [...serverLog, ...fresh];
        const pulledSeq = res.actions.reduce((m, a) => Math.max(m, a.seq ?? 0), base);
        const offset = Math.round(res.serverNow - (t0 + (t1 - t0) / 2));
        const pending = get().pending;
        const r = rebuild([...ordered(nextLog), ...pending], remoteIds, true);
        set({ serverLog: nextLog, pulledSeq, offset, S: r.S, D: r.D, lastSyncAt: Date.now() });
        addNotices(r.notices);
        void matchService.invalidateLists();
      } catch (e) {
        const err = toApiError(e);
        if (!err.isNetwork && err.status === 404) get().notify('This match no longer exists on the server.', { level: 'danger' });
        // the whole request was refused: keep the events and say why, once
        if (!err.isNetwork && (err.status === 403 || err.status === 409 || err.status === 422) && get().pending.length && blocked !== err.message) {
          blocked = err.message;
          get().notify(`${get().pending.length} change(s) not on the server yet: ${err.message}`, { level: 'danger', kind: 'banner' });
        }
        // network errors are expected rink-side: the outbox keeps the data
      } finally {
        inflight = false;
        set({ syncing: false });
        persist();
        if (again) { again = false; void get().syncNow(); }
      }
    },

    notify(text, o = {}) { addNotices([{ id: `n${++noticeSeq}`, kind: 'toast', text, ...o }]); },
    dismiss(id) { set(s => ({ notices: s.notices.filter(n => n.id !== id) })); },
  };
});

/** Server-aligned time. Use this instead of Date.now() on match screens. */
export const now = () => Date.now() + useMatch.getState().offset;
