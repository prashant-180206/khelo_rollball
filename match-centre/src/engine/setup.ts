// Default and demo match setups (ported from the prototype's setup view).
import { REGISTERED_TEAMS, type RegisteredTeam } from '../data/teams';
import type { Setup, TeamId, TeamSetup } from './types';

const today = () => new Date().toISOString().slice(0, 10);

export const blankTeam = (t: TeamId): TeamSetup => ({
  regId: '', name: '', code: '', color: t === 'A' ? '#2563EB' : '#DC2626', coach: '', manager: '',
  players: Array.from({ length: 12 }, (_, i) => ({ jersey: '', name: '', starter: i < 6, gk: i === 0, captain: false })),
});

export function defaultSetup(): Setup {
  return {
    tournament: '', category: 'Men', ageGroup: 'Senior', stage: 'League / Pool', matchNo: '', venue: '', court: '', date: today(), time: '',
    toss: { team: 'A', choice: 'Ball possession' },
    teams: { A: blankTeam('A'), B: blankTeam('B') },
    officials: { ref1: '', ref2: '', line1: '', line2: '', scorer: '', timekeeper: '', commissioner: '' },
    rules: {
      preset: 'Senior', halfMin: 25, breakMin: 10, toPerHalf: 2, toSec: 60, toInET: false, extraTime: false, etMin: 5,
      grandGoal: true, suspMin: 2, pfLimit: 3, teamFoulPenalty: 5, secondYellowRed: true,
    },
    mode: 'independent',
  };
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

/** Fill a team slot from a registered team (roster, colour, staff). */
export function teamFromRegister(r: RegisteredTeam): TeamSetup {
  const t = clone(r);
  const players = t.players;
  while (players.length < 12) players.push({ jersey: '', name: '', starter: false, gk: false, captain: false });
  return { regId: r.id, name: r.name, code: r.code, color: r.color, coach: r.coach, manager: r.manager, players };
}

export function demoSetup(teams = REGISTERED_TEAMS): Setup {
  const s = defaultSetup();
  Object.assign(s, {
    tournament: 'National Roll Ball Championship 2026', stage: 'Semi Final', matchNo: '14',
    venue: 'Shree Shiv Chhatrapati Sports Complex, Pune', court: '1', time: '16:30',
  });
  s.rules.extraTime = true;
  s.teams.A = teamFromRegister(teams.find(t => t.id === 'mah') ?? teams[0]);
  s.teams.B = teamFromRegister(teams.find(t => t.id === 'kar') ?? teams[1]);
  s.officials = { ref1: 'S. Menon', ref2: 'A. Khan', line1: 'P. Sharma', line2: 'R. Das', scorer: 'N. Kulkarni', timekeeper: 'M. Fernandes', commissioner: 'D. Verma' };
  s.toss = { team: 'B', choice: 'Ball possession' };
  return s;
}
