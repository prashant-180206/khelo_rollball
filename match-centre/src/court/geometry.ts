// Court geometry, heat grid and shot filters. Pure TypeScript, no React.
//
// Coordinates are in metres. A shot is stored NORMALISED to the attacking
// direction: the team always attacks towards x = 40 (the far goal line), so
// shots from both halves, and from teams that changed ends, line up.
// y runs across the court, 0..20.
import type { Derived, ShotOutcome, ShotRecord, TeamId } from '../engine';

export const COURT_W = 40;
export const COURT_H = 20;
/**
 * PLACEHOLDERS: confirm both values against the Roll Ball rule book before
 * the January review. They only change how the court is drawn, not the data.
 */
export const D_RADIUS = 6;
export const GOAL_WIDTH = 3;

export type HalfFilter = 'all' | 'H1' | 'H2' | 'ET';
export interface ShotFilter {
  team: TeamId | 'all';
  half: HalfFilter;
  /** Jersey number, or 'all'. Only meaningful when a single team is selected. */
  jersey: string | 'all';
}
export const DEFAULT_FILTER: ShotFilter = { team: 'all', half: 'all', jersey: 'all' };

const halfOf = (p: ShotRecord['period']): HalfFilter | null =>
  p === 'H1' ? 'H1' : p === 'H2' ? 'H2' : p === 'ET1' || p === 'ET2' || p === 'GG' ? 'ET' : null;

export function filterShots(D: Derived, f: ShotFilter): ShotRecord[] {
  const teams: TeamId[] = f.team === 'all' ? ['A', 'B'] : [f.team];
  const out: ShotRecord[] = [];
  for (const t of teams) {
    for (const s of D.shots[t]) {
      if (f.half !== 'all' && halfOf(s.period) !== f.half) continue;
      if (f.team !== 'all' && f.jersey !== 'all' && s.jersey !== f.jersey) continue;
      out.push(s);
    }
  }
  return out.sort((a, b) => a.mt - b.mt);
}

export interface Pt { x: number; y: number }

/**
 * Where to draw a shot. With one team selected, that team attacks right.
 * With both teams shown, Team B is rotated 180 degrees so it attacks left,
 * like the real match.
 */
export function displayPos(s: ShotRecord, both: boolean): Pt | null {
  if (s.x == null || s.y == null) return null;
  if (both && s.team === 'B') return { x: COURT_W - s.x, y: COURT_H - s.y };
  return { x: s.x, y: s.y };
}

export interface HeatGrid { cols: number; rows: number; cells: number[]; max: number }

/**
 * Smoothed density of points on a 1 m grid (gaussian, sigma metres).
 * `cells` is row-major, values are raw weights; divide by `max` to draw.
 */
export function heatGrid(points: Pt[], sigma = 2.2): HeatGrid {
  const cols = COURT_W, rows = COURT_H;
  const cells = new Array<number>(cols * rows).fill(0);
  const reach = Math.ceil(sigma * 3);
  const k = 1 / (2 * sigma * sigma);
  for (const p of points) {
    const cx = Math.floor(p.x), cy = Math.floor(p.y);
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const gx = cx + dx, gy = cy + dy;
        if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) continue;
        const ddx = gx + 0.5 - p.x, ddy = gy + 0.5 - p.y;
        cells[gy * cols + gx] += Math.exp(-(ddx * ddx + ddy * ddy) * k);
      }
    }
  }
  let max = 0;
  for (const c of cells) if (c > max) max = c;
  return { cols, rows, cells, max };
}

export interface ShotSummary {
  total: number;
  located: number;
  byOutcome: Record<ShotOutcome, number>;
  /** Goals / shots, 0..1. */
  accuracy: number;
  /** Goals + saved over all shots. */
  onTarget: number;
}
export function summarise(shots: ShotRecord[]): ShotSummary {
  const byOutcome: Record<ShotOutcome, number> = { goal: 0, saved: 0, pole: 0, close: 0, wide: 0 };
  let located = 0;
  for (const s of shots) { byOutcome[s.outcome]++; if (s.x != null) located++; }
  const total = shots.length;
  return {
    total, located, byOutcome,
    accuracy: total ? byOutcome.goal / total : 0,
    onTarget: byOutcome.goal + byOutcome.saved,
  };
}

/** SVG path for the D arc at one end of the court (viewBox in metres). */
export function dArcPath(end: 'left' | 'right'): string {
  const cy = COURT_H / 2, r = D_RADIUS;
  return end === 'right'
    ? `M ${COURT_W} ${cy - r} A ${r} ${r} 0 0 0 ${COURT_W} ${cy + r}`
    : `M 0 ${cy - r} A ${r} ${r} 0 0 1 0 ${cy + r}`;
}
