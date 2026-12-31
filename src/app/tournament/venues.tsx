import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AuthRequired } from '@/components/auth/auth-required';
import { StatusPill } from '@/components/auth/role-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { ModalSheet } from '@/components/ui/modal-sheet';
import { Notice } from '@/components/ui/notice';
import { PaginationControls } from '@/components/ui/pagination-controls';
import { PageHeading, SectionTitle, StatTile } from '@/components/ui/page-heading';
import { ScreenShell } from '@/components/ui/screen-shell';
import { getErrorMessage } from '@/api/client';
import { useAuth } from '@/context/auth-context';
import { usePagedItems } from '@/hooks/use-paged-items';
import { useTournament } from '@/context/tournament-context';
import { hasPermission } from '@/lib/auth-data';
import { countUnscheduledFixtures, isValidIsoDate } from '@/lib/tournament-data';

export default function TournamentVenuesScreen() {
  const { fixtureId } = useLocalSearchParams<{ fixtureId?: string }>();
  const { user } = useAuth();
  const {
    tournament,
    fixtures,
    venues,
    addVenue,
    removeVenue,
    updateFixture,
  } = useTournament();
  const fixturePage = usePagedItems(fixtures, { resetKey: tournament.id });

  const initialFixture = fixtureId ? fixtures.find((fixture) => fixture.id === fixtureId) : undefined;
  const [venueName, setVenueName] = useState('');
  const [venueCity, setVenueCity] = useState('');
  const [venueCourts, setVenueCourts] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(initialFixture?.id ?? null);
  const [scheduleDate, setScheduleDate] = useState(
    initialFixture && initialFixture.date !== 'TBD' ? initialFixture.date : '',
  );
  const [scheduleTime, setScheduleTime] = useState(
    initialFixture && initialFixture.time !== 'TBD' ? initialFixture.time : '',
  );
  const [scheduleVenue, setScheduleVenue] = useState(
    initialFixture && initialFixture.venue !== 'TBD'
      ? initialFixture.venue
      : tournament.primaryVenue || '',
  );
  const [scheduleCourt, setScheduleCourt] = useState(
    initialFixture && initialFixture.court !== 'TBD' ? initialFixture.court : '',
  );
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  if (!user) {
    return <AuthRequired title="Sign in for tournament venues and dates" />;
  }

  if (!hasPermission(user.role, 'tournament.manage')) {
    return (
      <ScreenShell tone="light" contentClassName="pb-16">
        <View className="gap-5">
          <PageHeading
            backHref="/dashboard"
            backLabel="Workspace"
            title="Venues & dates"
          />
          <Notice
            tone="warning"
            title="Tournament manager access required"
            message="Adding venues and scheduling fixture dates are available to match admins and the match handling committee."
          />
        </View>
      </ScreenShell>
    );
  }

  const unscheduled = fixtures.filter(
    (fixture) =>
      fixture.date === 'TBD' ||
      fixture.time === 'TBD' ||
      fixture.venue === 'TBD' ||
      fixture.court === 'TBD',
  );
  const totalCourts = venues.reduce((sum, venue) => sum + venue.courts.length, 0);
  const editingFixture = editingId
    ? (fixtures.find((fixture) => fixture.id === editingId) ?? null)
    : null;

  const submitVenue = async () => {
    if (!venueName.trim()) {
      setError('Enter a venue name.');
      setMessage(null);
      return;
    }
    const courts = venueCourts
      .split(',')
      .map((court) => court.trim())
      .filter(Boolean);
    try {
      const venue = await addVenue({ name: venueName, city: venueCity, courts });
      setVenueName('');
      setVenueCity('');
      setVenueCourts('');
      setError(null);
      setMessage(
        `${venue.name} is available for fixture scheduling${
          venue.courts.length ? ` (${venue.courts.join(', ')})` : ''
        }.`,
      );
    } catch (saveError) {
      setError(getErrorMessage(saveError, 'Could not add venue.'));
      setMessage(null);
    }
  };

  const openSchedule = (targetId: string) => {
    const fixture = fixtures.find((item) => item.id === targetId);
    if (!fixture) return;
    setEditingId(fixture.id);
    setScheduleDate(
      fixture.date !== 'TBD'
        ? fixture.date
        : tournament.startDate || '',
    );
    setScheduleTime(
      fixture.time !== 'TBD'
        ? fixture.time
        : tournament.slotTimes[0] || '',
    );
    setScheduleVenue(
      fixture.venue !== 'TBD'
        ? fixture.venue
        : venues[0]?.name || tournament.primaryVenue || '',
    );
    setScheduleCourt(
      fixture.court !== 'TBD'
        ? fixture.court
        : venues[0]?.courts[0] || 'Court 1',
    );
    setScheduleError(null);
  };

  const saveSchedule = async () => {
    if (!editingId) return;
    if (!scheduleDate.trim() || !isValidIsoDate(scheduleDate.trim())) {
      setScheduleError('Enter a fixture date in YYYY-MM-DD format.');
      return;
    }
    if (!scheduleTime.trim()) {
      setScheduleError('Enter a start time, for example 16:00.');
      return;
    }
    if (!scheduleVenue.trim()) {
      setScheduleError('Enter or select a venue.');
      return;
    }
    const court = scheduleCourt.trim() || venues.find((venue) => venue.name === scheduleVenue.trim())?.courts[0] || 'Court 1';
    try {
      await updateFixture(editingId, {
        date: scheduleDate.trim(),
        time: scheduleTime.trim(),
        venue: scheduleVenue.trim(),
        court,
      });
      const fixture = fixtures.find((item) => item.id === editingId);
      setMessage(
        `Match #${fixture?.matchNo ?? ''} scheduled for ${scheduleDate.trim()} at ${scheduleTime.trim()}, ${scheduleVenue.trim()} (${court}).`,
      );
      setEditingId(null);
      setScheduleError(null);
      setError(null);
    } catch (saveError) {
      setScheduleError(getErrorMessage(saveError, 'Could not schedule this match.'));
    }
  };

  return (
    <ScreenShell tone="light" contentClassName="pb-16">
      <View className="gap-5">
        <PageHeading
          backHref="/tournament/setup"
          backLabel="Tournament setup"
          eyebrow={tournament.name}
          title="Venues & dates"
          subtitle="Add tournament venues and courts now, then assign dates, times and venues to generated fixtures whenever they are confirmed."
          actions={
            <>
              <Button label="Tournament setup" onPress={() => router.push('/tournament/setup' as never)} />
              <Button
                label="Match operations"
                variant="primary"
                onPress={() => router.push('/match-admin')}
              />
            </>
          }
        />

        {error ? <Notice tone="danger" title="Venue details" message={error} /> : null}
        {message ? <Notice tone="success" title="Venues & dates updated" message={message} /> : null}

        <View className="flex-row flex-wrap gap-3">
          <StatTile label="Venues" value={String(venues.length)} hint={`${totalCourts} courts available`} tone="accent" />
          <StatTile label="Fixtures" value={String(fixtures.length)} hint={tournament.name} />
          <StatTile label="Scheduled" value={String(fixtures.length - unscheduled.length)} tone="success" />
          <StatTile
            label="Awaiting date / venue"
            value={String(countUnscheduledFixtures(fixtures))}
            hint="Can be scheduled later"
            tone={unscheduled.length ? 'warning' : 'default'}
          />
        </View>

        <Card className="gap-4">
          <SectionTitle
            title="Add a venue"
            subtitle="Venues added here are selectable when scheduling fixtures."
          />
          <View className="flex-col gap-4 md:flex-row">
            <Field
              className="flex-[2]"
              label="Venue name"
              value={venueName}
              onChangeText={setVenueName}
              placeholder="e.g. Balewadi Indoor Arena"
              required
            />
            <Field
              className="flex-1"
              label="City"
              value={venueCity}
              onChangeText={setVenueCity}
              placeholder="Pune"
            />
          </View>
          <Field
            label="Courts"
            value={venueCourts}
            onChangeText={setVenueCourts}
            placeholder="Court 1, Court 2"
            hint="Comma-separated court names."
          />
          <View className="flex-row justify-end">
            <Button label="+ Add venue" variant="primary" onPress={submitVenue} />
          </View>
        </Card>

        <View className="gap-3">
          <SectionTitle
            title="Tournament venues"
            subtitle={`${venues.length} ${venues.length === 1 ? 'venue' : 'venues'} configured`}
          />
          {!venues.length ? (
            <Notice tone="info" message="No venues added yet. Add the first venue above." />
          ) : (
            <View className="flex-row flex-wrap gap-3">
              {venues.map((venue) => (
                <Card key={venue.id} className="min-w-[300px] flex-1 gap-3">
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="flex-1 gap-1">
                      <Text className="text-[15px] font-semibold text-foreground">
                        {venue.name}
                      </Text>
                      <Text className="text-xs text-foreground-muted">
                        {venue.city || 'City not specified'}
                      </Text>
                    </View>
                    <Button
                      label="Remove"
                      variant="ghost"
                      className="h-8 px-3"
                      onPress={async () => {
                        try {
                          await removeVenue(venue.id);
                          setMessage(`${venue.name} removed from tournament venues.`);
                          setError(null);
                        } catch (removeError) {
                          setError(getErrorMessage(removeError, 'Could not remove venue.'));
                        }
                      }}
                    />
                  </View>
                  <View className="flex-row flex-wrap gap-2 border-t border-border pt-3">
                    {venue.courts.map((court) => (
                      <Pressable
                        key={court}
                        onPress={() => {
                          setScheduleVenue(venue.name);
                          setScheduleCourt(court);
                        }}
                        className="rounded-lg border border-border bg-surface-alt px-2.5 py-1.5"
                      >
                        <Text className="text-xs font-medium text-foreground-secondary">
                          {court}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </Card>
              ))}
            </View>
          )}
        </View>

        <View className="gap-3">
          <SectionTitle
            title="Fixture scheduling"
            subtitle="Fixtures generated as TBD can be placed on a date and venue now or later."
          />
          {!fixtures.length ? (
            <Notice
              tone="info"
              title="No fixtures generated"
              message="Configure a format and generate fixtures from Tournament setup first."
            />
          ) : (
            <View className="flex-row flex-wrap gap-3">
              {fixturePage.pageItems.map((fixture) => {
                const needsDate = fixture.date === 'TBD' || fixture.time === 'TBD';
                const needsVenue = fixture.venue === 'TBD' || fixture.court === 'TBD';
                return (
                  <Card key={fixture.id} className="min-w-[320px] flex-1 gap-3">
                    <View className="flex-row flex-wrap items-start justify-between gap-2">
                      <View className="flex-1 gap-1">
                        <Text className="text-[11px] font-semibold uppercase tracking-[1px] text-foreground-muted">
                          Match #{fixture.matchNo} · {fixture.stage}
                        </Text>
                        <Text className="text-[15px] font-semibold text-foreground">
                          {fixture.teamA} vs {fixture.teamB}
                        </Text>
                      </View>
                      <StatusPill
                        label={needsDate || needsVenue ? 'Needs scheduling' : 'Scheduled'}
                        className={
                          needsDate || needsVenue
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        }
                      />
                    </View>
                    <View className="rounded-lg border border-border bg-surface-alt/50 p-3">
                      <Text className="text-xs text-foreground-secondary">
                        Date: {fixture.date === 'TBD' ? 'To be announced' : fixture.date} · Time:{' '}
                        {fixture.time === 'TBD' ? 'To be announced' : fixture.time}
                      </Text>
                      <Text className="mt-1 text-xs text-foreground-secondary">
                        Venue: {fixture.venue === 'TBD' ? 'To be announced' : fixture.venue}
                        {fixture.court !== 'TBD' ? ` · ${fixture.court}` : ''}
                      </Text>
                    </View>
                    <View className="flex-row flex-wrap gap-2 border-t border-border pt-3">
                      <Button
                        label={needsDate || needsVenue ? 'Set date & venue' : 'Edit date & venue'}
                        className="h-9"
                        onPress={() => openSchedule(fixture.id)}
                      />
                      {fixture.date !== 'TBD' ? (
                        <Button
                          label="Clear slot"
                          variant="ghost"
                          className="h-9"
                          onPress={() => {
                            updateFixture(fixture.id, {
                              date: 'TBD',
                              time: 'TBD',
                              venue: 'TBD',
                              court: 'TBD',
                            });
                            setMessage(
                              `Match #${fixture.matchNo} moved back to awaiting scheduling.`,
                            );
                          }}
                        />
                      ) : null}
                    </View>
                  </Card>
                );
              })}
            </View>
          )}
          <PaginationControls
            page={fixturePage.page}
            pageSize={fixturePage.pageSize}
            totalItems={fixturePage.totalItems}
            totalPages={fixturePage.totalPages}
            onPageChange={fixturePage.setPage}
          />
        </View>
      </View>

      <ModalSheet
        visible={Boolean(editingFixture)}
        onClose={() => setEditingId(null)}
        title="Set fixture date & venue"
        subtitle={`Match #${editingFixture?.matchNo} · ${editingFixture?.teamA} vs ${editingFixture?.teamB}`}
        actions={
          <>
            <Button label="Cancel" onPress={() => setEditingId(null)} />
            <Button label="Save schedule" variant="primary" onPress={saveSchedule} />
          </>
        }
      >
        {scheduleError ? <Notice tone="danger" message={scheduleError} /> : null}

        <View className="flex-col gap-4 md:flex-row">
          <Field
            className="flex-1"
            label="Date"
            value={scheduleDate}
            onChangeText={setScheduleDate}
            placeholder="YYYY-MM-DD"
            required
          />
          <Field
            className="flex-1"
            label="Start time"
            value={scheduleTime}
            onChangeText={setScheduleTime}
            placeholder="16:00"
            required
          />
        </View>

        <Field
          label="Venue"
          value={scheduleVenue}
          onChangeText={setScheduleVenue}
          placeholder="Venue name"
          required
        />

        {venues.length ? (
          <View className="gap-2">
            <Text className="text-[13px] font-medium text-foreground">Saved venues</Text>
            <View className="flex-row flex-wrap gap-2">
              {venues.map((venue) => (
                <Pressable
                  key={venue.id}
                  onPress={() => {
                    setScheduleVenue(venue.name);
                    if (venue.courts[0]) setScheduleCourt(venue.courts[0]);
                  }}
                  className={`rounded-lg border px-3 py-2 ${
                    scheduleVenue === venue.name
                      ? 'border-accent bg-accent-soft'
                      : 'border-border bg-surface'
                  }`}
                >
                  <Text
                    className={`text-[12px] font-medium ${
                      scheduleVenue === venue.name
                        ? 'text-accent-text'
                        : 'text-foreground-secondary'
                    }`}
                  >
                    {venue.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        <Field
          label="Court"
          value={scheduleCourt}
          onChangeText={setScheduleCourt}
          placeholder="Court 1"
        />
      </ModalSheet>
    </ScreenShell>
  );
}
