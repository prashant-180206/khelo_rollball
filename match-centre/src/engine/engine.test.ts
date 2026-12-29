import { describe, expect, it } from 'vitest';
import {
  apply, derive, nextPeriod, replay, takeFX, toInfo, validateSetup, describeShot, outcomeOf, initState,
  type Action, type MatchState,
} from './index';
import { defaultSetup, demoSetup } from './setup';
import { DEFAULT_FILTER, displayPos, filterShots, heatGrid, summarise } from '../court/geometry';

let n = 0;
const T0 = 1_700_000_000_000;
const act = (type: string, ts: number, extra: Record<string, unknown> = {}): Action => ({ type, id: `a${++n}`, ts, ...extra });

/** Match started at T0, clock running. */
function liveLog(extra: Action[] = []): Action[] {
  return [act('SETUP', T0 - 1000, { setup: demoSetup() }), act('CLOCK_START', T0), ...extra];
}
const run = (log: Action[]) => { const st = replay(log); return { st, D: derive(st) }; };

describe('ported match rules', () => {
  it('counts goals per team and per period', () => {
    const { D } = run(liveLog([
      act('GOAL', T0 + 60_000, { team: 'A', jersey: '4' }),
      act('GOAL', T0 + 90_000, { team: 'B', jersey: '5' }),
      act('GOAL', T0 + 120_000, { team: 'A', jersey: '7' }),
    ]));
    expect(D.score).toEqual({ A: 2, B: 1 });
    expect(D.per.A.H1).toBe(2);
    expect(D.ps.A['4'].g).toBe(1);
  });

  it('applies the personal foul send-off and the team foul penalty rule', () => {
    const fouls = [1, 2, 3].map(i => act('FOUL', T0 + i * 1000, { team: 'A', jersey: '4', kind: 'personal' }));
    const { D } = run(liveLog(fouls));
    expect(D.ps.A['4'].pf).toBe(3);
    expect(D.ps.A['4'].off).toBe('3 personal fouls');
    expect(D.court.A).not.toContain('4');
    expect(D.tf.A).toBe(3);
  });

  it('turns a second yellow into a red', () => {
    const { D } = run(liveLog([
      act('CARD', T0 + 1000, { team: 'B', jersey: '8', color: 'Y', foul: true }),
      act('CARD', T0 + 2000, { team: 'B', jersey: '8', color: 'Y', foul: true }),
    ]));
    expect(D.ps.B['8'].r).toBe(1);
    expect(D.ps.B['8'].off).toBe('2nd yellow');
  });

  it('moves a tied Senior match to extra time, then Grand Goal', () => {
    const st = replay(liveLog());
    const D = derive(st);
    st.period = 'H2';
    expect(nextPeriod(st, D)).toBe('ET1');
    st.period = 'ET2';
    expect(nextPeriod(st, D)).toBe('GG');
  });

  it('limits time-outs per half', () => {
    const { st, D } = run(liveLog([
      act('TIMEOUT', T0 + 1000, { team: 'A' }),
      act('TIMEOUT_END', T0 + 62_000),
      act('TIMEOUT', T0 + 63_000, { team: 'A' }),
      act('TIMEOUT_END', T0 + 124_000),
    ]));
    expect(toInfo(st, D, 'A').ok).toBe(false);
    expect(toInfo(st, D, 'B').ok).toBe(true);
  });

  it('validates a blank setup and accepts the demo setup', () => {
    expect(validateSetup(defaultSetup()).length).toBeGreaterThan(5);
    expect(validateSetup(demoSetup())).toEqual([]);
  });

  it('locks the match once verified', () => {
    const { D } = run(liveLog([
      act('VERIFY', T0 + 5000, { by_name: 'Commissioner', code: 'X' }),
      act('GOAL', T0 + 6000, { team: 'A', jersey: '4' }),
    ]));
    expect(D.score.A).toBe(0);
  });
});

describe('goal outcomes (client feature 2)', () => {
  it('records how each goal went in', () => {
    const { D } = run(liveLog([
      act('GOAL', T0 + 1000, { team: 'A', jersey: '4', how: 'direct' }),
      act('GOAL', T0 + 2000, { team: 'A', jersey: '7', how: 'pole_in' }),
      act('GOAL', T0 + 3000, { team: 'A', jersey: '9', how: 'rebound' }),
      act('GOAL', T0 + 4000, { team: 'A', jersey: '10', how: 'penalty' }),
    ]));
    expect(D.score.A).toBe(4);
    expect(D.goals.A.map(g => g.how)).toEqual(['direct', 'pole_in', 'rebound', 'penalty']);
    // `kind` stays in step for older readers (scoresheet)
    expect(D.goals.A.map(g => g.kind)).toEqual(['field', 'field', 'field', 'penalty']);
    expect(describeShot(D.goals.A[1])).toBe('Goal · Hit the pole & went in');
  });

  it('replays prototype logs that only have `kind`', () => {
    const { D } = run(liveLog([
      act('GOAL', T0 + 1000, { team: 'A', jersey: '4', kind: 'field' }),
      act('GOAL', T0 + 2000, { team: 'A', jersey: '4', kind: 'penalty' }),
    ]));
    expect(D.goals.A.map(g => g.how)).toEqual(['direct', 'penalty']);
    expect(D.score.A).toBe(2);
  });

  it('records not-scored shots without touching score, fouls or possession', () => {
    const { st, D } = run(liveLog([
      act('POSSESSION', T0 + 500, { team: 'A' }),
      act('SHOT', T0 + 1000, { team: 'A', jersey: '4', result: 'saved' }),
      act('SHOT', T0 + 2000, { team: 'A', jersey: '7', result: 'pole' }),
      act('SHOT', T0 + 3000, { team: 'B', jersey: '5', result: 'miss', miss: 'close' }),
      act('SHOT', T0 + 4000, { team: 'B', jersey: '5', result: 'miss', miss: 'wide' }),
    ]));
    expect(D.score).toEqual({ A: 0, B: 0 });
    expect(D.tf).toEqual({ A: 0, B: 0 });
    expect(st.poss.team).toBe('A');
    expect(D.shots.A.map(s => s.outcome)).toEqual(['saved', 'pole']);
    expect(D.shots.B.map(s => s.outcome)).toEqual(['close', 'wide']);
    expect(describeShot(D.shots.B[0])).toBe('Missed · Close miss');
  });

  it('defaults a miss with no detail to wide, and unknown results to saved', () => {
    const { D } = run(liveLog([
      act('SHOT', T0 + 1000, { team: 'A', jersey: '4', result: 'miss' }),
      act('SHOT', T0 + 2000, { team: 'A', jersey: '4', result: 'nonsense' }),
    ]));
    expect(D.shots.A.map(s => s.outcome)).toEqual(['wide', 'saved']);
  });

  it('keeps player shot stats: shots, on target, goals', () => {
    const { D } = run(liveLog([
      act('GOAL', T0 + 1000, { team: 'A', jersey: '4' }),
      act('SHOT', T0 + 2000, { team: 'A', jersey: '4', result: 'saved' }),
      act('SHOT', T0 + 3000, { team: 'A', jersey: '4', result: 'pole' }),
      act('SHOT', T0 + 4000, { team: 'A', jersey: '4', result: 'miss', miss: 'wide' }),
    ]));
    expect(D.ps.A['4']).toMatchObject({ g: 1, sh: 4, sot: 2 });
  });

  it('undo removes a shot, restore brings it back', () => {
    const shot = act('SHOT', T0 + 1000, { team: 'A', jersey: '4', result: 'saved' });
    expect(run(liveLog([shot, act('UNDO', T0 + 2000, { target: shot.id })])).D.shots.A).toHaveLength(0);
    expect(run(liveLog([shot, act('UNDO', T0 + 2000, { target: shot.id }), act('RESTORE', T0 + 3000, { target: shot.id })])).D.shots.A).toHaveLength(1);
  });

  it('lets a correction change how a goal went in and where', () => {
    const goal = act('GOAL', T0 + 1000, { team: 'A', jersey: '4', how: 'direct' });
    const { D } = run(liveLog([goal, act('EDIT', T0 + 2000, { target: goal.id, patch: { how: 'penalty', x: 30, y: 10 } })]));
    expect(D.goals.A[0].how).toBe('penalty');
    expect(D.goals.A[0].kind).toBe('penalty');
    expect(D.shots.A[0].x).toBe(30);
  });

  it('a shot can be corrected from saved to a close miss', () => {
    const shot = act('SHOT', T0 + 1000, { team: 'A', jersey: '4', result: 'saved' });
    const { D } = run(liveLog([shot, act('EDIT', T0 + 2000, { target: shot.id, patch: { result: 'miss', miss: 'close' } })]));
    expect(D.shots.A[0].outcome).toBe('close');
  });

  it('clamps positions to the court and drops invalid ones', () => {
    const { D } = run(liveLog([
      act('SHOT', T0 + 1000, { team: 'A', jersey: '4', result: 'saved', x: 55, y: -3 }),
      act('SHOT', T0 + 2000, { team: 'A', jersey: '4', result: 'saved', x: NaN, y: 4 }),
    ]));
    expect(D.shots.A[0]).toMatchObject({ x: 40, y: 0 });
    expect(D.shots.A[1].x).toBeUndefined();
  });

  it('does not let a shot end a Grand Goal period, only a goal does', () => {
    const base = liveLog();
    const st = replay(base);
    st.period = 'GG'; st.clock = { running: true, base: 0, startedAt: T0 };
    apply(st, act('SHOT', T0 + 1000, { team: 'A', jersey: '4', result: 'saved' }));
    expect(st.period).toBe('GG');
    apply(st, act('GOAL', T0 + 2000, { team: 'A', jersey: '4' }));
    takeFX();
    expect(st.period).toBe('END');
  });

  it('outcomeOf maps events to a flat outcome', () => {
    const st: MatchState = replay(liveLog([act('SHOT', T0 + 1000, { team: 'A', jersey: '4', result: 'pole' })]));
    expect(outcomeOf(st.events.find(e => e.type === 'SHOT')!)).toBe('pole');
  });
});

describe('court heatmap and shot map (client feature 1)', () => {
  const log = liveLog([
    act('GOAL', T0 + 1000, { team: 'A', jersey: '4', how: 'direct', x: 36, y: 10 }),
    act('SHOT', T0 + 2000, { team: 'A', jersey: '7', result: 'saved', x: 34, y: 8 }),
    act('SHOT', T0 + 3000, { team: 'B', jersey: '5', result: 'miss', miss: 'wide', x: 35, y: 3 }),
    act('SHOT', T0 + 4000, { team: 'B', jersey: '5', result: 'pole' }), // no location
  ]);

  it('filters by team, half and player', () => {
    const { D } = run(log);
    expect(filterShots(D, DEFAULT_FILTER)).toHaveLength(4);
    expect(filterShots(D, { ...DEFAULT_FILTER, team: 'A' })).toHaveLength(2);
    expect(filterShots(D, { team: 'A', half: 'all', jersey: '7' })).toHaveLength(1);
    expect(filterShots(D, { ...DEFAULT_FILTER, half: 'H1' })).toHaveLength(4);
    expect(filterShots(D, { ...DEFAULT_FILTER, half: 'H2' })).toHaveLength(0);
  });

  it('puts second-half shots under the 2H filter', () => {
    const st = replay(log);
    st.period = 'H2';
    apply(st, act('SHOT', T0 + 5000, { team: 'A', jersey: '4', result: 'saved', x: 30, y: 5 }));
    const D = derive(st);
    expect(filterShots(D, { ...DEFAULT_FILTER, half: 'H2' })).toHaveLength(1);
  });

  it('mirrors Team B when both teams are drawn, and skips unlocated shots', () => {
    const { D } = run(log);
    const b = D.shots.B[0];
    expect(displayPos(b, false)).toEqual({ x: 35, y: 3 });
    expect(displayPos(b, true)).toEqual({ x: 5, y: 17 });
    expect(displayPos(D.shots.B[1], true)).toBeNull();
  });

  it('builds a heat grid peaking near the shots', () => {
    const { D } = run(log);
    const pts = filterShots(D, DEFAULT_FILTER).map(s => displayPos(s, false)).filter(Boolean) as { x: number; y: number }[];
    const g = heatGrid(pts);
    expect(g.cols * g.rows).toBe(800);
    expect(g.max).toBeGreaterThan(0);
    const peak = g.cells.indexOf(g.max);
    const px = peak % g.cols, py = Math.floor(peak / g.cols);
    expect(px).toBeGreaterThanOrEqual(33);
    expect(py).toBeLessThanOrEqual(11);
    expect(g.cells[0]).toBe(0);
    expect(heatGrid([]).max).toBe(0);
  });

  it('summarises accuracy and outcomes', () => {
    const { D } = run(log);
    const s = summarise(filterShots(D, DEFAULT_FILTER));
    expect(s).toMatchObject({ total: 4, located: 3, onTarget: 2 });
    expect(s.accuracy).toBeCloseTo(0.25);
    expect(s.byOutcome).toEqual({ goal: 1, saved: 1, pole: 1, close: 0, wide: 1 });
  });
});

describe('remarks / protest', () => {
  it('keeps the latest wording and drops a signature given to older wording', () => {
    let S = initState();
    const at = (type: string, extra: Record<string, unknown> = {}) => { S = apply(S, { id: type + Math.random(), type, ts: 1000, ...extra }); };
    at('SETUP', { setup: defaultSetup() });
    at('REMARKS', { text: '  Protest by Team B  ' });
    expect(S.remarks).toBe('Protest by Team B');
    at('SIGN', { role: 'remarks', name: 'Coach' });
    at('REMARKS', { text: 'Protest by Team B' });
    expect(S.sign.remarks).toBeDefined();
    at('REMARKS', { text: 'Protest withdrawn' });
    expect(S.sign.remarks).toBeUndefined();
    at('VERIFY', { by_name: 'c', code: 'RB-1' });
    at('REMARKS', { text: 'too late' });
    expect(S.remarks).toBe('Protest withdrawn');
  });
});
