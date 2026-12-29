import { describe, expect, it } from 'vitest';
import { replay } from '../engine';
import { demoSetup } from '../engine/setup';
import { cropInk, strokesToPath, type Pt } from './path';

const stroke: Pt[] = [[100, 80], [120, 60], [150, 90], [180, 70]];

describe('signature ink', () => {
  it('builds one subpath per stroke, starting with a move', () => {
    const d = strokesToPath([stroke, [[10, 10], [12, 14], [20, 20]]]);
    expect(d.match(/M/g)).toHaveLength(2);
    expect(d.startsWith('M100 80')).toBe(true);
  });

  it('draws a single tap as a dot instead of nothing', () => {
    expect(strokesToPath([[[5, 5]]])).toContain('M5 5');
  });

  it('crops to the ink so it fills the signature line', () => {
    const ink = cropInk([stroke]);
    // 80 wide + margins, 30 tall + margins; coordinates now start near the origin
    expect(ink.w).toBeLessThan(100);
    expect(ink.h).toBeLessThan(50);
    const nums = ink.d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    expect(Math.min(...nums)).toBeGreaterThanOrEqual(0);
  });

  it('is stored on the match as vector data and can be removed', () => {
    const sig = cropInk([stroke]);
    const log = [
      { type: 'SETUP', id: 's0', ts: 1, setup: demoSetup() },
      { type: 'SIGN', id: 'a1', ts: 2, role: 'capA', name: 'K. Raja', sig },
    ];
    expect(replay(log).sign.capA.sig).toEqual(sig);
    expect(replay([...log, { type: 'UNSIGN', id: 'a2', ts: 3, role: 'capA' }]).sign.capA).toBeUndefined();
  });
});
