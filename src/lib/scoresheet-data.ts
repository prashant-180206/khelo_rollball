import { awayTeam, homeTeam, matchMeta } from '@/lib/match-data';
import { awayScorerTeam, homeScorerTeam, type PlayerTag } from '@/lib/scorer-data';

export type ScoresheetPlayer = {
  no: string;
  name: string;
  tags: PlayerTag[];
  /** Goals scored in periods 1, 2, 3 and 4. Periods 1–2 are the 1st half, 3–4 the 2nd half. */
  goalsByPeriod: [number, number, number, number];
  assists: number;
  personalFouls: number;
  otherFouls: number;
  yellowCards: number;
  redCards: number;
  status?: 'Suspended' | 'Injured';
};

export type ScoresheetTeam = {
  id: 'home' | 'away';
  label: 'Team A' | 'Team B';
  name: string;
  short: string;
  color: string;
  timeoutsUsed: number;
  timeoutsTotal: number;
  players: ScoresheetPlayer[];
};

export type ScoresheetEvent = {
  id: string;
  period: string;
  time: string;
  team: 'MAH' | 'KAR' | '—';
  event: string;
  result: string;
};

export type SignOff = {
  id: string;
  role: string;
  name: string;
  initiallySigned: boolean;
};

export type ScoresheetPeriod = {
  label: string;
  home: number;
  away: number;
  total?: boolean;
};

type PlayerStatOverrides = Partial<
  Pick<
    ScoresheetPlayer,
    | 'tags'
    | 'goalsByPeriod'
    | 'assists'
    | 'personalFouls'
    | 'otherFouls'
    | 'yellowCards'
    | 'redCards'
    | 'status'
  >
>;

const homeOverrides: Record<string, PlayerStatOverrides> = {
  '4': { goalsByPeriod: [0, 0, 1, 0], assists: 1 },
  '7': { goalsByPeriod: [1, 0, 1, 0] },
  '9': { assists: 1 },
  '10': { personalFouls: 1 },
  '11': { assists: 1 },
};

const awayOverrides: Record<string, PlayerStatOverrides> = {
  '3': { personalFouls: 2 },
  '5': { yellowCards: 1, otherFouls: 1, status: 'Suspended' },
  '8': { goalsByPeriod: [0, 0, 1, 0] },
  '10': { assists: 1 },
  '17': { personalFouls: 1 },
};

function buildPlayers(
  roster: { no: string; name: string; tags?: PlayerTag[]; yellowCard?: boolean; suspension?: string }[],
  overrides: Record<string, PlayerStatOverrides>,
): ScoresheetPlayer[] {
  return roster.map((player) => ({
    no: player.no,
    name: player.name,
    tags: player.tags ?? [],
    goalsByPeriod: [0, 0, 0, 0],
    assists: 0,
    personalFouls: 0,
    otherFouls: 0,
    yellowCards: player.yellowCard ? 1 : 0,
    redCards: 0,
    ...(player.suspension ? { status: 'Suspended' as const } : {}),
    ...overrides[player.no],
  }));
}

export const homeScoresheetTeam: ScoresheetTeam = {
  id: 'home',
  label: 'Team A',
  ...homeTeam,
  timeoutsUsed: 1,
  timeoutsTotal: 2,
  players: buildPlayers([...homeScorerTeam.players, ...homeScorerTeam.bench], homeOverrides),
};

export const awayScoresheetTeam: ScoresheetTeam = {
  id: 'away',
  label: 'Team B',
  ...awayTeam,
  timeoutsUsed: 2,
  timeoutsTotal: 2,
  players: buildPlayers([...awayScorerTeam.players, ...awayScorerTeam.bench], awayOverrides),
};

export const scoresheetTeams = [homeScoresheetTeam, awayScoresheetTeam] as const;

export function getHalfGoals(player: ScoresheetPlayer): [number, number] {
  const [p1, p2, p3, p4] = player.goalsByPeriod;
  return [p1 + p2, p3 + p4];
}

export function getPlayerTotalGoals(player: ScoresheetPlayer): number {
  return player.goalsByPeriod.reduce((sum, goal) => sum + goal, 0);
}

export function getTeamTotals(team: ScoresheetTeam) {
  return team.players.reduce(
    (totals, player) => {
      const [firstHalf, secondHalf] = getHalfGoals(player);
      totals.periods[0] += player.goalsByPeriod[0];
      totals.periods[1] += player.goalsByPeriod[1];
      totals.periods[2] += player.goalsByPeriod[2];
      totals.periods[3] += player.goalsByPeriod[3];
      totals.firstHalf += firstHalf;
      totals.secondHalf += secondHalf;
      totals.goals += getPlayerTotalGoals(player);
      totals.assists += player.assists;
      totals.personalFouls += player.personalFouls;
      totals.otherFouls += player.otherFouls;
      totals.yellowCards += player.yellowCards;
      totals.redCards += player.redCards;
      return totals;
    },
    {
      periods: [0, 0, 0, 0] as [number, number, number, number],
      firstHalf: 0,
      secondHalf: 0,
      goals: 0,
      assists: 0,
      personalFouls: 0,
      otherFouls: 0,
      yellowCards: 0,
      redCards: 0,
    },
  );
}

const homeTotals = getTeamTotals(homeScoresheetTeam);
const awayTotals = getTeamTotals(awayScoresheetTeam);

export const scoresheetPeriods: ScoresheetPeriod[] = [
  { label: '1st Half', home: homeTotals.firstHalf, away: awayTotals.firstHalf },
  { label: '2nd Half', home: homeTotals.secondHalf, away: awayTotals.secondHalf },
  { label: 'Extra time', home: 0, away: 0 },
  { label: 'Full time', home: homeTotals.goals, away: awayTotals.goals, total: true },
];

export const scoresheetEvents: ScoresheetEvent[] = [
  {
    id: 'e1',
    period: '1H',
    time: '06:22',
    team: 'MAH',
    event: 'Goal — #7 S. Deshmukh (assist #9 O. Jadhav)',
    result: '1–0',
  },
  {
    id: 'e2',
    period: '1H',
    time: '06:25',
    team: 'KAR',
    event: 'Personal foul — #3 M. Shetty',
    result: 'Team foul 1',
  },
  {
    id: 'e3',
    period: '1H',
    time: '06:27',
    team: 'MAH',
    event: 'Personal foul — #10 Y. Shinde',
    result: 'Team foul 1',
  },
  {
    id: 'e4',
    period: '1H',
    time: '06:31',
    team: 'KAR',
    event: 'Yellow card — #5 D. Hegde',
    result: '2-min suspension',
  },
  {
    id: 'e5',
    period: '1H',
    time: '25:00',
    team: '—',
    event: 'Half time',
    result: `${homeTotals.firstHalf}–${awayTotals.firstHalf}`,
  },
  {
    id: 'e6',
    period: '2H',
    time: '08:12',
    team: 'MAH',
    event: 'Goal — #4 R. Patil (assist #11 P. More)',
    result: '2–0',
  },
  {
    id: 'e7',
    period: '2H',
    time: '12:40',
    team: 'KAR',
    event: 'Goal — #8 A. Naik (assist #10 S. Rao)',
    result: '2–1',
  },
  {
    id: 'e8',
    period: '2H',
    time: '19:05',
    team: 'MAH',
    event: 'Goal — #7 S. Deshmukh (assist #4 R. Patil)',
    result: '3–1',
  },
  {
    id: 'e9',
    period: '2H',
    time: '25:00',
    team: '—',
    event: 'Full time',
    result: `${homeTotals.goals}–${awayTotals.goals}`,
  },
];

export const scoresheetSignOffs: SignOff[] = [
  { id: 'captainA', role: 'Captain · Team A', name: 'Rohan Patil', initiallySigned: false },
  { id: 'captainB', role: 'Captain · Team B', name: 'Darshan Hegde', initiallySigned: false },
  { id: 'table1', role: 'Table official 1', name: 'N. Kulkarni', initiallySigned: true },
  { id: 'table2', role: 'Table official 2', name: 'M. Fernandes', initiallySigned: true },
  { id: 'referee1', role: 'Referee 1', name: 'S. More', initiallySigned: false },
  { id: 'referee2', role: 'Referee 2', name: 'A. Khan', initiallySigned: false },
  { id: 'line1', role: 'Line referee 1', name: 'P. Sharma', initiallySigned: true },
  { id: 'line2', role: 'Line referee 2', name: 'R. Desai', initiallySigned: true },
  { id: 'commissioner', role: 'Match commissioner', name: 'O. Verma', initiallySigned: false },
];

export const scoresheetMeta = {
  matchCode: 'RB-14-42681337',
  dateLabel: '18 Dec 2026',
  venue: matchMeta.venue,
  startTime: matchMeta.startTime,
  competitionLabel: `${matchMeta.competition}, ${matchMeta.category}`,
  ageGroup: matchMeta.ageGroup,
  toss: 'Maharashtra · Ball possession',
  winner: homeTeam.name,
  finalScore: `${homeTotals.goals}–${awayTotals.goals}`,
  verification: [
    { id: 'completed', label: 'Match completed', value: 'Full time' },
    { id: 'reconcile', label: 'Goals reconcile with score', value: `${homeTotals.goals}–${awayTotals.goals}` },
    { id: 'timeout', label: 'No time-out running', value: '0 active' },
  ],
};

export const scoresheetFooterTitle = `Khelo Roll Ball · Match #${matchMeta.matchNo} · ${homeTeam.name} vs ${awayTeam.name}`;
export const scoresheetAnnexureSubtitle = `${matchMeta.competition} · Match #${matchMeta.matchNo} · ${homeTeam.name} vs ${awayTeam.name} · Full time ${homeTotals.goals}–${awayTotals.goals}`;
