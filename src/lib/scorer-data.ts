import { awayTeam, homeTeam } from '@/lib/match-data';

export type PlayerTag = 'GK' | 'C' | '1G' | '1/3 PF';

export type ScorerPlayer = {
  no: string;
  name: string;
  tags?: PlayerTag[];
  yellowCard?: boolean;
  suspension?: string;
};

export type TeamOfficial = {
  role: 'C' | 'M';
  name: string;
};

export type ScorerTeam = {
  id: 'home' | 'away';
  name: string;
  short: string;
  color: string;
  score: number;
  fouls: number;
  timeouts: string;
  players: ScorerPlayer[];
  bench: { no: string; name: string }[];
  officials: TeamOfficial[];
};

export type FeedEntry = {
  time: string;
  period: string;
  team: 'MAH' | 'KAR';
  kind: 'yellow' | 'foul' | 'goal';
  title: string;
  detail: string;
};

export const matchState = {
  homeScore: 1,
  awayScore: 0,
  period: '1st Half',
  periodShort: '1H',
  clock: '18:27',
  status: 'Running',
  homePossession: 14,
  awayPossession: 86,
  activePossession: 'away' as 'home' | 'away',
};

export const homeScorerTeam: ScorerTeam = {
  id: 'home',
  ...homeTeam,
  score: matchState.homeScore,
  fouls: 1,
  timeouts: '0/2',
  players: [
    { no: '1', name: 'A. Kulkarni', tags: ['GK'] },
    { no: '4', name: 'R. Patil', tags: ['C'] },
    { no: '7', name: 'S. Deshmukh', tags: ['1G'] },
    { no: '9', name: 'O. Jadhav' },
    { no: '10', name: 'Y. Shinde' },
    { no: '11', name: 'P. More' },
  ],
  bench: [
    { no: '12', name: 'K. Pawar' },
    { no: '13', name: 'N. Gaikwad' },
    { no: '14', name: 'T. Salunkhe' },
    { no: '15', name: 'V. Joshi' },
    { no: '16', name: 'H. Chavan' },
    { no: '20', name: 'S. Kale' },
  ],
  officials: [
    { role: 'C', name: 'Vikram Bhosale' },
    { role: 'M', name: 'Anil Raut' },
  ],
};

export const awayScorerTeam: ScorerTeam = {
  id: 'away',
  ...awayTeam,
  score: matchState.awayScore,
  fouls: 2,
  timeouts: '0/2',
  players: [
    { no: '1', name: 'K. Gowda', tags: ['GK'] },
    { no: '3', name: 'M. Shetty', tags: ['1/3 PF'] },
    { no: '5', name: 'D. Hegde', tags: ['C'], yellowCard: true, suspension: '1:58' },
    { no: '8', name: 'A. Naik' },
    { no: '10', name: 'S. Rao' },
    { no: '17', name: 'P. Kumar' },
  ],
  bench: [
    { no: '2', name: 'R. Bhat' },
    { no: '6', name: 'N. Poojary' },
    { no: '12', name: 'A. Reddy' },
    { no: '14', name: 'S. Patil' },
    { no: '18', name: 'V. Kamath' },
    { no: '22', name: 'G. Acharya' },
  ],
  officials: [
    { role: 'C', name: 'Rajesh Shetty' },
    { role: 'M', name: 'Prakash Rao' },
  ],
};

export const matchFeed: FeedEntry[] = [
  {
    time: '06:31',
    period: '1H',
    team: 'KAR',
    kind: 'yellow',
    title: 'Yellow card: #5 D. Hegde',
    detail: '2-min suspension · Team foul 2',
  },
  {
    time: '06:27',
    period: '1H',
    team: 'MAH',
    kind: 'foul',
    title: 'Personal foul: #10 Y. Shinde',
    detail: 'Team foul 1',
  },
  {
    time: '06:25',
    period: '1H',
    team: 'KAR',
    kind: 'foul',
    title: 'Personal foul: #3 M. Shetty',
    detail: 'Team foul 1',
  },
  {
    time: '06:22',
    period: '1H',
    team: 'MAH',
    kind: 'goal',
    title: 'Goal: #7 S. Deshmukh, assist #9',
    detail: '1–0',
  },
];

export const lastAction = {
  label: 'Yellow card · Karnataka #5',
  actionLabel: 'Undo',
};
