// Match engine: rules, timing maths, reducer and derived statistics.
// Ported from the web prototype's js/engine.js. The scoring, clock, foul and
// card rules are unchanged; additions are the shot / goal outcome events.
// Pure functions only. Every device replays the same action log through
// apply(), so all connected devices end up in the same state.
import type {
  Action, Derived, Effect, GoalHow, MatchEvent, MatchState, MissKind, PeriodKey, PlayerStats,
  Setup, ShotOutcome, ShotRecord, ShotResult, TeamId, ValidationError,
} from './types';

export * from './types';

export const PERIODS: Record<PeriodKey, string> = { H1: '1st Half', HT: 'Half-time', H2: '2nd Half', ET1: 'Extra time 1', ET2: 'Extra time 2', GG: 'Grand Goal', END: 'Full time' };
export const PSHORT: Record<PeriodKey, string> = { H1: '1H', HT: 'HT', H2: '2H', ET1: 'ET1', ET2: 'ET2', GG: 'GG', END: 'FT' };
export const ORDER: PeriodKey[] = ['H1', 'HT', 'H2', 'ET1', 'ET2', 'GG', 'END'];
export const PLAY = new Set<PeriodKey>(['H1', 'H2', 'ET1', 'ET2', 'GG']);
export const PRESETS: Record<string, { halfMin: number; breakMin: number; toPerHalf: number; label: string; sub: string }> = {
  Senior: { halfMin: 25, breakMin: 10, toPerHalf: 2, label: 'Senior', sub: 'Above 17' },
  Junior: { halfMin: 15, breakMin: 5, toPerHalf: 1, label: 'Junior', sub: 'Under 17' },
  'Sub-Junior': { halfMin: 10, breakMin: 2, toPerHalf: 1, label: 'Sub-Junior', sub: 'Under 14' },
  Mini: { halfMin: 7, breakMin: 2, toPerHalf: 1, label: 'Mini', sub: 'Under 11' },
};
export const STAGES = ['League / Pool', 'Pre-Quarter Final', 'Quarter Final', 'Semi Final', 'Third Place', 'Final'];
export const SIGN_ROLES: [string, string][] = [
  ['capA', 'Captain, Team A'], ['capB', 'Captain, Team B'],
  ['table1', 'Table official 1 (Scorer)'], ['table2', 'Table official 2 (Timekeeper)'],
  ['ref1', 'Referee 1'], ['ref2', 'Referee 2'],
  ['line1', 'Line referee 1'], ['line2', 'Line referee 2'],
  ['comm', 'Match commissioner'],
];

/** Remarks / protest on the scoresheet. Its signature is optional, so it is not in SIGN_ROLES. */
export const REMARKS_MAX = 180;

/** Labels for the two new outcome groups the client asked for. */
export const GOAL_HOW: { key: GoalHow; label: string }[] = [
  { key: 'direct', label: 'Direct shot' },
  { key: 'pole_in', label: 'Hit the pole & went in' },
  { key: 'rebound', label: 'Rebound' },
  { key: 'penalty', label: 'Penalty' },
];
export const NOT_SCORED: { key: ShotResult; label: string }[] = [
  { key: 'saved', label: 'Saved' },
  { key: 'pole', label: 'Hit the pole (no goal)' },
  { key: 'miss', label: 'Missed' },
];
export const MISS_KINDS: { key: MissKind; label: string }[] = [
  { key: 'close', label: 'Close miss (just wide / over)' },
  { key: 'wide', label: 'Wide' },
];
export const OUTCOME_LABEL: Record<ShotOutcome, string> = {
  goal: 'Goal', saved: 'Saved', pole: 'Hit the pole', close: 'Close miss', wide: 'Wide',
};

const MUTATING = new Set(['GOAL', 'SHOT', 'FOUL', 'CARD', 'SUB', 'SUSPENSION', 'TIMEOUT', 'UNDO', 'RESTORE', 'EDIT', 'RELEASE', 'REMARKS']);
export const UNDOABLE = new Set(['GOAL', 'SHOT', 'FOUL', 'CARD', 'SUB', 'SUSPENSION', 'TIMEOUT', 'OFFICIAL_TO']);
export const other = (t: TeamId): TeamId => (t === 'A' ? 'B' : 'A');
export const TEAMS: TeamId[] = ['A', 'B'];

// ---------- formatting ----------
export const pad = (n: number) => String(n).padStart(2, '0');
export function fmtDown(ms: number) {
  ms = Math.max(0, ms);
  if (ms > 0 && ms < 60000) return (Math.floor(ms / 100) / 10).toFixed(1);
  const t = Math.ceil(ms / 1000);
  return pad(Math.floor(t / 60)) + ':' + pad(t % 60);
}
export function fmtSec(ms: number) { const t = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(t / 60) + ':' + pad(t % 60); }
export function fmtMT(ms: number) { const t = Math.max(0, Math.floor(ms / 1000)); return pad(Math.floor(t / 60)) + ':' + pad(t % 60); }
export function hash(str: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

// ---------- state & timing ----------
export function initState(): MatchState {
  return {
    setup: null, status: 'setup', period: 'H1',
    clock: { running: false, base: 0, startedAt: 0 },
    bases: {},
    poss: { team: null, since: 0, acc: { A: 0, B: 0 } },
    events: [], timeout: null, sign: {}, verified: null, remarks: '',
  };
}
export function pdur(st: MatchState, p: PeriodKey): number | null {
  if (!st.setup) return null;
  const r = st.setup.rules;
  const m: Partial<Record<PeriodKey, number>> = { H1: r.halfMin, HT: r.breakMin, H2: r.halfMin, ET1: r.etMin, ET2: r.etMin };
  return m[p] == null ? null : (m[p] as number) * 60000;
}
export function elapsedAt(st: MatchState, ts: number) {
  const c = st.clock;
  let e = c.base + (c.running ? ts - c.startedAt : 0);
  const d = pdur(st, st.period);
  if (d != null) e = Math.min(e, d);
  return Math.max(0, e);
}
export function totalPlayAt(st: MatchState, ts: number) {
  let t = 0;
  for (const k of PLAY) if (k !== st.period) t += st.bases[k] || 0;
  if (PLAY.has(st.period)) t += elapsedAt(st, ts);
  return t;
}
export function periodOffset(st: MatchState, p: PeriodKey) {
  const r = st.setup!.rules, h = r.halfMin * 60000, e = r.etMin * 60000;
  const o: Record<PeriodKey, number> = { H1: 0, HT: h, H2: h, ET1: 2 * h, ET2: 2 * h + e, GG: 2 * h + 2 * e, END: 2 * h };
  return o[p] || 0;
}
export function matchTimeAt(st: MatchState, ts: number) { return periodOffset(st, st.period) + (PLAY.has(st.period) ? elapsedAt(st, ts) : 0); }
export function isExpired(st: MatchState, ts: number) { const d = pdur(st, st.period); return d != null && elapsedAt(st, ts) >= d && st.period !== 'END'; }

// ---------- reducer ----------
let FX: Effect[] = [];
const fx = (kind: Effect['kind'], text: string, buzz?: string | null, extra: Partial<Effect> = {}) => { FX.push({ kind, text, buzz, ...extra }); };
export function takeFX() { const f = FX; FX = []; return f; }

function flushPoss(st: MatchState, ts: number) {
  const c = st.clock, p = st.poss;
  if (c.running && p.team) {
    const d = pdur(st, st.period);
    let end = ts;
    if (d != null) end = Math.min(ts, c.startedAt + d - c.base);
    p.acc[p.team] += Math.max(0, end - p.since);
  }
  p.since = ts;
}
export function teamName(st: MatchState, t: TeamId) { return st.setup?.teams[t]?.name || 'Team ' + t; }
function countTeamFouls(st: MatchState, t: TeamId) { return st.events.filter(e => !e.voided && e.team === t && (e.type === 'FOUL' || (e.type === 'CARD' && e.foul))).length; }
function sysEvent(st: MatchState, ts: number, text: string) {
  st.events.push({ id: 'sys-' + ts + '-' + st.events.length, type: 'SYS', text, period: st.period, mt: matchTimeAt(st, ts), el: 0, total: 0, ts, voided: false });
}

/** Keep a position inside the court (metres). Anything else is dropped. */
function cleanPos(a: Action): { x?: number; y?: number } {
  if (typeof a.x !== 'number' || typeof a.y !== 'number' || !isFinite(a.x) || !isFinite(a.y)) return {};
  return { x: Math.min(40, Math.max(0, a.x)), y: Math.min(20, Math.max(0, a.y)) };
}
const goalKind = (how: GoalHow) => (how === 'penalty' ? 'penalty' : 'field');

export function apply(st: MatchState, a: Action): MatchState {
  const ts = a.ts;
  if (a.type === 'RESET') return initState();
  if (a.type === 'SETUP') { st.setup = a.setup as Setup; if (st.status === 'setup') st.status = 'ready'; return st; }
  if (!st.setup) return st;
  if (st.verified && MUTATING.has(a.type)) return st;
  flushPoss(st, ts);
  const r = st.setup.rules;
  const ev = st.events.find(e => e.id === (a.target || a.tid));
  const mk = (extra: Partial<MatchEvent>): MatchEvent => Object.assign({
    id: a.id, type: a.type, team: a.team, period: st.period,
    el: elapsedAt(st, ts), mt: matchTimeAt(st, ts), total: totalPlayAt(st, ts), ts, voided: false, by: a.by,
  }, extra) as MatchEvent;
  const tn = (t: TeamId) => teamName(st, t);

  switch (a.type) {
    case 'CLOCK_START': {
      const d = pdur(st, st.period);
      if (st.period === 'END' || st.clock.running || (d != null && st.clock.base >= d)) break;
      if (st.clock.base === 0 && PLAY.has(st.period)) sysEvent(st, ts, `${PERIODS[st.period]} started`);
      st.clock.running = true; st.clock.startedAt = ts;
      st.timeout = null;
      if (st.status === 'ready') st.status = 'live';
      break;
    }
    case 'CLOCK_PAUSE':
      if (st.clock.running) { st.clock.base = elapsedAt(st, ts); st.clock.running = false; }
      break;
    case 'CLOCK_EXPIRE': {
      const d = pdur(st, st.period);
      if (!st.clock.running || a.period !== st.period || d == null) break;
      st.clock.base = d; st.clock.running = false;
      if (st.period === 'HT') fx('banner', 'Half-time interval over. Teams back on court.', 'long', { level: 'info' });
      else {
        sysEvent(st, ts, `End of ${PERIODS[st.period]}`);
        fx('banner', `End of ${PERIODS[st.period]}. Time is up.`, st.period === 'H1' ? 'long' : 'end', { level: 'danger' });
      }
      break;
    }
    case 'CLOCK_RESET': st.clock = { running: false, base: 0, startedAt: ts }; break;
    case 'CLOCK_ADJUST': {
      const d = pdur(st, st.period), cur = elapsedAt(st, ts), delta = a.sec * 1000;
      let ne = d != null ? cur - delta : cur + delta;
      ne = Math.max(0, d != null ? Math.min(d, ne) : ne);
      st.clock.base = ne; if (st.clock.running) st.clock.startedAt = ts;
      break;
    }
    case 'SET_PERIOD': {
      if (a.period === st.period) break;
      const prev = st.period;
      if (prev !== 'END') st.bases[prev] = elapsedAt(st, ts);
      st.period = a.period as PeriodKey;
      st.clock = { running: a.period === 'HT', base: a.period === 'HT' ? 0 : (st.bases[a.period as PeriodKey] || 0), startedAt: ts };
      st.timeout = null;
      if (a.period === 'END') {
        st.status = 'final'; sysEvent(st, ts, 'Full time');
        fx('banner', 'Full time. Match ended.', 'end', { level: 'info' });
      } else {
        if (st.status === 'final') st.status = 'live';
        sysEvent(st, ts, `${PERIODS[a.period as PeriodKey]}`);
      }
      break;
    }
    case 'POSSESSION': st.poss.team = a.team ?? null; break;
    case 'BUZZER': fx('buzz', 'Buzzer sounded', 'long'); break;
    case 'GOAL': {
      const t = a.team as TeamId;
      // Old logs only have `kind`; new ones carry `how`. Both replay correctly.
      const how: GoalHow = (a.how as GoalHow) || (a.kind === 'penalty' ? 'penalty' : 'direct');
      st.events.push(mk({ jersey: a.jersey, how, kind: goalKind(how), assist: null, ...cleanPos(a) }));
      st.poss.team = other(t);
      if (st.period === 'GG') {
        st.bases.GG = elapsedAt(st, ts); st.clock = { running: false, base: st.bases.GG, startedAt: ts };
        st.period = 'END'; st.status = 'final';
        sysEvent(st, ts, `Grand Goal. ${tn(t)} win`);
        fx('banner', `Grand Goal. ${tn(t)} win the match.`, 'end', { level: 'success' });
      } else fx('toast', `Goal · ${tn(t)} #${a.jersey}`, null, { undo: a.id });
      break;
    }
    case 'SHOT': {
      // A shot that did not score. Never changes score, fouls or possession.
      const t = a.team as TeamId;
      const result: ShotResult = a.result === 'pole' || a.result === 'miss' ? a.result : 'saved';
      const miss: MissKind | undefined = result === 'miss' ? (a.miss === 'close' ? 'close' : 'wide') : undefined;
      st.events.push(mk({ jersey: a.jersey, result, miss, ...cleanPos(a) }));
      const label = result === 'saved' ? 'Saved' : result === 'pole' ? 'Hit the pole' : miss === 'close' ? 'Close miss' : 'Wide';
      fx('toast', `${label} · ${tn(t)} #${a.jersey}`, null, { undo: a.id });
      break;
    }
    case 'FOUL': case 'CARD': {
      const t = a.team as TeamId;
      const isCard = a.type === 'CARD';
      st.events.push(mk(isCard
        ? { jersey: a.jersey, color: a.color, foul: !!a.foul, susp: a.color === 'Y' && r.suspMin > 0 ? r.suspMin * 60000 : 0 }
        : { jersey: a.jersey, kind: a.kind || 'personal' }));
      fx('toast', `${isCard ? (a.color === 'Y' ? 'Yellow card' : 'Red card') : 'Foul'} · ${tn(t)} ${a.jersey === 'C' || a.jersey === 'M' ? a.jersey : '#' + a.jersey}`, null, { undo: a.id });
      if (!isCard || a.foul) {
        const n = countTeamFouls(st, t);
        if (n >= r.teamFoulPenalty) fx('banner', `Team foul ${n} for ${tn(t)}. Penalty throw to ${tn(other(t))}.`, 'short', { level: 'danger' });
        else if (n === r.teamFoulPenalty - 1) fx('banner', `${tn(t)} on ${n} team fouls. Inform the coach.`, null, { level: 'warning' });
      }
      // send-off alerts: 3rd personal foul (rule 7), red card, second yellow (rule 7.8)
      if (a.jersey !== 'C' && a.jersey !== 'M') {
        const mine = st.events.filter(e => !e.voided && e.team === t && String(e.jersey) === String(a.jersey));
        const pf = mine.filter(e => e.type === 'FOUL' && e.kind === 'personal').length;
        const ys = mine.filter(e => e.type === 'CARD' && e.color === 'Y').length;
        const prior = mine.slice(0, -1);
        const wasOff = prior.some(e => e.type === 'CARD' && e.color === 'R')
          || prior.filter(e => e.type === 'FOUL' && e.kind === 'personal').length >= r.pfLimit
          || (r.secondYellowRed && prior.filter(e => e.type === 'CARD' && e.color === 'Y').length >= 2);
        const why = wasOff ? ''
          : !isCard && a.kind !== 'technical' && a.kind !== 'bench' && pf === r.pfLimit ? `${r.pfLimit} personal fouls`
            : isCard && a.color === 'R' ? 'red card'
              : isCard && a.color === 'Y' && r.secondYellowRed && ys === 2 ? 'second yellow card' : '';
        if (why) fx('banner', `${tn(t)} #${a.jersey} sent off (${why}). No replacement.`, 'short', { level: 'danger' });
      }
      break;
    }
    case 'SUB': st.events.push(mk({ out: a.out, in: a.in })); fx('toast', `Substitution · ${tn(a.team as TeamId)} #${a.in} on, #${a.out} off`, null, { undo: a.id }); break;
    case 'SUSPENSION': st.events.push(mk({ jersey: a.jersey, susp: (a.sec || 120) * 1000 })); fx('toast', `Suspension · ${tn(a.team as TeamId)} #${a.jersey}`, null, { undo: a.id }); break;
    case 'TIMEOUT': {
      if (st.timeout) break;
      if (st.clock.running) { st.clock.base = elapsedAt(st, ts); st.clock.running = false; }
      st.events.push(mk({}));
      st.timeout = { id: a.id, team: a.team as TeamId, startedAt: ts, dur: r.toSec * 1000 };
      fx('banner', `Time-out, ${tn(a.team as TeamId)} (${r.toSec} s)`, 'short', { level: 'info' });
      break;
    }
    case 'TIMEOUT_END':
      if (st.timeout && (!a.tid || st.timeout.id === a.tid)) {
        fx('banner', `Time-out over, ${tn(st.timeout.team)}`, 'long', { level: 'info' });
        st.timeout = null;
      }
      break;
    case 'OFFICIAL_TO':
      if (st.clock.running) { st.clock.base = elapsedAt(st, ts); st.clock.running = false; }
      st.events.push(mk({ team: null }));
      fx('banner', 'Official time-out. Clock stopped.', 'short', { level: 'info' });
      break;
    case 'RELEASE': if (ev) ev.released = ts; break;
    case 'UNDO':
      if (ev && ev.type !== 'SYS') { ev.voided = true; if (st.timeout && st.timeout.id === ev.id) st.timeout = null; }
      break;
    case 'RESTORE': if (ev) ev.voided = false; break;
    case 'EDIT':
      if (ev) {
        const patch = (a.patch || {}) as Record<string, unknown>;
        for (const k of ['team', 'jersey', 'assist', 'kind', 'color', 'foul', 'how', 'result', 'miss', 'x', 'y']) {
          if (k in patch) (ev as unknown as Record<string, unknown>)[k] = patch[k];
        }
        // keep `kind` and `how` in step so old readers and new readers agree
        if (ev.type === 'GOAL') {
          if ('how' in patch && ev.how) ev.kind = goalKind(ev.how);
          else if ('kind' in patch && !('how' in patch)) ev.how = ev.kind === 'penalty' ? 'penalty' : (ev.how === 'penalty' ? 'direct' : ev.how || 'direct');
        }
      }
      break;
    case 'SIGN': st.sign[a.role] = { name: a.name, img: a.img, sig: a.sig, ts }; break;
    case 'UNSIGN': delete st.sign[a.role]; break;
    case 'REMARKS': {
      const text = String(a.text ?? '').trim().slice(0, REMARKS_MAX);
      if (text !== st.remarks) delete st.sign.remarks; // a signature only covers the wording it was given
      st.remarks = text;
      break;
    }
    case 'VERIFY': st.verified = { ts, by: a.by_name, code: a.code }; fx('toast', 'Scoresheet verified and locked'); break;
    case 'UNLOCK': st.verified = null; fx('toast', 'Scoresheet unlocked for correction'); break;
  }
  st.poss.since = ts;
  return st;
}

// ---------- shots ----------

/** Flat outcome for one goal or shot event. */
export function outcomeOf(e: MatchEvent): ShotOutcome {
  if (e.type === 'GOAL') return 'goal';
  if (e.result === 'pole') return 'pole';
  if (e.result === 'miss') return e.miss === 'close' ? 'close' : 'wide';
  return 'saved';
}
/** Human label for a goal or shot event, e.g. "Goal · Rebound" or "Missed · Close miss". */
export function describeShot(e: MatchEvent | ShotRecord): string {
  const outcome = 'outcome' in e ? e.outcome : outcomeOf(e);
  const how = 'outcome' in e ? e.how : e.how;
  if (outcome === 'goal') return `Goal · ${GOAL_HOW.find(h => h.key === how)?.label ?? 'Direct shot'}`;
  if (outcome === 'saved') return 'Saved';
  if (outcome === 'pole') return 'Hit the pole (no goal)';
  if (outcome === 'close') return 'Missed · Close miss';
  return 'Missed · Wide';
}

// ---------- derived data ----------
export const newStats = (): PlayerStats => ({ g: 0, a: 0, pf: 0, of: 0, y: 0, r: 0, off: null, sh: 0, sot: 0 });
export function derive(st: MatchState): Derived {
  const D: Derived = {
    score: { A: 0, B: 0 }, per: { A: {}, B: {} }, tf: { A: 0, B: 0 }, goals: { A: [], B: [] },
    frows: { A: [], B: [] }, tos: { A: [], B: [] }, ps: { A: {}, B: {} }, court: { A: [], B: [] },
    bench: { A: [], B: [] }, note: {}, hot: {}, shots: { A: [], B: [] }, gg: null, winner: null, count: 0,
  };
  const s = st.setup;
  if (!s) return D;
  const r = s.rules;
  for (const t of TEAMS) {
    for (const p of s.teams[t].players) D.ps[t][p.jersey] = newStats();
    D.ps[t].C = newStats(); D.ps[t].M = newStats();
    D.court[t] = s.teams[t].players.filter(p => p.starter).map(p => p.jersey);
  }
  const P = (t: TeamId, j?: string) => (j != null && D.ps[t] && D.ps[t][j]) || newStats();
  const foulNote = (e: MatchEvent, t: TeamId) => {
    const n = D.tf[t];
    if (n >= r.teamFoulPenalty) { D.note[e.id] = `Team foul ${n}, penalty throw to ${teamName(st, other(t))}`; D.hot[e.id] = 1; }
    else D.note[e.id] = `Team foul ${n}${n === r.teamFoulPenalty - 1 ? ', inform coach' : ''}`;
  };
  const addShot = (e: MatchEvent, t: TeamId) => {
    const outcome = outcomeOf(e);
    D.shots[t].push({ id: e.id, team: t, jersey: String(e.jersey), period: e.period, mt: e.mt, outcome, how: e.how, x: e.x, y: e.y });
    const p = P(t, e.jersey);
    p.sh++;
    if (outcome === 'goal' || outcome === 'saved') p.sot++;
  };
  for (const e of st.events) {
    if (e.type !== 'SYS') D.count++;
    if (e.voided || e.type === 'SYS') continue;
    const t = e.team as TeamId;
    switch (e.type) {
      case 'GOAL': {
        D.score[t]++; D.per[t][e.period] = (D.per[t][e.period] || 0) + 1; D.goals[t].push(e);
        P(t, e.jersey).g++; if (e.assist) P(t, e.assist).a++;
        addShot(e, t);
        if (e.period === 'GG') D.gg = { team: t, e };
        D.note[e.id] = `${D.score.A}–${D.score.B}` + (e.how === 'penalty' ? ' · penalty throw' : e.how === 'pole_in' ? ' · off the pole' : e.how === 'rebound' ? ' · rebound' : '');
        break;
      }
      case 'SHOT': {
        addShot(e, t);
        D.note[e.id] = describeShot(e);
        break;
      }
      case 'FOUL': {
        D.tf[t]++;
        const p = P(t, e.jersey);
        if (e.kind === 'personal') p.pf++; else p.of++;
        D.frows[t].push({ e, fno: D.tf[t], card: '' }); foulNote(e, t);
        if (p.pf >= r.pfLimit && !p.off) { p.off = `${r.pfLimit} personal fouls`; D.note[e.id] += ` · sent off (${r.pfLimit} PF)`; D.hot[e.id] = 1; }
        break;
      }
      case 'CARD': {
        const p = P(t, e.jersey);
        let card: string = e.color as string;
        if (e.color === 'Y') {
          p.y++;
          if (p.y >= 2 && r.secondYellowRed && !p.off) { p.r++; p.off = '2nd yellow'; card = 'Y/R'; }
        } else { p.r++; p.off = p.off || 'red card'; }
        if (e.foul) { D.tf[t]++; foulNote(e, t); } else D.note[e.id] = '';
        D.frows[t].push({ e, fno: e.foul ? D.tf[t] : null, card });
        const extra = card === 'Y/R' ? 'Second yellow, sent off' : card === 'R' ? 'Sent off, no replacement' : (e.susp ? `${e.susp / 60000}-min suspension` : 'Warning');
        D.note[e.id] = [extra, D.note[e.id]].filter(Boolean).join(' · ');
        if (card !== 'Y') D.hot[e.id] = 1;
        break;
      }
      case 'SUB': {
        const i = D.court[t].indexOf(e.out as string);
        if (i >= 0) D.court[t][i] = e.in as string; else D.court[t].push(e.in as string);
        break;
      }
      case 'TIMEOUT': D.tos[t].push(e); break;
      case 'SUSPENSION': D.note[e.id] = `${(e.susp as number) / 60000}-min suspension`; break;
    }
  }
  for (const t of TEAMS) {
    const all = s.teams[t].players.map(p => p.jersey);
    D.court[t] = D.court[t].filter(j => !D.ps[t][j]?.off);
    D.bench[t] = all.filter(j => !D.court[t].includes(j));
  }
  if (st.status === 'final') D.winner = D.gg ? D.gg.team : D.score.A > D.score.B ? 'A' : D.score.B > D.score.A ? 'B' : 'draw';
  return D;
}

export interface Suspension { e: MatchEvent; dur: number; rem: number }
export function suspList(st: MatchState, D: Derived, now: number): Suspension[] {
  if (!st.setup || st.status === 'final') return [];
  const total = totalPlayAt(st, now), out: Suspension[] = [];
  for (const e of st.events) {
    if (e.voided || e.released) continue;
    if (!((e.type === 'CARD' && e.color === 'Y' && e.susp) || e.type === 'SUSPENSION')) continue;
    if (D.ps[e.team as TeamId]?.[e.jersey as string]?.off) continue;
    out.push({ e, dur: e.susp as number, rem: (e.susp as number) - (total - e.total) });
  }
  return out;
}
export function possNow(st: MatchState, now: number) {
  const p = st.poss, acc = { ...p.acc };
  if (st.clock.running && p.team) {
    const d = pdur(st, st.period);
    let end = now;
    if (d != null) end = Math.min(now, st.clock.startedAt + d - st.clock.base);
    acc[p.team] += Math.max(0, end - p.since);
  }
  return acc;
}
export function nextPeriod(st: MatchState, D: Derived): PeriodKey | null {
  const r = st.setup!.rules, tied = D.score.A === D.score.B;
  const m: Partial<Record<PeriodKey, PeriodKey>> = {
    H1: 'HT', HT: 'H2', H2: tied && r.extraTime ? 'ET1' : 'END', ET1: 'ET2', ET2: tied && r.grandGoal ? 'GG' : 'END', GG: 'END',
  };
  return m[st.period] || null;
}
export function toInfo(st: MatchState, D: Derived, t: TeamId) {
  const r = st.setup!.rules, p = st.period;
  const half = p === 'H1' ? 'H1' : p === 'H2' ? 'H2' : (p === 'ET1' || p === 'ET2') ? 'ET' : null;
  const inHalf = (e: MatchEvent) => (half === 'ET' ? e.period.startsWith('ET') : e.period === half);
  const used = half ? D.tos[t].filter(inHalf).length : 0;
  const limit = half === 'ET' ? (r.toInET ? 1 : 0) : r.toPerHalf;
  let why = '';
  if (st.status === 'final') why = 'Match finished';
  else if (!half) why = 'Only during a playing half';
  else if (limit === 0) why = 'Not allowed in extra time';
  else if (used >= limit) why = 'All used this half';
  else if (st.timeout) why = 'Time-out in progress';
  return { used, limit, ok: !why, why };
}

// ---------- setup validation ----------
export function validateSetup(s: Setup): ValidationError[] {
  const e: ValidationError[] = [];
  const add = (step: number, field: string, msg: string) => e.push({ step, field, msg });
  if (!s.tournament.trim()) add(1, 'tournament', 'Enter the championship name');
  if (!String(s.matchNo).trim()) add(1, 'matchNo', 'Enter the match number');
  if (!s.venue.trim()) add(1, 'venue', 'Enter the venue');
  const r = s.rules;
  if (!(r.halfMin > 0)) add(2, 'rules.halfMin', 'Half duration must be at least 1 minute');
  if (r.extraTime && !(r.etMin > 0)) add(2, 'rules.etMin', 'Extra time must be at least 1 minute');
  for (const t of TEAMS) {
    const tm = s.teams[t], L = `Team ${t}`;
    if (!tm.name.trim()) { add(3, `teams.${t}.name`, `${L}: select a team`); continue; }
    const ps = tm.players.filter(p => String(p.jersey).trim() && p.name.trim());
    const half = tm.players.filter(p => !!String(p.jersey).trim() !== !!p.name.trim());
    if (half.length) add(3, `teams.${t}.players`, `${L}: ${half.length} row(s) need both jersey and name`);
    if (ps.length < 4) add(3, `teams.${t}.players`, `${L}: at least 4 players needed (rule 5.8)`);
    const js = ps.map(p => String(p.jersey).trim());
    const dup = [...new Set(js.filter((j, i) => js.indexOf(j) !== i))];
    if (dup.length) add(3, `teams.${t}.players`, `${L}: duplicate jersey ${dup.join(', ')} (rule 5.8.9)`);
    const st = ps.filter(p => p.starter);
    if (st.length > 6) add(3, `teams.${t}.players`, `${L}: ${st.length} starters, maximum is 6`);
    if (st.length < 4) add(3, `teams.${t}.players`, `${L}: select at least 4 starters`);
    if (st.filter(p => p.gk).length !== 1) add(3, `teams.${t}.players`, `${L}: one starting goalkeeper required`);
    if (ps.filter(p => p.captain).length !== 1) add(3, `teams.${t}.players`, `${L}: choose a captain`);
  }
  if (s.teams.A.name && s.teams.A.name === s.teams.B.name) add(3, 'teams.B.name', 'Team A and Team B must be different');
  if (s.teams.A.color.toLowerCase() === s.teams.B.color.toLowerCase()) add(3, 'teams.B.color', 'Kit colours must contrast (rule 5.8.11)');
  const off = s.officials as Record<string, string>;
  for (const [k, l] of [['ref1', 'Referee 1'], ['ref2', 'Referee 2'], ['scorer', 'Scorer'], ['timekeeper', 'Timekeeper'], ['commissioner', 'Match commissioner']])
    if (!off[k].trim()) add(4, `officials.${k}`, `Enter ${l}`);
  return e;
}

/** Replay a whole action log into a fresh state. */
export function replay(log: Action[]): MatchState {
  let st = initState();
  for (const a of log) st = apply(st, a);
  takeFX();
  return st;
}
