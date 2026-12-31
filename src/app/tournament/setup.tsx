import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AuthRequired } from '@/components/auth/auth-required';
import { StatusPill } from '@/components/auth/role-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { PaginationControls } from '@/components/ui/pagination-controls';
import { PageHeading, SectionTitle, StatTile } from '@/components/ui/page-heading';
import { ScreenShell } from '@/components/ui/screen-shell';
import { useAuth } from '@/context/auth-context';
import { usePagedItems } from '@/hooks/use-paged-items';
import { useTournament } from '@/context/tournament-context';
import { getErrorMessage } from '@/api/client';
import {
  TEAM_STATUS_META,
  hasPermission,
  type Fixture,
} from '@/lib/auth-data';
import {
  AGE_GROUP_PRESETS,
  TOURNAMENT_FORMAT_META,
  TOURNAMENT_TEMPLATES,
  buildTournamentInfo,
  countUnscheduledFixtures,
  getAgeGroupPreset,
  isValidIsoDate,
  type AgeGroupPreset,
  type TournamentFormat,
  type TournamentTemplate,
} from '@/lib/tournament-data';

function ChoicePill({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`rounded-lg border px-3 py-2 ${
        selected ? 'border-accent bg-accent-soft' : 'border-border bg-surface'
      }`}
    >
      <Text
        className={`text-[13px] font-medium ${
          selected ? 'text-accent-text' : 'text-foreground-secondary'
        }`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export default function TournamentSetupScreen() {
  const { user, teams } = useAuth();
  const { tournament, fixtures, saveTournamentSetup, generateFixtures } = useTournament();

  const initialTeamIds = tournament.teamIds.filter((teamId) =>
    teams.some((team) => team.id === teamId),
  );

  const [name, setName] = useState(tournament.name);
  const [category, setCategory] = useState<'Men' | 'Women'>(tournament.category);
  const [ageGroup, setAgeGroup] = useState(tournament.ageGroup);
  const [format, setFormat] = useState<TournamentFormat>(tournament.format);
  const [startDate, setStartDate] = useState(tournament.startDate);
  const [endDate, setEndDate] = useState(tournament.endDate);
  const [organizer, setOrganizer] = useState(tournament.organizer);
  const [primaryVenue, setPrimaryVenue] = useState(tournament.primaryVenue);
  const [primaryVenueCity, setPrimaryVenueCity] = useState(tournament.primaryVenueCity);
  const [courtCount, setCourtCount] = useState(String(tournament.courtCount));
  const [slotTimesText, setSlotTimesText] = useState(tournament.slotTimes.join(', '));
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>(
    initialTeamIds.length ? initialTeamIds : teams.map((team) => team.id),
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [randomize, setRandomize] = useState(true);
  const [draftFixtures, setDraftFixtures] = useState<Fixture[]>(fixtures);
  const [previewSignature, setPreviewSignature] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const teamPage = usePagedItems(teams, { resetKey: tournament.id });

  useEffect(() => {
    if (!tournament.id) return;
    setName(tournament.name);
    setCategory(tournament.category);
    setAgeGroup(tournament.ageGroup);
    setFormat(tournament.format);
    setStartDate(tournament.startDate);
    setEndDate(tournament.endDate);
    setOrganizer(tournament.organizer);
    setPrimaryVenue(tournament.primaryVenue);
    setPrimaryVenueCity(tournament.primaryVenueCity);
    setCourtCount(String(tournament.courtCount));
    setSlotTimesText(tournament.slotTimes.join(', '));
    setSelectedTeamIds(tournament.teamIds);
  }, [tournament.id]);

  useEffect(() => {
    setDraftFixtures(fixtures);
  }, [fixtures]);

  if (!user) {
    return <AuthRequired title="Sign in to configure a tournament" />;
  }

  if (!hasPermission(user.role, 'tournament.manage')) {
    return (
      <ScreenShell tone="light" contentClassName="pb-16">
        <View className="gap-5">
          <PageHeading
            backHref="/dashboard"
            backLabel="Workspace"
            title="Tournament setup"
          />
          <Notice
            tone="warning"
            title="Tournament manager access required"
            message="Tournament setup, random fixture generation and venue planning are available to match admins and the match handling committee."
          />
        </View>
      </ScreenShell>
    );
  }

  const agePreset = getAgeGroupPreset(ageGroup);
  const slotTimes = slotTimesText
    .split(',')
    .map((slot) => slot.trim())
    .filter(Boolean);
  const selectedTeamNames = selectedTeamIds
    .map((teamId) => teams.find((team) => team.id === teamId)?.name)
    .filter((teamName): teamName is string => Boolean(teamName));
  const signature = JSON.stringify({
    name: name.trim(),
    category,
    ageGroup,
    format,
    startDate: startDate.trim(),
    endDate: endDate.trim(),
    organizer: organizer.trim(),
    primaryVenue: primaryVenue.trim(),
    primaryVenueCity: primaryVenueCity.trim(),
    courtCount: Number(courtCount) || 0,
    slotTimes,
    selectedTeamIds,
    randomize,
  });
  const unscheduled = countUnscheduledFixtures(draftFixtures);

  const validate = (): string | null => {
    if (!name.trim()) return 'Enter a tournament or competition name.';
    if (selectedTeamNames.length < 2) return 'Select at least two teams for the tournament.';
    const parsedCourtCount = Number(courtCount);
    if (!Number.isInteger(parsedCourtCount) || parsedCourtCount < 1) {
      return 'Court count must be a whole number of at least 1.';
    }
    if (startDate.trim() && !isValidIsoDate(startDate.trim())) {
      return 'Start date must use YYYY-MM-DD format, or leave it blank to add dates later.';
    }
    if (endDate.trim() && !isValidIsoDate(endDate.trim())) {
      return 'End date must use YYYY-MM-DD format, or leave it blank.';
    }
    if (
      startDate.trim() &&
      endDate.trim() &&
      isValidIsoDate(startDate.trim()) &&
      isValidIsoDate(endDate.trim()) &&
      endDate.trim() < startDate.trim()
    ) {
      return 'End date cannot be before the start date.';
    }
    return null;
  };

  const makeTournamentInfo = () => buildTournamentInfo({
    id: tournament.id,
    name,
    category,
    ageGroup,
    format,
    startDate: startDate.trim(),
    endDate: endDate.trim(),
    organizer,
    primaryVenue,
    primaryVenueCity,
    courtCount: Number(courtCount) || 1,
    slotTimes,
    teamIds: selectedTeamIds,
    teams,
  });

  const generatePreview = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      setMessage(null);
      return;
    }
    try {
      const generated = await generateFixtures(makeTournamentInfo(), randomize);
      if (!generated.length) {
        setError('The backend did not generate any fixtures for the selected teams and format.');
        return;
      }
      setDraftFixtures(generated);
      setPreviewSignature(signature);
      setError(null);
      setMessage(
        `Generated ${generated.length} ${format === 'round_robin' ? 'league' : 'tournament'} ${
          generated.length === 1 ? 'fixture' : 'fixtures'
        } with random pairings. ${
          countUnscheduledFixtures(generated)
            ? 'Dates and venues left as TBD can be added later.'
            : 'Each fixture has a provisional slot.'
        }`,
      );
    } catch (generationError) {
      setError(getErrorMessage(generationError, 'Could not generate fixtures.'));
      setMessage(null);
    }
  };

  const saveSetup = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      setMessage(null);
      return;
    }
    try {
      const info = makeTournamentInfo();
      const generated =
        previewSignature === signature && draftFixtures.length
          ? draftFixtures
          : await generateFixtures(info, randomize);
      await saveTournamentSetup(info);
      setDraftFixtures(generated);
      setPreviewSignature(signature);
      setSelectedTemplateId(null);
      setError(null);
      setMessage(
        `${info.name} is saved with ${generated.length} fixtures. Match setup now uses these competition defaults, and venues and dates can be added from the venues desk.`,
      );
    } catch (saveError) {
      setError(getErrorMessage(saveError, 'Could not save tournament setup.'));
      setMessage(null);
    }
  };

  const applyTemplate = (template: TournamentTemplate) => {
    setSelectedTemplateId(template.id);
    setCategory(template.category);
    setAgeGroup(template.ageGroup);
    setFormat(template.format);
    setCourtCount(String(template.courtCount));
    setSlotTimesText(template.slotTimes.join(', '));
    setMessage(
      `Applied ${template.label} helper: ${TOURNAMENT_FORMAT_META[template.format].label}, ${template.ageGroup}.`,
    );
    setError(null);
  };

  const applyAgePreset = (preset: AgeGroupPreset) => {
    setAgeGroup(preset.ageGroup);
    setError(null);
  };

  const toggleTeam = (teamId: string) => {
    setSelectedTeamIds((current) =>
      current.includes(teamId)
        ? current.filter((id) => id !== teamId)
        : [...current, teamId],
    );
    setPreviewSignature(null);
  };

  return (
    <ScreenShell tone="light" contentClassName="pb-16">
      <View className="gap-5">
        <PageHeading
          backHref="/dashboard"
          backLabel="Workspace"
          eyebrow="Tournament manager"
          title="Tournament setup"
          subtitle="Set the competition format, pick teams and generate a random fixture sheet. Dates and venues can stay TBD and be added later."
          actions={
            <>
              <Button label="Venues & dates" onPress={() => router.push('/tournament/venues' as never)} />
              <Button
                label="Match operations"
                variant="primary"
                onPress={() => router.push('/match-admin')}
              />
            </>
          }
        />

        {error ? <Notice tone="danger" title="Check tournament setup" message={error} /> : null}
        {message ? <Notice tone="success" title="Tournament setup" message={message} /> : null}

        <View className="flex-row flex-wrap gap-3">
          <StatTile
            label="Active tournament"
            value={tournament.name === name.trim() ? 'Saved' : 'Draft changes'}
            hint={tournament.name}
            tone="accent"
          />
          <StatTile
            label="Teams selected"
            value={String(selectedTeamNames.length)}
            hint={`${teams.length} registered teams`}
          />
          <StatTile
            label="Format"
            value={TOURNAMENT_FORMAT_META[format].shortLabel}
            hint={TOURNAMENT_FORMAT_META[format].matchRule}
            tone="success"
          />
          <StatTile
            label="Fixtures"
            value={String(draftFixtures.length)}
            hint={`${unscheduled} awaiting date / venue`}
            tone={unscheduled ? 'warning' : 'default'}
          />
        </View>

        <Card className="gap-4">
          <SectionTitle
            title="Competition setup helper"
            subtitle="Start from a ready-made template. Everything remains editable below."
          />
          <View className="flex-row flex-wrap gap-3">
            {TOURNAMENT_TEMPLATES.map((template) => {
              const selected = selectedTemplateId === template.id;
              return (
                <Pressable
                  key={template.id}
                  onPress={() => applyTemplate(template)}
                  className={`min-w-[230px] flex-1 gap-2 rounded-xl border p-4 ${
                    selected ? 'border-accent bg-accent-soft' : 'border-border bg-surface-alt/40'
                  }`}
                >
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-[14px] font-semibold text-foreground">
                      {template.label}
                    </Text>
                    <Text
                      className={`text-[10px] font-semibold uppercase tracking-[1px] ${
                        selected ? 'text-accent-text' : 'text-foreground-muted'
                      }`}
                    >
                      {TOURNAMENT_FORMAT_META[template.format].shortLabel}
                    </Text>
                  </View>
                  <Text className="text-xs leading-5 text-foreground-secondary">
                    {template.description}
                  </Text>
                  <Text className="text-[11px] text-foreground-muted">
                    {template.category} · {template.ageGroup}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="gap-2 border-t border-border pt-4">
            <Text className="text-[13px] font-medium text-foreground">
              Age-group timing preset
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {AGE_GROUP_PRESETS.map((preset) => (
                <ChoicePill
                  key={preset.id}
                  label={`${preset.label} · ${preset.timingLabel}`}
                  selected={preset.id === agePreset.id}
                  onPress={() => applyAgePreset(preset)}
                />
              ))}
            </View>
            <Text className="text-xs leading-5 text-foreground-muted">
              Match setup will pre-fill {agePreset.label.toLowerCase()} timing: half{' '}
              {agePreset.halfMinutes} min, interval {agePreset.intervalMinutes} min,{' '}
              {agePreset.timeoutsPerHalf} time-out{agePreset.timeoutsPerHalf === 1 ? '' : 's'} per
              half.
            </Text>
          </View>
        </Card>

        <Card className="gap-4">
          <SectionTitle
            title="Tournament details"
            subtitle="These values become the defaults for every match setup screen."
          />
          <Field
            label="Tournament / competition name"
            value={name}
            onChangeText={setName}
            placeholder="National Roll Ball Championship 2026"
            required
          />
          <View className="flex-col gap-4 md:flex-row">
            <Field
              className="flex-1"
              label="Organizer"
              value={organizer}
              onChangeText={setOrganizer}
              placeholder="Match Handling Committee"
            />
            <Field
              className="flex-1"
              label="Age group"
              value={ageGroup}
              onChangeText={setAgeGroup}
              placeholder="Senior (Above 17)"
            />
            <View className="gap-1.5 md:w-[180px]">
              <Text className="text-[13px] font-medium text-foreground">Category</Text>
              <View className="flex-row gap-2">
                <ChoicePill
                  label="Men"
                  selected={category === 'Men'}
                  onPress={() => setCategory('Men')}
                />
                <ChoicePill
                  label="Women"
                  selected={category === 'Women'}
                  onPress={() => setCategory('Women')}
                />
              </View>
            </View>
          </View>

          <View className="gap-2">
            <Text className="text-[13px] font-medium text-foreground">Format & random pairing</Text>
            <View className="flex-row flex-wrap gap-3">
              {(Object.keys(TOURNAMENT_FORMAT_META) as TournamentFormat[]).map((key) => {
                const meta = TOURNAMENT_FORMAT_META[key];
                const selected = format === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => {
                      setFormat(key);
                      setPreviewSignature(null);
                    }}
                    className={`min-w-[230px] flex-1 gap-2 rounded-xl border p-4 ${
                      selected ? 'border-accent bg-accent-soft' : 'border-border bg-surface'
                    }`}
                  >
                    <View className="flex-row items-center justify-between gap-2">
                      <Text className="text-[13px] font-semibold text-foreground">
                        {meta.label}
                      </Text>
                      <View
                        className={`h-4 w-4 rounded-full border-2 ${
                          selected ? 'border-accent bg-accent' : 'border-border-strong'
                        }`}
                      />
                    </View>
                    <Text className="text-xs leading-5 text-foreground-secondary">
                      {meta.description}
                    </Text>
                    <Text className="text-[11px] text-foreground-muted">{meta.matchRule}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View className="flex-col gap-4 md:flex-row">
            <Field
              className="flex-1"
              label="Start date (optional)"
              value={startDate}
              onChangeText={setStartDate}
              placeholder="YYYY-MM-DD — leave blank for TBD"
              hint="Leave blank to let the tournament manager add dates later."
            />
            <Field
              className="flex-1"
              label="End date (optional)"
              value={endDate}
              onChangeText={setEndDate}
              placeholder="YYYY-MM-DD"
            />
          </View>

          <View className="flex-col gap-4 md:flex-row">
            <Field
              className="flex-[2]"
              label="Primary venue (optional)"
              value={primaryVenue}
              onChangeText={setPrimaryVenue}
              placeholder="Leave blank to add venues later"
            />
            <Field
              className="flex-1"
              label="Venue city"
              value={primaryVenueCity}
              onChangeText={setPrimaryVenueCity}
              placeholder="Pune"
            />
            <Field
              className="w-full md:w-[120px]"
              label="Courts"
              value={courtCount}
              onChangeText={setCourtCount}
              keyboardType="number-pad"
              maxLength={2}
            />
          </View>

          <Field
            label="Daily start times"
            value={slotTimesText}
            onChangeText={setSlotTimesText}
            placeholder="10:00, 12:00, 16:00, 18:30"
            hint="Comma-separated. Used only when a start date is provided; otherwise times stay TBD."
          />
        </Card>

        <Card className="gap-4">
          <SectionTitle
            title="Teams"
            subtitle={`${selectedTeamNames.length} selected from ${teams.length} registered teams`}
            action={
              <View className="flex-row flex-wrap gap-2">
                <Button
                  label="Select all"
                  className="h-8 px-3"
                  onPress={() => {
                    setSelectedTeamIds(teams.map((team) => team.id));
                    setPreviewSignature(null);
                  }}
                />
                <Button
                  label="Clear"
                  variant="ghost"
                  className="h-8 px-3"
                  onPress={() => {
                    setSelectedTeamIds([]);
                    setPreviewSignature(null);
                  }}
                />
              </View>
            }
          />
          <View className="flex-row flex-wrap gap-3">
            {teamPage.pageItems.map((team) => {
              const selected = selectedTeamIds.includes(team.id);
              const statusMeta = TEAM_STATUS_META[team.status];
              return (
                <Pressable
                  key={team.id}
                  onPress={() => toggleTeam(team.id)}
                  className={`min-w-[280px] flex-1 flex-row items-start gap-3 rounded-xl border p-3 ${
                    selected ? 'border-accent bg-accent-soft/60' : 'border-border bg-surface'
                  }`}
                >
                  <View
                    className={`mt-0.5 h-5 w-5 items-center justify-center rounded border ${
                      selected ? 'border-accent bg-accent' : 'border-border-strong bg-surface'
                    }`}
                  >
                    {selected ? <Text className="text-[11px] font-bold text-white">✓</Text> : null}
                  </View>
                  <View className="flex-1 gap-1">
                    <View className="flex-row flex-wrap items-center gap-2">
                      <Text className="text-[13px] font-semibold text-foreground">
                        {team.name}
                      </Text>
                      <StatusPill label={statusMeta.label} className={statusMeta.className} />
                    </View>
                    <Text className="text-xs text-foreground-muted">
                      {team.shortCode} · {team.city}, {team.state} · {team.category} ·{' '}
                      {team.ageGroup}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <PaginationControls
            page={teamPage.page}
            pageSize={teamPage.pageSize}
            totalItems={teamPage.totalItems}
            totalPages={teamPage.totalPages}
            onPageChange={teamPage.setPage}
          />
        </Card>

        <Card className="gap-4">
          <SectionTitle
            title="Random match setup"
            subtitle="Generate a fresh fixture sheet. Re-run to reshuffle all pairings and match numbers."
          />
          <View className="flex-row flex-wrap items-center gap-3">
            <Pressable
              onPress={() => setRandomize((current) => !current)}
              className="flex-row items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2.5"
            >
              <View
                className={`h-5 w-5 items-center justify-center rounded border ${
                  randomize ? 'border-accent bg-accent' : 'border-border-strong bg-surface'
                }`}
              >
                {randomize ? <Text className="text-[11px] font-bold text-white">✓</Text> : null}
              </View>
              <Text className="text-[13px] font-medium text-foreground">
                Shuffle team order and pairings randomly
              </Text>
            </Pressable>
            <Text className="text-xs text-foreground-muted">
              {TOURNAMENT_FORMAT_META[format].matchRule}
            </Text>
          </View>
          <View className="flex-row flex-wrap gap-2">
            <Button
              label="Generate random fixtures"
              onPress={generatePreview}
            />
            <Button
              label="Save tournament setup"
              variant="primary"
              onPress={saveSetup}
            />
            <Button
              label="Venues & dates desk"
              variant="ghost"
              onPress={() => router.push('/tournament/venues' as never)}
            />
          </View>
        </Card>

        <Card className="gap-4">
          <SectionTitle
            title="Fixture sheet preview"
            subtitle={`${draftFixtures.length} fixtures · ${unscheduled} awaiting date or venue`}
            action={
              unscheduled ? (
                <Button
                  label="Add venues & dates"
                  onPress={() => router.push('/tournament/venues' as never)}
                />
              ) : null
            }
          />
          {!draftFixtures.length ? (
            <View className="items-center rounded-xl border border-dashed border-border-strong bg-surface px-4 py-8">
              <Text className="text-[13px] text-foreground-muted">
                Generate fixtures to see the tournament schedule preview.
              </Text>
            </View>
          ) : (
            <View className="flex-row flex-wrap gap-3">
              {draftFixtures.map((fixture) => (
                <View
                  key={fixture.id}
                  className="min-w-[290px] flex-1 gap-2 rounded-xl border border-border bg-surface-alt/40 p-3.5"
                >
                  <View className="flex-row flex-wrap items-center justify-between gap-2">
                    <Text className="text-[11px] font-semibold uppercase tracking-[1px] text-foreground-muted">
                      Match #{fixture.matchNo} · {fixture.stage}
                    </Text>
                    <View className="rounded-full border border-border bg-surface px-2 py-0.5">
                      <Text className="text-[10px] font-semibold text-foreground-secondary">
                        {fixture.status}
                      </Text>
                    </View>
                  </View>
                  <Text className="text-[14px] font-semibold text-foreground">
                    {fixture.teamA} vs {fixture.teamB}
                  </Text>
                  <Text className="text-xs text-foreground-secondary">
                    {fixture.date === 'TBD' ? 'Date TBD' : fixture.date} ·{' '}
                    {fixture.time === 'TBD' ? 'Time TBD' : fixture.time}
                  </Text>
                  <Text className="text-xs text-foreground-muted">
                    {fixture.venue === 'TBD' ? 'Venue TBD' : fixture.venue}
                    {fixture.court !== 'TBD' ? ` · ${fixture.court}` : ''}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </Card>
      </View>
    </ScreenShell>
  );
}
