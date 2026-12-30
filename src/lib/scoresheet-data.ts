import type { PlayerTag } from '@/lib/scorer-data';

export type ScoresheetPlayer = {
  no: string;
  name: string;
  tags: PlayerTag[];
  goalsByPeriod: [number, number, number, number];
  assists: number;
  personalFouls: number;
  otherFouls: number;
  yellowCards: number;
  redCards: number;
  status?: string;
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
  team: string;
  event: string;
  result: string;
};

export type SignOff = {
  id: string;
  code: string;
  role: string;
  name: string;
  initiallySigned: boolean;
};

export type ScoresheetData = {
  meta: {
    matchCode: string;
    dateLabel: string;
    venue: string;
    startTime: string;
    competitionLabel: string;
    ageGroup: string;
    toss: string;
    winner: string;
    finalScore: string;
    verification: { id: string; label: string; value: string; passed: boolean }[];
  };
  teams: [ScoresheetTeam, ScoresheetTeam];
  events: ScoresheetEvent[];
  signoffs: SignOff[];
  footerTitle: string;
  annexureSubtitle: string;
};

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
