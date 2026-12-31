import { createContext, useContext, useMemo, useRef, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { responseData } from '@/api/response';
import {
  listOfficials,
  useAddOfficial,
  useCompleteMatch,
  useCreateCompetition,
  useCreateMatch,
  useCreateVenue,
  useDeleteOfficial,
  useDeleteVenue,
  useGenerateTournamentFixtures,
  useGetTournament,
  useListFixtures,
  useListRulePresets,
  useListTournamentTeams,
  useListTournaments,
  useListVenues,
  useStartMatch,
  useUpdateFixture,
  useUpdateMatch,
  useUpdateOfficial,
  useUpdateTournament,
  useCreateTournament,
  useSetTournamentSlots,
  useSetTournamentTeams,
  useSetTournamentVenues,
} from '@/api/generated/endpoints';
import { useAuth } from '@/context/auth-context';
import type {
  FixtureScheduleRequest,
  MatchCreate,
  MatchStage,
  TournamentCreate,
  TournamentFormat as ApiTournamentFormat,
  TournamentUpdate,
} from '@/api/generated/models';
import type { Fixture } from '@/lib/auth-data';
import {
  AGE_GROUP_PRESETS,
  buildCompetitionSetupHelper,
  getAgeGroupPreset,
  type MatchSetupDefaults,
  type TournamentInfo,
  type TournamentVenue,
} from '@/lib/tournament-data';

type VenueInput = {
  name: string;
  city: string;
  courts: string[];
};

type BackendTeam = { team_id: string; name: string };
type BackendTournament = {
  id: string;
  competition_id?: string | null;
  name: string;
  category: 'Men' | 'Women';
  age_group: string;
  format: string;
  organizer: string;
  start_date?: string | null;
  end_date?: string | null;
  primary_venue_id?: string | null;
  primary_venue_name?: string | null;
  primary_venue_city?: string;
  court_count: number;
  rules_preset_id?: string | null;
  generated_on?: string | null;
  teams?: BackendTeam[];
  slots?: { start_time: string }[];
};
type BackendMatch = {
  id: string;
  match_no: string | number;
  tournament_id?: string;
  stage: string;
  scheduled_date?: string | null;
  start_time?: string | null;
  venue_id?: string | null;
  venue_name?: string | null;
  court_id?: string | null;
  court_label?: string | null;
  status: string;
  home?: { team_id: string; team_name: string };
  away?: { team_id: string; team_name: string };
};
type BackendVenue = {
  id: string;
  name: string;
  city: string;
  courts: { id: string; label: string }[];
};
type BackendRulePreset = {
  id: string;
  name: string;
  age_group: string;
  half_duration_min: number;
  half_time_interval_min: number;
  timeouts_per_half: number;
  timeout_duration_sec: number;
  yellow_card_suspension_min: number;
  personal_fouls_send_off: number;
  team_foul_penalty_threshold: number;
  note?: string;
};
type BackendOfficial = {
  id: string;
  role: string;
  name: string;
};

type TournamentContextValue = {
  tournament: TournamentInfo;
  fixtures: Fixture[];
  venues: TournamentVenue[];
  competitionHelper: MatchSetupDefaults;
  isLoading: boolean;
  error: string | null;
  saveTournamentSetup: (info: TournamentInfo) => Promise<void>;
  generateFixtures: (info: TournamentInfo, randomize: boolean) => Promise<Fixture[]>;
  updateTournament: (patch: Partial<TournamentInfo>) => Promise<void>;
  updateFixture: (fixtureId: string, patch: Partial<Fixture>) => Promise<void>;
  addFixture: (fixture: Fixture) => Promise<void>;
  addVenue: (input: VenueInput) => Promise<TournamentVenue>;
  removeVenue: (venueId: string) => Promise<void>;
};

const TournamentContext = createContext<TournamentContextValue | null>(null);

const EMPTY_TOURNAMENT: TournamentInfo = {
  id: '',
  name: '',
  category: 'Men',
  ageGroup: AGE_GROUP_PRESETS[0].ageGroup,
  format: 'knockout',
  startDate: '',
  endDate: '',
  organizer: '',
  primaryVenue: '',
  primaryVenueCity: '',
  courtCount: 1,
  slotTimes: [],
  teamIds: [],
  teamNames: [],
  rulesPresetId: '',
  generatedOn: '',
};

const formatFromApi: Record<string, TournamentInfo['format']> = {
  RoundRobin: 'round_robin',
  Knockout: 'knockout',
  GroupKnockout: 'group_knockout',
};

const formatToApi: Record<TournamentInfo['format'], ApiTournamentFormat> = {
  round_robin: 'RoundRobin',
  knockout: 'Knockout',
  group_knockout: 'GroupKnockout',
};

const ageGroupFromApi: Record<string, string> = {
  Senior_Above17: 'Senior (Above 17)',
  Junior_Under17: 'Junior (Under 17)',
  SubJunior_Under14: 'Sub-Junior (Under 14)',
  Mini_Under11: 'Mini (Under 11)',
};

const stageToApi: Record<string, MatchStage> = {
  Group: 'Group',
  'Group stage': 'Group',
  'Round of 16': 'RoundOf16',
  'Quarter-final': 'QuarterFinal',
  'Semi-final': 'SemiFinal',
  Final: 'Final',
  GroupStage: 'Group',
  QuarterFinal: 'QuarterFinal',
  SemiFinal: 'SemiFinal',
};

const stageFromApi: Record<string, string> = {
  Group: 'Group',
  RoundOf16: 'Round of 16',
  QuarterFinal: 'Quarter-final',
  SemiFinal: 'Semi-final',
  Final: 'Final',
};

const officialRoles = {
  referee1: 'Referee1',
  referee2: 'Referee2',
  timekeeper: 'Timekeeper',
  scorer: 'Scorer',
} as const;

function mapTournament(row: BackendTournament, teams: BackendTeam[] = []): TournamentInfo {
  const format = formatFromApi[row.format];
  if (!format) throw new Error(`Unknown tournament format: ${row.format}`);
  const ageGroup = ageGroupFromApi[row.age_group];
  if (!ageGroup) throw new Error(`Unknown tournament age group: ${row.age_group}`);
  const teamRows = row.teams ?? teams;
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    ageGroup,
    format,
    startDate: row.start_date ?? '',
    endDate: row.end_date ?? '',
    organizer: row.organizer,
    primaryVenue: row.primary_venue_name ?? '',
    primaryVenueCity: row.primary_venue_city ?? '',
    courtCount: row.court_count,
    slotTimes: (row.slots ?? []).map((slot) => slot.start_time.slice(0, 5)),
    teamIds: teamRows.map((team) => team.team_id),
    teamNames: teamRows.map((team) => team.name),
    rulesPresetId: row.rules_preset_id ?? '',
    generatedOn: row.generated_on ?? '',
    competitionId: row.competition_id ?? undefined,
  };
}

function mapFixture(row: BackendMatch): Fixture {
  const normalizedStatus = row.status.toLowerCase();
  return {
    id: row.id,
    matchNo: String(row.match_no),
    stage: stageFromApi[row.stage] ?? row.stage,
    teamA: row.home?.team_name ?? 'TBD',
    teamB: row.away?.team_name ?? 'TBD',
    teamAId: row.home?.team_id ?? undefined,
    teamBId: row.away?.team_id ?? undefined,
    date: row.scheduled_date ?? 'TBD',
    time: row.start_time?.slice(0, 5) ?? 'TBD',
    venue: row.venue_name ?? 'TBD',
    court: row.court_label ?? 'TBD',
    venueId: row.venue_id ?? undefined,
    courtId: row.court_id ?? undefined,
    officials: { referee1: '', referee2: '', timekeeper: '', scorer: '' },
    status:
      normalizedStatus === 'completed'
        ? 'completed'
        : ['running', 'paused', 'halftime'].includes(normalizedStatus)
          ? 'live'
          : 'scheduled',
    tournamentId: row.tournament_id,
  };
}

function apiBody<T>(response: { data: unknown } | undefined): T | undefined {
  return responseData<T>(response);
}

function apiAgeGroup(value: string) {
  const preset = getAgeGroupPreset(value);
  if (preset.id === 'senior') return 'Senior_Above17' as const;
  if (preset.id === 'junior') return 'Junior_Under17' as const;
  if (preset.id === 'sub_junior') return 'SubJunior_Under14' as const;
  return 'Mini_Under11' as const;
}

function toTournamentRequest(
  info: TournamentInfo,
  venueId: string | null,
  rulesPresetId: string | null,
): TournamentCreate {
  return {
    name: info.name,
    competition_id: info.competitionId ?? null,
    category: info.category,
    age_group: apiAgeGroup(info.ageGroup),
    format: formatToApi[info.format],
    organizer: info.organizer,
    start_date: info.startDate || null,
    end_date: info.endDate || null,
    primary_venue_id: venueId,
    primary_venue_city: info.primaryVenueCity,
    court_count: info.courtCount,
    rules_preset_id: rulesPresetId,
    team_ids: info.teamIds,
    venue_ids: venueId ? [venueId] : [],
    slots: info.slotTimes,
  };
}

function toStage(value: string): MatchStage {
  const stage = stageToApi[value];
  if (!stage) throw new Error(`Unsupported match stage: ${value}`);
  return stage;
}

export function TournamentProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const authenticated = Boolean(user);
  const persistedTournamentId = useRef('');
  const tournamentsQuery = useListTournaments(undefined, {
    query: { enabled: authenticated },
  });
  const tournaments = apiBody<{ tournaments: BackendTournament[] }>(tournamentsQuery.data)?.tournaments ?? [];
  const selected = tournaments[0];
  const tournamentTeamsQuery = useListTournamentTeams(selected?.id ?? '', {
    query: { enabled: authenticated && Boolean(selected?.id) },
  });
  const tournamentDetailQuery = useGetTournament(selected?.id ?? '', {
    query: { enabled: authenticated && Boolean(selected?.id) },
  });
  const detail = apiBody<BackendTournament>(tournamentDetailQuery.data);
  const teamRows = apiBody<BackendTeam[]>(tournamentTeamsQuery.data) ?? [];
  const tournament = detail
    ? mapTournament(detail)
    : selected
      ? mapTournament(selected, teamRows)
      : EMPTY_TOURNAMENT;

  const fixturesQuery = useListFixtures(tournament.id, undefined, {
    query: { enabled: authenticated && Boolean(tournament.id) },
  });
  const fixtureRows = apiBody<{ matches: BackendMatch[] }>(fixturesQuery.data)?.matches ?? [];
  const fixtures = useMemo(() => fixtureRows.map(mapFixture), [fixtureRows]);

  const venuesQuery = useListVenues({ query: { enabled: authenticated } });
  const venueRows = apiBody<{ venues: BackendVenue[] }>(venuesQuery.data)?.venues ?? [];
  const venues = useMemo(
    () =>
      venueRows.map((venue) => ({
        id: venue.id,
        name: venue.name,
        city: venue.city,
        courts: venue.courts.map((court) => court.label),
      })),
    [venueRows],
  );
  const rulesQuery = useListRulePresets({ query: { enabled: authenticated } });
  const rulePresetRows = apiBody<{ rule_presets: BackendRulePreset[] }>(rulesQuery.data)?.rule_presets ?? [];

  const createTournamentMutation = useCreateTournament();
  const updateTournamentMutation = useUpdateTournament();
  const setTeamsMutation = useSetTournamentTeams();
  const setVenuesMutation = useSetTournamentVenues();
  const setSlotsMutation = useSetTournamentSlots();
  const generateFixturesMutation = useGenerateTournamentFixtures();
  const createVenueMutation = useCreateVenue();
  const deleteVenueMutation = useDeleteVenue();
  const updateFixtureMutation = useUpdateFixture();
  const createMatchMutation = useCreateMatch();
  const createCompetitionMutation = useCreateCompetition();
  const startMatchMutation = useStartMatch();
  const completeMatchMutation = useCompleteMatch();
  const updateMatchMutation = useUpdateMatch();
  const addOfficialMutation = useAddOfficial();
  const updateOfficialMutation = useUpdateOfficial();
  const deleteOfficialMutation = useDeleteOfficial();

  const refreshTournamentData = async (tournamentId = tournament.id) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['/api/v1/tournaments'] }),
      queryClient.invalidateQueries({ queryKey: ['/api/v1/venues'] }),
      queryClient.invalidateQueries({ queryKey: ['/api/v1/competitions'] }),
      ...(tournamentId
        ? [
            queryClient.invalidateQueries({
              queryKey: [`/api/v1/tournaments/${tournamentId}`],
            }),
            queryClient.invalidateQueries({
              queryKey: [`/api/v1/tournaments/${tournamentId}/fixtures`],
            }),
            queryClient.invalidateQueries({
              queryKey: [`/api/v1/tournaments/${tournamentId}/teams`],
            }),
          ]
        : []),
    ]);
  };

  const addVenue = async (input: VenueInput): Promise<TournamentVenue> => {
    const name = input.name.trim();
    const city = input.city.trim();
    const current = venues.find(
      (venue) => venue.name.toLowerCase() === name.toLowerCase() && venue.city.toLowerCase() === city.toLowerCase(),
    );
    if (current) return current;
    const response = await createVenueMutation.mutateAsync({
      data: { name, city, courts: input.courts.map((court) => court.trim()).filter(Boolean) },
    });
    await refreshTournamentData();
    const created = apiBody<BackendVenue>(response);
    if (!created) throw new Error('The venue creation response was empty.');
    return {
      id: created.id,
      name: created.name,
      city: created.city,
      courts: created.courts.map((court) => court.label),
    };
  };

  const removeVenue = async (venueId: string) => {
    await deleteVenueMutation.mutateAsync({ venueId });
    await refreshTournamentData();
  };

  const resolveVenueId = async (info: TournamentInfo): Promise<string | null> => {
    if (!info.primaryVenue.trim()) return null;
    const found = venueRows.find(
      (venue) =>
        venue.name.toLowerCase() === info.primaryVenue.trim().toLowerCase() &&
        (!info.primaryVenueCity || venue.city.toLowerCase() === info.primaryVenueCity.toLowerCase()),
    );
    if (found) return found.id;
    const added = await addVenue({
      name: info.primaryVenue,
      city: info.primaryVenueCity,
      courts: Array.from({ length: Math.max(1, info.courtCount) }, (_, index) => `Court ${index + 1}`),
    });
    return added.id;
  };

  const resolveRulesPreset = (info: TournamentInfo): BackendRulePreset | undefined => {
    const ageGroupCode = apiAgeGroup(info.ageGroup);
    return (
      rulePresetRows.find((preset) => preset.id === info.rulesPresetId) ??
      rulePresetRows.find((preset) => preset.age_group === ageGroupCode)
    );
  };

  const persistTournament = async (
    info: TournamentInfo,
    resolvedVenueId?: string | null,
  ): Promise<string> => {
    const venueId = resolvedVenueId === undefined ? await resolveVenueId(info) : resolvedVenueId;
    const rulePreset = resolveRulesPreset(info);
    const request = toTournamentRequest(info, venueId, rulePreset?.id ?? null);
    const targetTournamentId = info.id || (authenticated ? persistedTournamentId.current : '');
    if (!targetTournamentId) {
      const response = await createTournamentMutation.mutateAsync({ data: request });
      const created = apiBody<BackendTournament>(response);
      if (!created?.id) throw new Error('The tournament creation response did not include its ID.');
      persistedTournamentId.current = created.id;
      await refreshTournamentData(created.id);
      return created.id;
    }

    const update: TournamentUpdate = {
      name: request.name,
      category: request.category,
      age_group: request.age_group,
      format: request.format,
      organizer: request.organizer,
      start_date: request.start_date,
      end_date: request.end_date,
      primary_venue_id: request.primary_venue_id,
      primary_venue_city: request.primary_venue_city,
      court_count: request.court_count,
      rules_preset_id: request.rules_preset_id,
    };
    await updateTournamentMutation.mutateAsync({
      tournamentId: targetTournamentId,
      data: update,
    });
    await setTeamsMutation.mutateAsync({
      tournamentId: targetTournamentId,
      data: { team_ids: info.teamIds },
    });
    await setVenuesMutation.mutateAsync({
      tournamentId: targetTournamentId,
      data: { venue_ids: venueId ? [venueId] : [] },
    });
    await setSlotsMutation.mutateAsync({
      tournamentId: targetTournamentId,
      data: { slots: info.slotTimes },
    });
    await refreshTournamentData(targetTournamentId);
    return targetTournamentId;
  };

  const saveTournamentSetup = async (info: TournamentInfo) => {
    const venueId = await resolveVenueId(info);
    await persistTournament(info, venueId);
  };

  const generateFixtures = async (info: TournamentInfo, randomize: boolean) => {
    const venueId = await resolveVenueId(info);
    const tournamentId = await persistTournament(info, venueId);
    const response = await generateFixturesMutation.mutateAsync({
      tournamentId,
      data: {
        start_date: info.startDate || null,
        end_date: info.endDate || null,
        venue_ids: venueId ? [venueId] : [],
        slots: info.slotTimes,
        court_count: info.courtCount,
        randomize,
      },
    });
    await refreshTournamentData(tournamentId);
    const generated = apiBody<{ matches: BackendMatch[] }>(response)?.matches;
    if (!generated) throw new Error('The fixture generation response was empty.');
    return generated.map(mapFixture);
  };

  const updateTournament = async (patch: Partial<TournamentInfo>) => {
    const tournamentId = tournament.id || persistedTournamentId.current;
    if (!tournamentId) throw new Error('Create a tournament before updating its details.');
    const data: TournamentUpdate = {};
    if (patch.name !== undefined) data.name = patch.name;
    if (patch.category !== undefined) data.category = patch.category;
    if (patch.ageGroup !== undefined) {
      data.age_group = apiAgeGroup(patch.ageGroup);
    }
    if (patch.format !== undefined) data.format = formatToApi[patch.format];
    if (patch.organizer !== undefined) data.organizer = patch.organizer;
    if (patch.startDate !== undefined) data.start_date = patch.startDate || null;
    if (patch.endDate !== undefined) data.end_date = patch.endDate || null;
    if (patch.primaryVenueCity !== undefined) data.primary_venue_city = patch.primaryVenueCity;
    if (patch.courtCount !== undefined) data.court_count = patch.courtCount;
    if (patch.rulesPresetId !== undefined) data.rules_preset_id = patch.rulesPresetId || null;
    if (patch.primaryVenue !== undefined) data.primary_venue_id = await resolveVenueId({
      ...tournament,
      ...patch,
    });
    await updateTournamentMutation.mutateAsync({ tournamentId, data });
    await refreshTournamentData();
  };

  const updateFixture = async (fixtureId: string, patch: Partial<Fixture>) => {
    const fixture = fixtures.find((item) => item.id === fixtureId);
    if (!fixture) throw new Error(`Fixture ${fixtureId} is not available in the loaded schedule.`);
    const tournamentId = fixture.tournamentId ?? tournament.id;
    if (!tournamentId) throw new Error('The fixture is not linked to a tournament.');

    if (
      patch.date !== undefined ||
      patch.time !== undefined ||
      patch.venue !== undefined ||
      patch.court !== undefined ||
      patch.stage !== undefined
    ) {
      let venue = venueRows.find((item) => item.name === (patch.venue ?? fixture.venue));
      if (!venue && patch.venue && patch.venue !== 'TBD') {
        const added = await addVenue({
          name: patch.venue,
          city: tournament.primaryVenueCity,
          courts: [patch.court && patch.court !== 'TBD' ? patch.court : 'Court 1'],
        });
        venue = venueRows.find((item) => item.id === added.id);
      }
      const court = venue?.courts.find((item) => item.label === (patch.court ?? fixture.court));
      if (patch.venue && patch.venue !== 'TBD' && !venue) {
        throw new Error(`Venue "${patch.venue}" could not be loaded after creation.`);
      }
      const data: FixtureScheduleRequest = {
        venue_id: venue?.id ?? null,
        court_id: court?.id ?? null,
        scheduled_date: patch.date === 'TBD' ? null : patch.date ?? fixture.date,
        start_time: patch.time === 'TBD' ? null : patch.time ?? fixture.time,
        stage: patch.stage ? toStage(patch.stage) : undefined,
      };
      await updateFixtureMutation.mutateAsync({ tournamentId, matchId: fixtureId, data });
    }

    if (patch.status && patch.status !== fixture.status) {
      if (patch.status === 'live') {
        await startMatchMutation.mutateAsync({ matchId: fixtureId });
      } else if (patch.status === 'completed') {
        await completeMatchMutation.mutateAsync({ matchId: fixtureId });
      } else {
        await updateMatchMutation.mutateAsync({
          matchId: fixtureId,
          data: { status: 'Scheduled' },
        });
      }
    }

    if (patch.officials) {
      const current = apiBody<{ officials: BackendOfficial[] }>(await listOfficials(fixtureId))?.officials ?? [];
      for (const [field, role] of Object.entries(officialRoles)) {
        const name = patch.officials[field as keyof Fixture['officials']].trim();
        const existing = current.find((official) => official.role === role);
        if (existing && name) {
          await updateOfficialMutation.mutateAsync({
            matchId: fixtureId,
            officialId: existing.id,
            data: { name, role },
          });
        } else if (existing) {
          await deleteOfficialMutation.mutateAsync({ matchId: fixtureId, officialId: existing.id });
        } else if (name) {
          await addOfficialMutation.mutateAsync({
            matchId: fixtureId,
            data: { name, role },
          });
        }
      }
    }
    await refreshTournamentData(tournamentId);
  };

  const addFixture = async (fixture: Fixture) => {
    const tournamentId = tournament.id || (authenticated ? persistedTournamentId.current : '');
    if (!tournamentId) throw new Error('Save the tournament before adding a match.');
    const homeTeamIndex = tournament.teamNames.findIndex((name) => name === fixture.teamA);
    const awayTeamIndex = tournament.teamNames.findIndex((name) => name === fixture.teamB);
    const homeTeam = tournament.teamIds[homeTeamIndex];
    const awayTeam = tournament.teamIds[awayTeamIndex];
    if (!homeTeam || !awayTeam) {
      throw new Error('Both fixture teams must be registered in the current tournament.');
    }
    let competitionId = tournament.competitionId;
    if (!competitionId) {
      const competitionResponse = await createCompetitionMutation.mutateAsync({
        data: {
          name: tournament.name,
          season_year: Number(tournament.startDate.slice(0, 4)) || new Date().getFullYear(),
          organizer: tournament.organizer,
        },
      });
      competitionId = apiBody<{ id: string }>(competitionResponse)?.id;
      if (!competitionId) throw new Error('The competition creation response was empty.');
      await updateTournamentMutation.mutateAsync({
        tournamentId,
        data: { competition_id: competitionId },
      });
    }
    const venue = venueRows.find((item) => item.name === fixture.venue);
    const court = venue?.courts.find((item) => item.label === fixture.court);
    if (!court) throw new Error('Select a configured venue court before adding this fixture.');
    const request: MatchCreate = {
      competition_id: competitionId,
      tournament_id: tournamentId,
      court_id: court.id,
      match_no: fixture.matchNo,
      category: tournament.category,
      age_group: apiAgeGroup(tournament.ageGroup),
      stage: toStage(fixture.stage),
      scheduled_date: fixture.date === 'TBD' ? null : fixture.date,
      start_time: fixture.time === 'TBD' ? null : fixture.time,
      status: 'Scheduled',
      home_team_id: homeTeam,
      away_team_id: awayTeam,
      rules_preset_id: tournament.rulesPresetId || null,
    };
    await createMatchMutation.mutateAsync({ data: request });
    await refreshTournamentData(tournamentId);
  };

  const selectedPreset =
    rulePresetRows.find((preset) => preset.id === tournament.rulesPresetId) ??
    rulePresetRows.find((preset) => preset.age_group === apiAgeGroup(tournament.ageGroup));
  const presetMeta = getAgeGroupPreset(tournament.ageGroup);
  const competitionHelper = useMemo(
    () =>
      buildCompetitionSetupHelper(
        tournament,
        fixtures,
        selectedPreset
          ? {
              ...presetMeta,
              id: selectedPreset.id,
              halfMinutes: selectedPreset.half_duration_min,
              intervalMinutes: selectedPreset.half_time_interval_min,
              timeoutsPerHalf: selectedPreset.timeouts_per_half,
              timeoutSeconds: selectedPreset.timeout_duration_sec,
              yellowCardMinutes: selectedPreset.yellow_card_suspension_min,
              foulsToSendOff: selectedPreset.personal_fouls_send_off,
              teamFoulPenaltyThreshold: selectedPreset.team_foul_penalty_threshold,
              timingLabel: `${selectedPreset.half_duration_min} · ${selectedPreset.half_time_interval_min} · ${selectedPreset.half_duration_min}`,
              note: selectedPreset.note ?? presetMeta.note,
            }
          : presetMeta,
      ),
    [tournament, fixtures, selectedPreset, presetMeta],
  );
  const queryError =
    tournamentsQuery.error ??
    tournamentDetailQuery.error ??
    fixturesQuery.error ??
    venuesQuery.error ??
    rulesQuery.error ??
    tournamentTeamsQuery.error;

  const value: TournamentContextValue = {
    tournament,
    fixtures,
    venues,
    competitionHelper,
    isLoading:
      tournamentsQuery.isLoading ||
      Boolean(tournament.id && (tournamentDetailQuery.isLoading || fixturesQuery.isLoading)),
    error: queryError ? (queryError instanceof Error ? queryError.message : 'Unable to load tournament data.') : null,
    saveTournamentSetup,
    generateFixtures,
    updateTournament,
    updateFixture,
    addFixture,
    addVenue,
    removeVenue,
  };

  return <TournamentContext.Provider value={value}>{children}</TournamentContext.Provider>;
}

export function useTournament() {
  const value = useContext(TournamentContext);
  if (!value) throw new Error('useTournament must be used inside TournamentProvider');
  return value;
}
