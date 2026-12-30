export type PlayerTag = 'GK' | 'C' | '1/3 PF' | `${number}G`;

export type ScorerPlayer = {
  id?: string;
  no: string;
  name: string;
  tags?: PlayerTag[];
  yellowCard?: boolean;
  suspension?: string;
  goalsByPeriod?: [number, number, number, number];
  assists?: number;
  personalFouls?: number;
  otherFouls?: number;
  redCards?: number;
  status?: string;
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
  bench: ScorerPlayer[];
  officials: TeamOfficial[];
};

export type FeedEntry = {
  id?: string;
  time: string;
  period: string;
  team: string;
  color?: string;
  kind: 'yellow' | 'foul' | 'goal';
  title: string;
  detail: string;
  eventType?: string;
  playerNo?: string;
  assistNo?: string;
  result?: string;
};
