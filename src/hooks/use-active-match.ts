import { useMemo } from 'react';

import { responseData } from '@/api/response';
import { useGetMatch, useListMatches } from '@/api/generated/endpoints';
import { useAuth } from '@/context/auth-context';
import type { MatchMeta, MatchTeam } from '@/lib/match-data';
import type { FeedEntry, ScorerTeam } from '@/lib/scorer-data';

type BackendPlayer = {
  id: string;
  jersey_no: string;
  name_snapshot: string;
  squad_role: string;
  is_captain: boolean;
  is_goalkeeper: boolean;
  status: string;
  suspension_remaining_secs: number;
  stat?: {
    goals_p1: number;
    goals_p2: number;
    goals_p3: number;
    goals_p4: number;
    total_goals: number;
    assists: number;
    personal_fouls: number;
    other_fouls: number;
    yellow_cards: number;
    red_cards: number;
  } | null;
};

type BackendParticipant = {
  id: string;
  team_id: string;
  team_name: string;
  short_code: string;
  color_hex: string;
  score: number;
  team_fouls: number;
  timeouts_used: number;
  timeouts_allowed: number;
  possession_pct: number;
  players: BackendPlayer[];
  officials: { role: string; name: string }[];
};

type BackendPeriod = {
  id: string;
  label: string;
  short_code: string;
  sequence_no: number;
  duration_min: number;
  status: string;
  home_goals: number;
  away_goals: number;
};

type BackendEvent = {
  id: string;
  sequence_no: number;
  match_period_id?: string | null;
  game_clock_secs?: number | null;
  event_type: string;
  match_participant_id?: string | null;
  match_player_id?: string | null;
  assist_match_player_id?: string | null;
  title: string;
  detail?: string;
  result_text?: string;
  status: string;
};

type BackendTimeout = {
  id: string;
  status: string;
};

type BackendMatch = {
  id: string;
  match_no: string | number;
  competition_name?: string | null;
  venue_name?: string | null;
  court_label?: string | null;
  category: string;
  age_group: string;
  stage: string;
  scheduled_date?: string | null;
  start_time?: string | null;
  status: string;
  home?: BackendParticipant | null;
  away?: BackendParticipant | null;
  live_state?: {
    timer_status: string;
    buzzer_status: string;
    clock_remaining_secs: number;
    clock_elapsed_secs: number;
    period_label: string;
    period_short: string;
    active_possession_participant_id?: string | null;
  } | null;
  toss_won_by_team_id?: string | null;
  toss_choice?: string | null;
  winner_team_id?: string | null;
  officials?: { id: string; role: string; name: string }[];
  periods: BackendPeriod[];
  events: BackendEvent[];
  timeouts?: BackendTimeout[];
};

type MatchListItem = Pick<BackendMatch, 'id' | 'status'>;

function body<T>(value: { data: unknown } | undefined): T | undefined {
  return responseData<T>(value);
}

function clock(seconds: number | null | undefined): string {
  const safeSeconds = Math.max(0, seconds ?? 0);
  return `${String(Math.floor(safeSeconds / 60)).padStart(2, '0')}:${String(safeSeconds % 60).padStart(2, '0')}`;
}

function ageGroupLabel(value: string): string {
  const labels: Record<string, string> = {
    Senior_Above17: 'Senior (Above 17)',
    Junior_Under17: 'Junior (Under 17)',
    SubJunior_Under14: 'Sub-Junior (Under 14)',
    Mini_Under11: 'Mini (Under 11)',
  };
  return labels[value] ?? value;
}

function mapTeam(participant: BackendParticipant | null | undefined, id: 'home' | 'away'): ScorerTeam {
  const players = participant?.players ?? [];
  const toPlayer = (player: BackendPlayer) => ({
    id: player.id,
    no: player.jersey_no,
    name: player.name_snapshot,
    tags: [
      ...(player.is_goalkeeper ? ['GK' as const] : []),
      ...(player.is_captain ? ['C' as const] : []),
      ...(player.stat?.total_goals
        ? [`${player.stat.total_goals}G` as `${number}G`]
        : []),
      ...(player.stat?.personal_fouls ? ['1/3 PF' as const] : []),
    ],
    yellowCard: Boolean(player.stat?.yellow_cards),
    goalsByPeriod: [
      player.stat?.goals_p1 ?? 0,
      player.stat?.goals_p2 ?? 0,
      player.stat?.goals_p3 ?? 0,
      player.stat?.goals_p4 ?? 0,
    ] as [number, number, number, number],
    assists: player.stat?.assists ?? 0,
    personalFouls: player.stat?.personal_fouls ?? 0,
    otherFouls: player.stat?.other_fouls ?? 0,
    redCards: player.stat?.red_cards ?? 0,
    status: player.status === 'Suspended' || player.suspension_remaining_secs ? 'Suspended' : undefined,
    suspension: player.suspension_remaining_secs
      ? clock(player.suspension_remaining_secs)
      : undefined,
  });
  return {
    id,
    name: participant?.team_name ?? 'TBD',
    short: participant?.short_code ?? '—',
    color: participant?.color_hex ?? '#64748b',
    score: participant?.score ?? 0,
    fouls: participant?.team_fouls ?? 0,
    timeouts: `${participant?.timeouts_used ?? 0}/${participant?.timeouts_allowed ?? 0}`,
    players: players.filter((player) => player.squad_role === 'StartingSix').map(toPlayer),
    bench: players.filter((player) => player.squad_role !== 'StartingSix').map(toPlayer),
    officials: (participant?.officials ?? []).map((official) => ({
      role: official.role === 'Coach' ? 'C' as const : 'M' as const,
      name: official.name,
    })),
  };
}

export function useActiveMatch() {
  const { user } = useAuth();
  const listQuery = useListMatches(undefined, {
    query: { enabled: Boolean(user) },
  });
  const matchRows = body<{ matches: MatchListItem[] }>(listQuery.data)?.matches ?? [];
  const selected =
    matchRows.find((match) => ['Running', 'Paused', 'HalfTime'].includes(match.status)) ??
    matchRows[0];
  const detailQuery = useGetMatch(selected?.id ?? '', {
    query: { enabled: Boolean(user && selected?.id) },
  });
  const match = body<BackendMatch>(detailQuery.data);

  const mapped = useMemo(() => {
    if (!match) return null;
    const home = mapTeam(match.home, 'home');
    const away = mapTeam(match.away, 'away');
    const live = match.live_state;
    const periods = match.periods ?? [];
    const currentPeriod =
      periods.find((period) => period.label === live?.period_label) ??
      periods.find((period) => period.status === 'Active') ??
      periods.find((period) => period.status === 'Pending') ??
      periods[0];
    const periodLabel = live?.period_label || currentPeriod?.label || 'Not started';
    const periodShort = live?.period_short || currentPeriod?.short_code || '—';
    const possession = (value: number) => Math.round(value <= 1 ? value * 100 : value);
    const homePossession = possession(match.home?.possession_pct ?? 0);
    const awayPossession = possession(match.away?.possession_pct ?? 0);
    const periodById = new Map(periods.map((period) => [period.id, period]));
    const teamByParticipantId = new Map([
      [match.home?.id ?? '', home.short],
      [match.away?.id ?? '', away.short],
    ]);
    const teamColorByCode = new Map([
      [home.short, home.color],
      [away.short, away.color],
    ]);
    const jerseyByPlayerId = new Map<string, string>();
    for (const player of [...home.players, ...home.bench, ...away.players, ...away.bench]) {
      if (player.id) jerseyByPlayerId.set(player.id, player.no);
    }
    const feed: (FeedEntry & { color: string })[] = (match.events ?? [])
      .slice()
      .filter((event) => event.status === 'Active')
      .sort((a, b) => b.sequence_no - a.sequence_no)
      .map((event) => {
        const team = teamByParticipantId.get(event.match_participant_id ?? '') ?? '—';
        const kind =
          event.event_type.toLowerCase().includes('goal') ? 'goal' as const
            : event.event_type.toLowerCase().includes('yellow') ? 'yellow' as const
              : 'foul' as const;
        const eventPeriod = event.match_period_id ? periodById.get(event.match_period_id) : undefined;
        return {
          id: event.id,
          time: clock(event.game_clock_secs),
          period: eventPeriod?.short_code ?? periodShort,
          team,
          color: teamColorByCode.get(team) ?? '#64748b',
          kind,
          eventType: event.event_type,
          playerNo: jerseyByPlayerId.get(event.match_player_id ?? ''),
          assistNo: jerseyByPlayerId.get(event.assist_match_player_id ?? ''),
          title: event.title,
          detail: event.detail || event.result_text || '',
          result: event.result_text || '',
        };
      });

    const meta: MatchMeta = {
      competition: match.competition_name ?? '',
      venue: [match.venue_name, match.court_label].filter(Boolean).join(' · '),
      matchNo: String(match.match_no),
      date: match.scheduled_date ?? '',
      startTime: match.start_time?.slice(0, 5) ?? '',
      category: match.category,
      ageGroup: ageGroupLabel(match.age_group),
      stage: match.stage,
    };
    const homeTeam: MatchTeam = {
      name: home.name,
      short: home.short,
      color: home.color,
    };
    const awayTeam: MatchTeam = {
      name: away.name,
      short: away.short,
      color: away.color,
    };
    return {
      id: match.id,
      meta,
      home,
      away,
      homeTeam,
      awayTeam,
      feed,
      toss: {
        wonBy:
          match.toss_won_by_team_id === match.home?.team_id
            ? home.name
            : match.toss_won_by_team_id === match.away?.team_id
              ? away.name
              : '',
        choice: match.toss_choice ?? '',
      },
      officials: (match.officials ?? []).map((official) => ({
        id: official.id,
        role: official.role,
        name: official.name,
      })),
      winner:
        match.winner_team_id === match.home?.team_id
          ? home.name
          : match.winner_team_id === match.away?.team_id
            ? away.name
            : '',
      state: {
        homeScore: home.score,
        awayScore: away.score,
        period: periodLabel,
        periodShort,
        clock: clock(live?.clock_remaining_secs),
        status: live?.timer_status ?? match.status,
        buzzerStatus: live?.buzzer_status ?? 'Unavailable',
        matchStatus: match.status,
        hasRunningTimeout: (match.timeouts ?? []).some((timeout) => timeout.status === 'Running'),
        homePossession,
        awayPossession,
        activePossession:
          live?.active_possession_participant_id === match.home?.id
            ? 'home' as const
            : 'away' as const,
      },
      periods: periods.map((period) => ({
        label: period.label,
        home: period.home_goals,
        away: period.away_goals,
        durationMin: period.duration_min,
      })),
    };
  }, [match]);

  return {
    match: mapped,
    matches: matchRows,
    isLoading: listQuery.isLoading || Boolean(selected?.id && detailQuery.isLoading),
    error: listQuery.error ?? detailQuery.error ?? null,
  };
}
