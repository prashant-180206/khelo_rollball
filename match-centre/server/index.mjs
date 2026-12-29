// Local mock API for development and demos. Zero dependencies (Node >= 22.18,
// which can import the .ts team register directly).
//
//   node server/index.mjs               -> http://localhost:4000
//   ACCESS_TTL_S=20 node server/index.mjs   short token life, to watch refresh work
//
// This implements the contract in PLAN.md section 7. It is NOT the client's
// backend: once their API is available, point EXPO_PUBLIC_API_URL at it and
// adjust src/services/* if the contract differs. Dev logins are listed below.
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REGISTERED_TEAMS } from '../src/data/teams.ts';

const PORT = Number(process.env.PORT || 4000);
const SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me';
const ACCESS_TTL_S = Number(process.env.ACCESS_TTL_S || 15 * 60);
const REFRESH_TTL_S = Number(process.env.REFRESH_TTL_S || 7 * 24 * 3600);
const DB_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'db.json');

const USERS = [
  { id: 'u1', email: 'admin@rollball.test', password: 'rollball', name: 'Association Admin', role: 'admin' },
  { id: 'u2', email: 'scorer@rollball.test', password: 'rollball', name: 'N. Kulkarni', role: 'scorer' },
  { id: 'u3', email: 'timekeeper@rollball.test', password: 'rollball', name: 'M. Fernandes', role: 'timekeeper' },
];

// ---------- JWT (HS256) ----------
const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
function sign(payload, ttl) {
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, iat: now, exp: now + ttl };
  const data = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64(body);
  return data + '.' + crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
}
function verify(token) {
  const [h, p, s] = String(token || '').split('.');
  if (!h || !p || !s) return null;
  const good = crypto.createHmac('sha256', SECRET).update(h + '.' + p).digest('base64url');
  if (s.length !== good.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(good))) return null;
  const body = JSON.parse(Buffer.from(p, 'base64url').toString());
  return body.exp > Math.floor(Date.now() / 1000) ? body : null;
}
const refreshTokens = new Map(); // token -> { userId, exp }. Persisted in db.json so a restart keeps sessions, like a real backend.
function persistRefresh() { for (const [k, v] of refreshTokens) if (v.exp < Date.now()) refreshTokens.delete(k); db.refresh = Object.fromEntries(refreshTokens); save(); }
const publicUser = u => ({ id: u.id, email: u.email, name: u.name, role: u.role });
function issue(user) {
  const refreshToken = crypto.randomBytes(32).toString('base64url');
  refreshTokens.set(refreshToken, { userId: user.id, exp: Date.now() + REFRESH_TTL_S * 1000 });
  persistRefresh();
  return { accessToken: sign({ sub: user.id, role: user.role }, ACCESS_TTL_S), refreshToken, expiresIn: ACCESS_TTL_S };
}

// ---------- seed data ----------
function rng(seed) { let a = seed >>> 0; return () => { a += 0x6d2b79f5; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const TOURNAMENTS = [
  { id: 't1', name: 'National Roll Ball Championship 2026', city: 'Pune', start: '2026-12-10', end: '2026-12-20', category: 'Men', ageGroup: 'Senior' },
  { id: 't2', name: 'Western Zone Cup', city: 'Ahmedabad', start: '2027-01-05', end: '2027-01-09', category: 'Men', ageGroup: 'Senior' },
  { id: 't3', name: 'Junior Nationals 2026', city: 'Bengaluru', start: '2026-11-02', end: '2026-11-08', category: 'Men', ageGroup: 'Junior' },
  { id: 't4', name: "Inter-State Women's League", city: 'Chennai', start: '2027-01-12', end: '2027-01-18', category: 'Women', ageGroup: 'Senior' },
];

function setupFor(fx) {
  const team = id => { const r = REGISTERED_TEAMS.find(t => t.id === id); const p = structuredClone(r.players); while (p.length < 12) p.push({ jersey: '', name: '', starter: false, gk: false, captain: false }); return { regId: r.id, name: r.name, code: r.code, color: r.color, coach: r.coach, manager: r.manager, players: p }; };
  const t = TOURNAMENTS.find(x => x.id === fx.tournamentId);
  return {
    tournament: t.name, category: t.category, ageGroup: t.ageGroup, stage: fx.stage, matchNo: fx.matchNo, venue: fx.venue, court: fx.court, date: fx.date, time: fx.time,
    toss: { team: 'B', choice: 'Ball possession' }, teams: { A: team(fx.teamAId), B: team(fx.teamBId) },
    officials: { ref1: 'S. Menon', ref2: 'A. Khan', line1: 'P. Sharma', line2: 'R. Das', scorer: 'N. Kulkarni', timekeeper: 'M. Fernandes', commissioner: 'D. Verma' },
    rules: { preset: t.ageGroup, halfMin: t.ageGroup === 'Senior' ? 25 : 15, breakMin: t.ageGroup === 'Senior' ? 10 : 5, toPerHalf: t.ageGroup === 'Senior' ? 2 : 1, toSec: 60, toInET: false, extraTime: fx.stage !== 'League / Pool', etMin: 5, grandGoal: true, suspMin: 2, pfLimit: 3, teamFoulPenalty: 5, secondYellowRed: true },
    mode: 'independent',
  };
}

/** A finished match with goals, saved shots, pole hits and misses, with court positions. */
function playedLog(fx, seed) {
  const r = rng(seed), setup = setupFor(fx), half = setup.rules.halfMin * 60000;
  const T0 = Date.parse(`${fx.date}T${fx.time}:00Z`);
  let n = 0; const log = [];
  const push = (type, ts, extra = {}) => log.push({ type, id: `${fx.id}-a${++n}`, ts, ...extra });
  push('SETUP', T0 - 60000, { setup });
  const players = t => setup.teams[t].players.filter(p => p.jersey);
  const pick = t => { const ps = players(t).filter(p => !p.gk); return ps[Math.floor(r() * ps.length)].jersey; };
  const shotPos = () => ({ x: Math.round(clamp(40 - Math.abs(gauss(r)) * 5.5 - 1, 20, 40) * 10) / 10, y: Math.round(clamp(10 + gauss(r) * 3.6, 0, 20) * 10) / 10 });
  const period = (name, startTs, count) => {
    for (let i = 0; i < count; i++) {
      const ts = startTs + Math.floor((0.04 + 0.9 * r()) * half);
      const team = r() < 0.5 ? 'A' : 'B';
      const roll = r();
      const pos = shotPos();
      if (roll < 0.22) push('GOAL', ts, { team, jersey: pick(team), how: roll < 0.12 ? 'direct' : roll < 0.16 ? 'pole_in' : roll < 0.2 ? 'rebound' : 'penalty', ...pos });
      else if (roll < 0.5) push('SHOT', ts, { team, jersey: pick(team), result: 'saved', ...pos });
      else if (roll < 0.62) push('SHOT', ts, { team, jersey: pick(team), result: 'pole', ...pos });
      else push('SHOT', ts, { team, jersey: pick(team), result: 'miss', miss: roll < 0.8 ? 'close' : 'wide', ...pos });
    }
  };
  push('CLOCK_START', T0);
  period('H1', T0, 18);
  push('SET_PERIOD', T0 + half, { period: 'HT' });
  const h2 = T0 + half + setup.rules.breakMin * 60000;
  push('SET_PERIOD', h2, { period: 'H2' });
  push('CLOCK_START', h2 + 1000);
  period('H2', h2 + 1000, 18);
  push('SET_PERIOD', h2 + half + 1000, { period: 'END' });
  log.sort((a, b) => a.ts - b.ts);
  // sort can reorder equal timestamps of SET_PERIOD/CLOCK_START; keep structural order stable
  return log.map((a, i) => ({ ...a, seq: i + 1 }));
}

function seed() {
  const stages = ['League / Pool', 'League / Pool', 'Quarter Final', 'Semi Final', 'Final'];
  const ids = REGISTERED_TEAMS.map(t => t.id);
  const matches = [];
  const fx = (i, tournamentId, date) => ({
    id: 'm' + String(i).padStart(3, '0'), tournamentId, matchNo: String(i), stage: stages[i % stages.length],
    venue: tournamentId === 't1' ? 'Shree Shiv Chhatrapati Sports Complex, Pune' : 'District Sports Arena', court: String(1 + (i % 2)),
    date, time: ['09:00', '11:30', '14:00', '16:30'][i % 4], teamAId: ids[i % ids.length], teamBId: ids[(i + 1 + (i % 3)) % ids.length],
  });
  for (let i = 1; i <= 36; i++) {
    const tId = i <= 14 ? 't1' : i <= 22 ? 't3' : i <= 30 ? 't2' : 't4';
    const day = 10 + (i % 10);
    const f = fx(i, tId, tId === 't1' ? `2026-12-${String(day).padStart(2, '0')}` : tId === 't3' ? '2026-11-05' : tId === 't2' ? '2027-01-06' : '2027-01-13');
    if (f.teamAId === f.teamBId) f.teamBId = ids[(ids.indexOf(f.teamAId) + 1) % ids.length];
    matches.push({ ...f, actions: [] });
  }
  // played matches with shot data (including match 14, the demo semi final)
  for (const [i, s] of [[14, 14], [13, 21], [12, 33], [11, 47], [10, 58], [9, 69], [15, 81], [16, 92]]) {
    const m = matches.find(x => x.matchNo === String(i)) ?? matches[i - 1];
    m.actions = playedLog(m, s);
  }
  // a few set up and waiting to start
  for (const i of [17, 18, 19]) { const m = matches[i - 1]; m.actions = [{ type: 'SETUP', id: `${m.id}-s`, ts: Date.now(), seq: 1, setup: setupFor(m) }]; }
  return { matches };
}

let db;
function load() {
  try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { db = seed(); save(); }
}
let saveTimer;
function save() { clearTimeout(saveTimer); saveTimer = setTimeout(() => fs.writeFile(DB_FILE, JSON.stringify(db), () => {}), 200); }

// ---------- derived summary (score and status) ----------
function summarise(m) {
  const voided = new Set(); const goals = new Map(); let started = false, ended = false, setup = null;
  for (const a of m.actions) {
    if (a.type === 'SETUP') setup = a.setup;
    else if (a.type === 'CLOCK_START') started = true;
    else if (a.type === 'SET_PERIOD' && a.period === 'END') ended = true;
    else if (a.type === 'GOAL') goals.set(a.id, a.team);
    else if (a.type === 'UNDO') voided.add(a.target);
    else if (a.type === 'RESTORE') voided.delete(a.target);
    else if (a.type === 'EDIT' && goals.has(a.target) && a.patch && a.patch.team) goals.set(a.target, a.patch.team);
    else if (a.type === 'RESET') { goals.clear(); voided.clear(); started = ended = false; setup = null; }
  }
  const score = { A: 0, B: 0 };
  for (const [id, t] of goals) if (!voided.has(id)) score[t]++;
  const A = REGISTERED_TEAMS.find(t => t.id === m.teamAId), B = REGISTERED_TEAMS.find(t => t.id === m.teamBId);
  const t = TOURNAMENTS.find(x => x.id === m.tournamentId);
  const status = ended ? 'final' : started ? 'live' : setup ? 'ready' : 'scheduled';
  return {
    id: m.id, tournamentId: m.tournamentId, tournament: t.name, matchNo: m.matchNo, stage: m.stage, venue: m.venue, court: m.court,
    date: m.date, time: m.time, category: t.category, ageGroup: t.ageGroup, status, score,
    teamA: { id: A.id, name: A.name, code: A.code, color: A.color }, teamB: { id: B.id, name: B.name, code: B.code, color: B.color },
    seq: m.actions.length ? m.actions[m.actions.length - 1].seq : 0,
  };
}

// ---------- http helpers ----------
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS' };
function send(res, status, body) { res.writeHead(status, { 'Content-Type': 'application/json', ...CORS }); res.end(body === undefined ? '' : JSON.stringify(body)); }
function readBody(req) { return new Promise(resolve => { let s = ''; req.on('data', c => (s += c)); req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch { resolve(null); } }); }); }
function paginate(items, q) {
  const limit = clamp(parseInt(q.get('limit') || '10', 10) || 10, 1, 100), total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit)), page = clamp(parseInt(q.get('page') || '1', 10) || 1, 1, totalPages);
  return { data: items.slice((page - 1) * limit, page * limit), page, limit, total, totalPages };
}
const has = (s, q) => String(s).toLowerCase().includes(q);

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204);
  const url = new URL(req.url, 'http://x'), p = url.pathname, q = url.searchParams;
  const delay = Number(process.env.LATENCY_MS || 0); if (delay) await new Promise(r => setTimeout(r, delay));
  try {
    if (p === '/health') return send(res, 200, { ok: true, serverNow: Date.now() });

    // --- auth ---
    if (p === '/auth/login' && req.method === 'POST') {
      const b = await readBody(req); const u = USERS.find(x => x.email === String(b?.email || '').toLowerCase() && x.password === b?.password);
      return u ? send(res, 200, { ...issue(u), user: publicUser(u) }) : send(res, 401, { message: 'Wrong email or password.', code: 'bad_credentials' });
    }
    if (p === '/auth/refresh' && req.method === 'POST') {
      const b = await readBody(req); const rec = refreshTokens.get(b?.refreshToken);
      if (!rec || rec.exp < Date.now()) { refreshTokens.delete(b?.refreshToken); persistRefresh(); return send(res, 401, { message: 'Refresh token expired.', code: 'refresh_expired' }); }
      refreshTokens.delete(b.refreshToken); // rotate (issue() below persists the change)
      return send(res, 200, issue(USERS.find(u => u.id === rec.userId)));
    }
    if (p === '/auth/logout' && req.method === 'POST') { const b = await readBody(req); refreshTokens.delete(b?.refreshToken); persistRefresh(); return send(res, 204); }

    // --- everything below needs a valid access token ---
    const claims = verify((req.headers.authorization || '').replace(/^Bearer /, ''));
    if (!claims) return send(res, 401, { message: 'Token missing or expired.', code: 'token_expired' });
    const user = USERS.find(u => u.id === claims.sub);

    if (p === '/me') return send(res, 200, publicUser(user));
    if (p === '/teams' && req.method === 'GET') return send(res, 200, { data: REGISTERED_TEAMS });
    if (p === '/tournaments' && req.method === 'GET') {
      const s = (q.get('q') || '').toLowerCase();
      return send(res, 200, paginate(TOURNAMENTS.filter(t => !s || has(t.name, s) || has(t.city, s)).map(t => ({ ...t, matches: db.matches.filter(m => m.tournamentId === t.id).length })), q));
    }
    if (p === '/matches' && req.method === 'GET') {
      const s = (q.get('q') || '').toLowerCase(), st = q.get('status'), tid = q.get('tournamentId');
      let list = db.matches.map(summarise).filter(m => (!st || m.status === st) && (!tid || m.tournamentId === tid)
        && (!s || [m.teamA.name, m.teamB.name, m.teamA.code, m.teamB.code, m.tournament, m.venue, m.stage, 'match ' + m.matchNo].some(x => has(x, s))));
      list.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
      return send(res, 200, paginate(list, q));
    }
    if (p === '/matches' && req.method === 'POST') {
      const b = await readBody(req); if (!b?.tournamentId || !b.teamAId || !b.teamBId) return send(res, 422, { message: 'tournamentId, teamAId and teamBId are required.' });
      const id = 'm' + String(db.matches.length + 1).padStart(3, '0');
      const m = { id, tournamentId: b.tournamentId, matchNo: String(b.matchNo || db.matches.length + 1), stage: b.stage || 'League / Pool', venue: b.venue || '', court: b.court || '1', date: b.date || new Date().toISOString().slice(0, 10), time: b.time || '10:00', teamAId: b.teamAId, teamBId: b.teamBId, actions: [] };
      db.matches.push(m); save(); return send(res, 201, summarise(m));
    }
    let mm = p.match(/^\/matches\/([^/]+)(?:\/(actions))?$/);
    if (mm) {
      const m = db.matches.find(x => x.id === mm[1]); if (!m) return send(res, 404, { message: 'Match not found.' });
      if (!mm[2] && req.method === 'GET') return send(res, 200, { ...summarise(m), fixture: { stage: m.stage, venue: m.venue, court: m.court, date: m.date, time: m.time, matchNo: m.matchNo, teamAId: m.teamAId, teamBId: m.teamBId, tournamentId: m.tournamentId }, serverNow: Date.now() });
      if (mm[2] === 'actions' && req.method === 'GET') {
        const since = parseInt(q.get('since') || '0', 10) || 0;
        return send(res, 200, { actions: m.actions.filter(a => a.seq > since), seq: m.actions.length, serverNow: Date.now() });
      }
      if (mm[2] === 'actions' && req.method === 'POST') {
        const b = await readBody(req); if (!b || !Array.isArray(b.actions)) return send(res, 422, { message: 'actions[] required.' });
        const known = new Set(m.actions.map(a => a.id)), accepted = [];
        for (const a of b.actions) {
          if (!a || typeof a.id !== 'string' || typeof a.type !== 'string') continue;
          if (known.has(a.id)) { accepted.push(m.actions.find(x => x.id === a.id)); continue; } // idempotent retry
          if (a.type === 'RESET') m.actions = [];
          const rec = { ...a, ts: Number.isFinite(a.ts) ? a.ts : Date.now(), seq: m.actions.length + 1, by_user: user.id };
          m.actions.push(rec); known.add(rec.id); accepted.push(rec);
        }
        save(); return send(res, 200, { actions: accepted, seq: m.actions.length, serverNow: Date.now() });
      }
    }
    if (p === '/search' && req.method === 'GET') {
      const s = (q.get('q') || '').trim().toLowerCase(); if (s.length < 2) return send(res, 200, { matches: [], tournaments: [], teams: [], players: [] });
      return send(res, 200, {
        matches: db.matches.map(summarise).filter(m => [m.teamA.name, m.teamB.name, m.tournament, m.venue, 'match ' + m.matchNo].some(x => has(x, s))).slice(0, 8),
        tournaments: TOURNAMENTS.filter(t => has(t.name, s) || has(t.city, s)).slice(0, 5),
        teams: REGISTERED_TEAMS.filter(t => has(t.name, s) || has(t.code, s)).map(({ players, ...t }) => t).slice(0, 5),
        players: REGISTERED_TEAMS.flatMap(t => t.players.filter(pl => has(pl.name, s)).map(pl => ({ teamId: t.id, teamName: t.name, jersey: pl.jersey, name: pl.name }))).slice(0, 8),
      });
    }
    return send(res, 404, { message: 'Not found.' });
  } catch (e) { console.error(e); return send(res, 500, { message: 'Server error.' }); }
});

load();
for (const [k, v] of Object.entries(db.refresh || {})) refreshTokens.set(k, v);
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Roll Ball mock API on http://localhost:${PORT}  (access token ${ACCESS_TTL_S}s)`);
  console.log('Dev logins (password "rollball"): ' + USERS.map(u => u.email).join(', '));
});
