import { useMemo } from 'react';

import { responseData } from '@/api/response';
import { useGetScoresheet } from '@/api/generated/endpoints';
import type { ScoresheetData, ScoresheetTeam } from '@/lib/scoresheet-data';
import { useActiveMatch } from '@/hooks/use-active-match';

type BackendScoresheet = {
  id: string;
  match_code: string;
  status: string;
  signoffs: {
    id: string;
    role_code: string;
    role_label: string;
    signer_name: string;
    is_signed: boolean;
  }[];
  verifications: {
    id: string;
    check_code: string;
    label: string;
    value_text: string;
    passed: boolean;
  }[];
};

function isBackendScoresheet(value: unknown): value is BackendScoresheet {
  if (!value || typeof value !== 'object') return false;
  const sheet = value as Partial<BackendScoresheet>;
  return (
    typeof sheet.id === 'string' &&
    typeof sheet.match_code === 'string' &&
    typeof sheet.status === 'string' &&
    Array.isArray(sheet.signoffs) &&
    sheet.signoffs.every(
      (item) =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.role_code === 'string' &&
        typeof item.role_label === 'string' &&
        typeof item.signer_name === 'string' &&
        typeof item.is_signed === 'boolean',
    ) &&
    Array.isArray(sheet.verifications) &&
    sheet.verifications.every(
      (item) =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.check_code === 'string' &&
        typeof item.label === 'string' &&
        typeof item.value_text === 'string' &&
        typeof item.passed === 'boolean',
    )
  );
}

function mapTeam(
  team: NonNullable<ReturnType<typeof useActiveMatch>['match']>['home'],
  id: 'home' | 'away',
  label: 'Team A' | 'Team B',
): ScoresheetTeam {
  const [timeoutsUsed, timeoutsTotal] = team.timeouts.split('/').map(Number);
  return {
    id,
    label,
    name: team.name,
    short: team.short,
    color: team.color,
    timeoutsUsed: timeoutsUsed ?? 0,
    timeoutsTotal: timeoutsTotal ?? 0,
    players: [...team.players, ...team.bench].map((player) => ({
      no: player.no,
      name: player.name,
      tags: player.tags ?? [],
      goalsByPeriod: player.goalsByPeriod ?? [0, 0, 0, 0],
      assists: player.assists ?? 0,
      personalFouls: player.personalFouls ?? 0,
      otherFouls: player.otherFouls ?? 0,
      yellowCards: player.yellowCard ? 1 : 0,
      redCards: player.redCards ?? 0,
      status: player.status,
    })),
  };
}

export function useActiveScoresheet() {
  const activeMatch = useActiveMatch();
  const match = activeMatch.match;
  const sheetQuery = useGetScoresheet(match?.id ?? '', {
    query: { enabled: Boolean(match?.id) },
  });
  const rawSheet = responseData<unknown>(sheetQuery.data);
  const sheet = isBackendScoresheet(rawSheet) ? rawSheet : undefined;

  const data = useMemo<ScoresheetData | null>(() => {
    if (!match || !sheet) return null;

    const [home, away] = [
      mapTeam(match.home, 'home', 'Team A'),
      mapTeam(match.away, 'away', 'Team B'),
    ];
    const finalScore = `${match.home.score}–${match.away.score}`;
    const winner =
      match.winner ||
      (match.home.score === match.away.score
        ? 'Draw'
        : match.home.score > match.away.score
          ? match.home.name
          : match.away.name);
    const activeGoalCounts = match.feed.reduce(
      (counts, event) => {
        if (event.kind === 'goal') {
          if (event.team === match.home.short) counts.home += 1;
          if (event.team === match.away.short) counts.away += 1;
        }
        return counts;
      },
      { home: 0, away: 0 },
    );
    const verification = [
      {
        id: 'MatchCompleted',
        label: 'Match completed',
        value: match.state.matchStatus,
        passed: match.state.matchStatus === 'Completed',
      },
      {
        id: 'GoalsReconcileWithScore',
        label: 'Goals reconcile with score',
        value: `${match.home.score}–${match.away.score}`,
        passed:
          activeGoalCounts.home === match.home.score &&
          activeGoalCounts.away === match.away.score,
      },
      {
        id: 'NoTimeoutRunning',
        label: 'No time-out running',
        value: match.state.hasRunningTimeout ? 'Timeout active' : '0 running',
        passed: !match.state.hasRunningTimeout,
      },
    ];

    return {
      meta: {
        matchCode: sheet.match_code || match.meta.matchNo,
        dateLabel: match.meta.date || 'Not scheduled',
        venue: match.meta.venue || 'Not scheduled',
        startTime: match.meta.startTime || 'Not scheduled',
        competitionLabel: [match.meta.competition, match.meta.category]
          .filter(Boolean)
          .join(' · '),
        ageGroup: match.meta.ageGroup,
        toss: match.toss.wonBy
          ? `${match.toss.wonBy} · ${match.toss.choice || 'Choice not recorded'}`
          : 'Not recorded',
        winner,
        finalScore,
        verification,
      },
      teams: [home, away],
      events: match.feed.slice().reverse().map((event, index) => ({
        id: event.id ?? `${match.id}-${index}`,
        period: event.period,
        time: event.time,
        team: event.team,
        event: event.title,
        result: event.result ?? '',
      })),
      signoffs: sheet.signoffs.map((item) => ({
        id: item.id,
        code: item.role_code,
        role: item.role_label || item.role_code,
        name: item.signer_name || 'Not assigned',
        initiallySigned: item.is_signed,
      })),
      footerTitle: `Khelo Roll Ball · Match #${match.meta.matchNo} · ${home.name} vs ${away.name}`,
      annexureSubtitle: `${match.meta.competition} · Match #${match.meta.matchNo} · ${home.name} vs ${away.name} · Full time ${finalScore}`,
    };
  }, [match, sheet]);

  return {
    match,
    sheet,
    data,
    status: sheet?.status,
    isLoading: activeMatch.isLoading || Boolean(match && sheetQuery.isLoading),
    error:
      activeMatch.error ??
      sheetQuery.error ??
      (sheetQuery.isSuccess && !sheet
        ? new Error('The scoresheet response did not contain valid match data.')
        : null),
  };
}
