export type MatchTeam = {
  name: string;
  short: string;
  color: string;
};

export type MatchMeta = {
  competition: string;
  venue: string;
  matchNo: string;
  date: string;
  startTime: string;
  category: string;
  ageGroup: string;
  stage: string;
};

export type SetupStep = {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  route: string;
};

export const matchMeta: MatchMeta = {
  competition: 'National Roll Ball Championship 2026',
  venue: 'Shree Shiv Chhatrapati Sports Complex, Pune',
  matchNo: '14',
  date: '2026-12-18',
  startTime: '16:00',
  category: 'Men',
  ageGroup: 'Senior (Above 17)',
  stage: 'Semi-final',
};

export const homeTeam: MatchTeam = { name: 'Maharashtra', short: 'MAH', color: '#2563eb' };
export const awayTeam: MatchTeam = { name: 'Karnataka', short: 'KAR', color: '#dc2626' };

export const setupSteps: SetupStep[] = [
  {
    id: 'details',
    number: '1',
    title: 'Match details',
    subtitle: 'Competition, venue, toss',
    route: '/setup',
  },
  {
    id: 'rules',
    number: '2',
    title: 'Rules & timing',
    subtitle: 'Duration, time-outs, discipline',
    route: '/setup/rules',
  },
  {
    id: 'teams',
    number: '3',
    title: 'Teams & line-ups',
    subtitle: 'Squads, starting six, captain',
    route: '/setup/teams',
  },
  {
    id: 'officials',
    number: '4',
    title: 'Officials & review',
    subtitle: 'Referees, operators, confirm',
    route: '/setup/officials',
  },
];
