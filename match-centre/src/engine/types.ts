// Shared types for the match engine. The engine is pure TypeScript with no
// React Native imports so it can be unit tested in plain Node.

export type TeamId = 'A' | 'B';
export type PeriodKey = 'H1' | 'HT' | 'H2' | 'ET1' | 'ET2' | 'GG' | 'END';
export type MatchStatus = 'setup' | 'ready' | 'live' | 'final';

export interface Player {
  jersey: string;
  name: string;
  starter: boolean;
  gk: boolean;
  captain: boolean;
}

export interface TeamSetup {
  regId: string;
  name: string;
  code: string;
  color: string;
  coach: string;
  manager: string;
  players: Player[];
}

export interface Rules {
  preset: string;
  halfMin: number;
  breakMin: number;
  toPerHalf: number;
  toSec: number;
  toInET: boolean;
  extraTime: boolean;
  etMin: number;
  grandGoal: boolean;
  suspMin: number;
  pfLimit: number;
  teamFoulPenalty: number;
  secondYellowRed: boolean;
}

export interface Setup {
  tournament: string;
  category: 'Men' | 'Women';
  ageGroup: string;
  stage: string;
  matchNo: string;
  venue: string;
  court: string;
  date: string;
  time: string;
  toss: { team: TeamId; choice: string };
  teams: Record<TeamId, TeamSetup>;
  officials: {
    ref1: string;
    ref2: string;
    line1: string;
    line2: string;
    scorer: string;
    timekeeper: string;
    commissioner: string;
  };
  rules: Rules;
  mode: 'independent' | 'combined';
}

// ---------- shots and goal outcomes (client feature 2) ----------

/** How a goal was scored. */
export type GoalHow = 'direct' | 'pole_in' | 'rebound' | 'penalty';
/** What happened to a shot that was not scored. */
export type ShotResult = 'saved' | 'pole' | 'miss';
/** For a miss: how close it was. */
export type MissKind = 'close' | 'wide';
/** One flat outcome used for markers, filters and stats. */
export type ShotOutcome = 'goal' | 'saved' | 'pole' | 'close' | 'wide';

// ---------- action log and events ----------

export interface Action {
  type: string;
  id: string;
  /** Device or server timestamp in ms. Orders the clock maths. */
  ts: number;
  /** Server sequence number, set once the server has accepted the action. */
  seq?: number;
  by?: string;
  team?: TeamId | null;
  jersey?: string;
  [k: string]: any;
}

export interface MatchEvent {
  id: string;
  type: string;
  team?: TeamId | null;
  period: PeriodKey;
  el: number;
  mt: number;
  total: number;
  ts: number;
  voided: boolean;
  by?: string;
  jersey?: string;
  kind?: string;
  assist?: string | null;
  color?: 'Y' | 'R';
  foul?: boolean;
  susp?: number;
  out?: string;
  in?: string;
  released?: number;
  text?: string;
  // goals and shots
  how?: GoalHow;
  result?: ShotResult;
  miss?: MissKind;
  /** Position in metres, normalised so the team attacks towards x = 40. */
  x?: number;
  y?: number;
}

/** A handwritten signature kept as vector strokes (SVG path data), so it stays small and sharp. */
export interface SignatureInk { d: string; w: number; h: number }

export interface MatchState {
  setup: Setup | null;
  status: MatchStatus;
  period: PeriodKey;
  clock: { running: boolean; base: number; startedAt: number };
  bases: Partial<Record<PeriodKey, number>>;
  poss: { team: TeamId | null; since: number; acc: Record<TeamId, number> };
  events: MatchEvent[];
  timeout: { id: string; team: TeamId; startedAt: number; dur: number } | null;
  sign: Record<string, { name: string; img?: string; sig?: SignatureInk; ts: number }>;
  verified: { ts: number; by: string; code: string } | null;
  remarks: string;
}

export interface PlayerStats {
  g: number;
  a: number;
  pf: number;
  of: number;
  y: number;
  r: number;
  off: string | null;
  /** Shots taken (goals + saved + pole + misses). */
  sh: number;
  /** Shots on target (goals + saved). */
  sot: number;
}

export interface ShotRecord {
  id: string;
  team: TeamId;
  jersey: string;
  period: PeriodKey;
  mt: number;
  outcome: ShotOutcome;
  how?: GoalHow;
  x?: number;
  y?: number;
}

export interface Derived {
  score: Record<TeamId, number>;
  per: Record<TeamId, Partial<Record<PeriodKey, number>>>;
  tf: Record<TeamId, number>;
  goals: Record<TeamId, MatchEvent[]>;
  frows: Record<TeamId, { e: MatchEvent; fno: number | null; card: string }[]>;
  tos: Record<TeamId, MatchEvent[]>;
  ps: Record<TeamId, Record<string, PlayerStats>>;
  court: Record<TeamId, string[]>;
  bench: Record<TeamId, string[]>;
  note: Record<string, string>;
  hot: Record<string, number>;
  shots: Record<TeamId, ShotRecord[]>;
  gg: { team: TeamId; e: MatchEvent } | null;
  winner: TeamId | 'draw' | null;
  count: number;
}

export interface Effect {
  kind: 'banner' | 'toast' | 'buzz';
  text: string;
  buzz?: string | null;
  level?: 'info' | 'warning' | 'danger' | 'success';
  undo?: string;
}

export interface ValidationError {
  step: number;
  field: string;
  msg: string;
}
