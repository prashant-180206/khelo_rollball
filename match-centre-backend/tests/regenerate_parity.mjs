// Records what the app's TypeScript engine computes for fixtures/parity_cases.json.
// Needs Node 22.15+ and the app folder next to this one.
import fs from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, next) {
    try { return next(specifier, context); } catch (e) {
      if (specifier.startsWith('.')) return next(specifier + '.ts', context);
      throw e;
    }
  },
});

const { replay, derive } = await import('../../match-centre/src/engine/index.ts');
const at = name => new URL(`./fixtures/${name}`, import.meta.url);
const KEYS = ['id', 'type', 'team', 'period', 'mt', 'total', 'voided', 'jersey', 'how', 'result', 'miss', 'color', 'foul', 'susp', 'assist', 'out', 'in'];

const expected = JSON.parse(fs.readFileSync(at('parity_cases.json'))).map(log => {
  const S = replay(log), D = derive(S);
  return {
    status: S.status, period: S.period, clock: S.clock, bases: S.bases, verified: !!S.verified,
    timeout: S.timeout?.id ?? null, signed: Object.keys(S.sign).sort(),
    events: S.events.filter(e => e.type !== 'SYS').map(e => Object.fromEntries(KEYS.map(k => [k, e[k] ?? null]))),
    score: D.score, teamFouls: D.tf, court: D.court, winner: D.winner,
    off: Object.fromEntries(['A', 'B'].map(t => [t, Object.entries(D.ps[t] ?? {}).filter(([, p]) => p.off).map(([j]) => j).sort()])),
  };
});
fs.writeFileSync(at('parity_expected.json'), JSON.stringify(expected));
console.log('recorded', expected.length, 'cases');
