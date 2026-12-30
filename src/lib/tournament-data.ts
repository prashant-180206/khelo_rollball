import {
  CURRENT_DATE,
  DEMO_FIXTURES,
  DEMO_TEAMS,
  EVENT_NAME,
  type Fixture,
  type TeamInfo,
} from '@/lib/auth-data';

export type TournamentFormat = 'round_robin' | 'knockout' | 'group_knockout';

export type TournamentVenue = {
  id: string;
  name: string;
  city: string;
  courts: string[];
};

export type TournamentInfo = {
  id: string;
  name: string;
  category: 'Men' | 'Women';
  ageGroup: string;
  format: TournamentFormat;
  startDate: string;
  endDate: string;
  organizer: string;
  primaryVenue: string;
  primaryVenueCity: string;
  courtCount: number;
  slotTimes: string[];
  teamIds: string[];
  teamNames: string[];
  rulesPresetId: string;
  generatedOn: string;
};

export type AgeGroupPreset = {
  id: string;
  label: string;
  ageGroup: string;
  timingLabel: string;
  halfMinutes: number;
  intervalMinutes: number;
  timeoutsPerHalf: number;
  timeoutSeconds: number;
  yellowCardMinutes: number;
  foulsToSendOff: number;
  teamFoulPenaltyThreshold: number;
  note: string;
};

export type TournamentTemplate = {
  id: string;
  label: string;
  description: string;
  category: 'Men' | 'Women';
  ageGroup: string;
  format: TournamentFormat;
  courtCount: number;
  slotTimes: string[];
};

export type MatchSetupDefaults = {
  sourceTournamentId: string;
  sourceTournamentName: string;
  competition: string;
  category: 'Men' | 'Women';
  ageGroup: string;
  stage: string;
  matchNo: string;
  venue: string;
  court: string;
  date: string;
  startTime: string;
  homeTeam: string;
  awayTeam: string;
  rulesPresetId: string;
  timingLabel: string;
  halfMinutes: string;
  intervalMinutes: string;
  timeoutsPerHalf: string;
  timeoutSeconds: string;
  yellowCardMinutes: string;
  foulsToSendOff: string;
  teamFoulPenaltyThreshold: string;
  referee1: string;
  referee2: string;
  timekeeper: string;
  scorer: string;
};

export type TournamentFixtureOptions = {
  format: TournamentFormat;
  startDate?: string;
  slotTimes?: string[];
  venue?: string;
  courtCount?: number;
  randomize?: boolean;
  rng?: () => number;
  tournamentId?: string;
  firstMatchNo?: number;
};

type FixtureSeed = {
  stage: string;
  teamA: string;
  teamB: string;
};

type ScheduledSeed = FixtureSeed & {
  date: string;
  time: string;
  venue: string;
  court: string;
};

export const TOURNAMENT_FORMAT_META: Record<
  TournamentFormat,
  { label: string; shortLabel: string; description: string; matchRule: string }
> = {
  round_robin: {
    label: 'Round-robin league',
    shortLabel: 'League',
    description: 'Every team plays every other team once. Ranking is decided by league points.',
    matchRule: 'Each pairing meets once',
  },
  knockout: {
    label: 'Single-elimination knockout',
    shortLabel: 'Knockout',
    description: 'Teams are randomly paired into a bracket. Winners advance to the next round.',
    matchRule: 'Lose once and exit',
  },
  group_knockout: {
    label: 'Groups + knockout',
    shortLabel: 'Groups + KO',
    description: 'Teams are split into groups for a league stage, then top sides meet in semi-finals.',
    matchRule: 'Group stage then semi-finals and final',
  },
};

export const AGE_GROUP_PRESETS: AgeGroupPreset[] = [
  {
    id: 'senior',
    label: 'Senior',
    ageGroup: 'Senior (Above 17)',
    timingLabel: '25 · 10 · 25',
    halfMinutes: 25,
    intervalMinutes: 10,
    timeoutsPerHalf: 2,
    timeoutSeconds: 60,
    yellowCardMinutes: 2,
    foulsToSendOff: 3,
    teamFoulPenaltyThreshold: 5,
    note: '2 time-outs per half',
  },
  {
    id: 'junior',
    label: 'Junior',
    ageGroup: 'Junior (Under 17)',
    timingLabel: '15 · 5 · 15',
    halfMinutes: 15,
    intervalMinutes: 5,
    timeoutsPerHalf: 1,
    timeoutSeconds: 60,
    yellowCardMinutes: 2,
    foulsToSendOff: 3,
    teamFoulPenaltyThreshold: 5,
    note: '1 time-out per half',
  },
  {
    id: 'sub_junior',
    label: 'Sub-Junior',
    ageGroup: 'Sub-Junior (Under 14)',
    timingLabel: '10 · 2 · 10',
    halfMinutes: 10,
    intervalMinutes: 2,
    timeoutsPerHalf: 1,
    timeoutSeconds: 60,
    yellowCardMinutes: 2,
    foulsToSendOff: 3,
    teamFoulPenaltyThreshold: 5,
    note: '1 time-out per half',
  },
  {
    id: 'mini',
    label: 'Mini',
    ageGroup: 'Mini (Under 11)',
    timingLabel: '7 · 2 · 7',
    halfMinutes: 7,
    intervalMinutes: 2,
    timeoutsPerHalf: 1,
    timeoutSeconds: 60,
    yellowCardMinutes: 2,
    foulsToSendOff: 3,
    teamFoulPenaltyThreshold: 5,
    note: '1 time-out per half',
  },
];

export const TOURNAMENT_TEMPLATES: TournamentTemplate[] = [
  {
    id: 'senior-league',
    label: 'Senior League',
    description: 'Round-robin competition for senior men’s teams with multiple courts.',
    category: 'Men',
    ageGroup: 'Senior (Above 17)',
    format: 'round_robin',
    courtCount: 2,
    slotTimes: ['10:00', '12:00', '16:00', '18:30'],
  },
  {
    id: 'women-league',
    label: 'Women’s League',
    description: 'Round-robin competition for senior women’s teams.',
    category: 'Women',
    ageGroup: 'Senior (Above 17)',
    format: 'round_robin',
    courtCount: 1,
    slotTimes: ['10:00', '12:00', '16:00'],
  },
  {
    id: 'junior-knockout',
    label: 'Junior Knockout',
    description: 'Random single-elimination bracket for junior teams.',
    category: 'Men',
    ageGroup: 'Junior (Under 17)',
    format: 'knockout',
    courtCount: 2,
    slotTimes: ['09:00', '11:00', '15:00'],
  },
  {
    id: 'mini-festival',
    label: 'Mini Festival',
    description: 'Group stage plus knockout finals for mini and sub-junior sides.',
    category: 'Men',
    ageGroup: 'Mini (Under 11)',
    format: 'group_knockout',
    courtCount: 1,
    slotTimes: ['09:00', '10:00', '11:00'],
  },
];

export const DEMO_VENUES: TournamentVenue[] = [
  {
    id: 'venue-1',
    name: 'Shree Shiv Chhatrapati Sports Complex',
    city: 'Pune',
    courts: ['Court 1', 'Court 2'],
  },
];

export const DEFAULT_TOURNAMENT: TournamentInfo = {
  id: 'tournament-1',
  name: EVENT_NAME,
  category: 'Men',
  ageGroup: 'Senior (Above 17)',
  format: 'knockout',
  startDate: '2026-12-30',
  endDate: '2026-12-31',
  organizer: 'Match Handling Committee',
  primaryVenue: 'Shree Shiv Chhatrapati Sports Complex',
  primaryVenueCity: 'Pune',
  courtCount: 2,
  slotTimes: ['10:00', '12:00', '16:00', '18:30'],
  teamIds: DEMO_TEAMS.map((team) => team.id),
  teamNames: DEMO_TEAMS.map((team) => team.name),
  rulesPresetId: 'senior',
  generatedOn: CURRENT_DATE,
};

export function getAgeGroupPreset(ageGroup: string): AgeGroupPreset {
  const normalized = ageGroup.toLowerCase();
  return (
    AGE_GROUP_PRESETS.find((preset) => preset.ageGroup.toLowerCase() === normalized) ??
    AGE_GROUP_PRESETS.find((preset) => normalized.includes(preset.label.toLowerCase())) ??
    AGE_GROUP_PRESETS[0]
  );
}

export function inferAgeGroupPresetId(ageGroup: string): string {
  return getAgeGroupPreset(ageGroup).id;
}

export function shuffleItems<T>(items: T[], rng: () => number = Math.random): T[] {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(rng() * (index + 1));
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
  }
  return next;
}

function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map((part) => Number(part));
  if (!year || !month || !day) return date;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  parsed.setUTCDate(parsed.getUTCDate() + days);
  const yyyy = parsed.getUTCFullYear();
  const mm = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(parsed.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map((part) => Number(part));
  if (!year || !month || !day) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function roundLabel(teamsInRound: number): string {
  if (teamsInRound <= 2) return 'Final';
  if (teamsInRound <= 4) return 'Semi-final';
  if (teamsInRound <= 8) return 'Quarter-final';
  if (teamsInRound <= 16) return 'Round of 16';
  return 'Round 1';
}

function buildRoundRobinSeeds(
  teamNames: string[],
  stagePrefix: string,
  rng: () => number,
): FixtureSeed[] {
  const teams = teamNames.length % 2 === 0 ? [...teamNames] : [...teamNames, 'BYE'];
  if (teams.length < 2) return [];
  const roundCount = teams.length - 1;
  const half = teams.length / 2;
  let rotation = shuffleItems(teams, rng);
  const seeds: FixtureSeed[] = [];

  for (let round = 0; round < roundCount; round += 1) {
    for (let index = 0; index < half; index += 1) {
      const teamA = rotation[index];
      const teamB = rotation[rotation.length - 1 - index];
      if (teamA !== 'BYE' && teamB !== 'BYE') {
        seeds.push({
          stage: `${stagePrefix}Round ${round + 1}`,
          teamA,
          teamB,
        });
      }
    }
    const fixed = rotation[0];
    const rest = rotation.slice(1);
    const last = rest.pop();
    rotation = last ? [fixed, last, ...rest] : [fixed, ...rest];
  }

  return seeds;
}

function buildKnockoutSeeds(teamNames: string[], rng: () => number): FixtureSeed[] {
  if (teamNames.length < 2) return [];
  let bracketSize = 1;
  while (bracketSize < teamNames.length) bracketSize *= 2;
  const shuffled = shuffleItems(teamNames, rng);
  const slots: string[] = [...shuffled];
  while (slots.length < bracketSize) slots.push('BYE');

  const seeds: FixtureSeed[] = [];
  let matchNo = 1;
  let currentRound: string[] = [];

  for (let index = 0; index < slots.length; index += 2) {
    const teamA = slots[index];
    const teamB = slots[index + 1];
    if (teamA === 'BYE' && teamB === 'BYE') continue;
    if (teamA === 'BYE') {
      currentRound.push(teamB);
    } else if (teamB === 'BYE') {
      currentRound.push(teamA);
    } else {
      seeds.push({
        stage: roundLabel(bracketSize),
        teamA,
        teamB,
      });
      currentRound.push(`Winner Match ${matchNo}`);
      matchNo += 1;
    }
  }

  let teamsInRound = currentRound.length;
  while (teamsInRound > 1) {
    const nextRound: string[] = [];
    const stage = roundLabel(teamsInRound);
    for (let index = 0; index < currentRound.length; index += 2) {
      const teamA = currentRound[index];
      const teamB = currentRound[index + 1] ?? 'BYE';
      if (teamB === 'BYE') {
        nextRound.push(teamA);
        continue;
      }
      seeds.push({ stage, teamA, teamB });
      nextRound.push(`Winner Match ${matchNo}`);
      matchNo += 1;
    }
    currentRound = nextRound;
    teamsInRound = currentRound.length;
  }

  return seeds;
}

function buildGroupKnockoutSeeds(teamNames: string[], rng: () => number): FixtureSeed[] {
  if (teamNames.length < 4) {
    return teamNames.length === 3
      ? buildKnockoutSeeds(teamNames, rng)
      : buildRoundRobinSeeds(teamNames, 'League · ', rng);
  }

  const shuffled = shuffleItems(teamNames, rng);
  const groupA: string[] = [];
  const groupB: string[] = [];
  shuffled.forEach((team, index) => {
    (index % 2 === 0 ? groupA : groupB).push(team);
  });

  const seeds = [
    ...buildRoundRobinSeeds(groupA, 'Group A · ', rng),
    ...buildRoundRobinSeeds(groupB, 'Group B · ', rng),
  ];

  seeds.push(
    {
      stage: 'Semi-final',
      teamA: 'Winner Group A',
      teamB: 'Runner-up Group B',
    },
    {
      stage: 'Semi-final',
      teamA: 'Winner Group B',
      teamB: 'Runner-up Group A',
    },
    {
      stage: 'Final',
      teamA: 'Winner Semi-final 1',
      teamB: 'Winner Semi-final 2',
    },
  );

  return seeds;
}

function scheduleSeeds(
  seeds: FixtureSeed[],
  options: {
    startDate?: string;
    slotTimes?: string[];
    venue?: string;
    courtCount?: number;
  },
): ScheduledSeed[] {
  const startDate = options.startDate?.trim() ?? '';
  const venue = options.venue?.trim() ?? '';
  const slotTimes = (options.slotTimes ?? []).map((slot) => slot.trim()).filter(Boolean);
  const courtCount = Math.max(1, options.courtCount ?? 1);
  const slotsPerDay = Math.max(1, courtCount * Math.max(1, slotTimes.length));

  return seeds.map((seed, index) => {
    if (!startDate) {
      return {
        ...seed,
        date: 'TBD',
        time: 'TBD',
        venue: venue || 'TBD',
        court: venue ? (courtCount > 1 ? `Court ${(index % courtCount) + 1}` : 'Court 1') : 'TBD',
      };
    }

    const dayOffset = Math.floor(index / slotsPerDay);
    const slotIndex = index % slotsPerDay;
    const time = slotTimes.length ? slotTimes[slotIndex % slotTimes.length] : 'TBD';
    const court =
      courtCount > 1 ? `Court ${(slotIndex % courtCount) + 1}` : venue ? 'Court 1' : 'TBD';

    return {
      ...seed,
      date: addDays(startDate, dayOffset),
      time,
      venue: venue || 'TBD',
      court,
    };
  });
}

export function generateTournamentFixtures(
  teamNames: string[],
  options: TournamentFixtureOptions,
): Fixture[] {
  const uniqueTeams = Array.from(new Set(teamNames.map((team) => team.trim()).filter(Boolean)));
  if (uniqueTeams.length < 2) return [];

  const rng = options.rng ?? Math.random;
  const randomize = options.randomize ?? true;
  const preparedTeams = randomize ? shuffleItems(uniqueTeams, rng) : uniqueTeams;
  const seeds =
    options.format === 'round_robin'
      ? buildRoundRobinSeeds(preparedTeams, 'League · ', rng)
      : options.format === 'group_knockout'
        ? buildGroupKnockoutSeeds(preparedTeams, rng)
        : buildKnockoutSeeds(preparedTeams, rng);

  const scheduled = scheduleSeeds(seeds, {
    startDate: options.startDate,
    slotTimes: options.slotTimes,
    venue: options.venue,
    courtCount: options.courtCount,
  });

  const baseMatchNo = options.firstMatchNo ?? 1;
  const stamp = Date.now().toString(36);

  return scheduled.map((seed, index) => ({
    id: `fixture-${stamp}-${index + 1}`,
    matchNo: String(baseMatchNo + index),
    stage: seed.stage,
    teamA: seed.teamA,
    teamB: seed.teamB,
    date: seed.date,
    time: seed.time,
    venue: seed.venue,
    court: seed.court,
    officials: { referee1: '', referee2: '', timekeeper: '', scorer: '' },
    status: 'scheduled',
    tournamentId: options.tournamentId,
  }));
}

export function buildCompetitionSetupHelper(
  tournament: TournamentInfo,
  fixtures: Fixture[],
): MatchSetupDefaults {
  const preset = getAgeGroupPreset(tournament.ageGroup);
  const activeFixture =
    fixtures.find((fixture) => fixture.status === 'scheduled') ?? fixtures[0] ?? DEMO_FIXTURES[0];

  return {
    sourceTournamentId: tournament.id,
    sourceTournamentName: tournament.name,
    competition: tournament.name,
    category: tournament.category,
    ageGroup: tournament.ageGroup,
    stage: activeFixture?.stage ?? 'Group stage',
    matchNo: activeFixture?.matchNo ?? '1',
    venue:
      activeFixture && activeFixture.venue !== 'TBD'
        ? activeFixture.venue
        : tournament.primaryVenue || 'TBD',
    court:
      activeFixture && activeFixture.court !== 'TBD'
        ? activeFixture.court
        : tournament.courtCount > 1
          ? 'Court 1'
          : 'Court 1',
    date: activeFixture?.date ?? 'TBD',
    startTime: activeFixture?.time ?? tournament.slotTimes[0] ?? 'TBD',
    homeTeam: activeFixture?.teamA ?? tournament.teamNames[0] ?? 'TBD',
    awayTeam: activeFixture?.teamB ?? tournament.teamNames[1] ?? 'TBD',
    rulesPresetId: preset.id,
    timingLabel: preset.timingLabel,
    halfMinutes: String(preset.halfMinutes),
    intervalMinutes: String(preset.intervalMinutes),
    timeoutsPerHalf: String(preset.timeoutsPerHalf),
    timeoutSeconds: String(preset.timeoutSeconds),
    yellowCardMinutes: String(preset.yellowCardMinutes),
    foulsToSendOff: String(preset.foulsToSendOff),
    teamFoulPenaltyThreshold: String(preset.teamFoulPenaltyThreshold),
    referee1: activeFixture?.officials.referee1 ?? '',
    referee2: activeFixture?.officials.referee2 ?? '',
    timekeeper: activeFixture?.officials.timekeeper ?? '',
    scorer: activeFixture?.officials.scorer ?? '',
  };
}

export function buildTournamentInfo(input: {
  id?: string;
  name: string;
  category: 'Men' | 'Women';
  ageGroup: string;
  format: TournamentFormat;
  startDate: string;
  endDate: string;
  organizer: string;
  primaryVenue: string;
  primaryVenueCity: string;
  courtCount: number;
  slotTimes: string[];
  teamIds: string[];
  teams: TeamInfo[];
}): TournamentInfo {
  const preset = getAgeGroupPreset(input.ageGroup);
  const teamNames = input.teamIds
    .map((teamId) => input.teams.find((team) => team.id === teamId)?.name)
    .filter((name): name is string => Boolean(name));

  return {
    id: input.id ?? `tournament-${Date.now().toString(36)}`,
    name: input.name.trim(),
    category: input.category,
    ageGroup: input.ageGroup,
    format: input.format,
    startDate: input.startDate.trim(),
    endDate: input.endDate.trim(),
    organizer: input.organizer.trim() || 'Match Handling Committee',
    primaryVenue: input.primaryVenue.trim(),
    primaryVenueCity: input.primaryVenueCity.trim(),
    courtCount: Math.max(1, input.courtCount),
    slotTimes: input.slotTimes,
    teamIds: input.teamIds,
    teamNames,
    rulesPresetId: preset.id,
    generatedOn: CURRENT_DATE,
  };
}

export function countUnscheduledFixtures(fixtures: Fixture[]): number {
  return fixtures.filter(
    (fixture) =>
      fixture.date === 'TBD' ||
      fixture.time === 'TBD' ||
      fixture.venue === 'TBD' ||
      fixture.court === 'TBD',
  ).length;
}
