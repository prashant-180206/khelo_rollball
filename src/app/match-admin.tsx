import { router } from 'expo-router';
import { Modal, ScrollView, Text, View } from 'react-native';
import { useState } from 'react';

import { AuthRequired } from '@/components/auth/auth-required';
import { StatusPill } from '@/components/auth/role-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { PageHeading, SectionTitle, StatTile } from '@/components/ui/page-heading';
import { ScreenShell } from '@/components/ui/screen-shell';
import { useAuth } from '@/context/auth-context';
import { useTournament } from '@/context/tournament-context';
import {
  hasPermission,
  type Fixture,
} from '@/lib/auth-data';

const FIXTURE_STATUS_META: Record<Fixture['status'], { label: string; className: string }> = {
  scheduled: { label: 'Scheduled', className: 'border-blue-200 bg-blue-50 text-blue-700' },
  live: { label: 'Live', className: 'border-amber-200 bg-amber-50 text-amber-800' },
  completed: { label: 'Completed', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
};

function OfficialRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between gap-3 border-b border-border py-2 last:border-b-0">
      <Text className="text-xs text-foreground-muted">{label}</Text>
      <Text
        className={`text-xs font-medium ${value ? 'text-foreground' : 'text-amber-700'}`}
      >
        {value || 'Not assigned'}
      </Text>
    </View>
  );
}

export default function MatchAdminScreen() {
  const { user, teams } = useAuth();
  const { tournament, fixtures, updateFixture, addFixture } = useTournament();
  const [notice, setNotice] = useState<string | null>(null);
  const [assigning, setAssigning] = useState<Fixture | null>(null);
  const [referee1, setReferee1] = useState('');
  const [referee2, setReferee2] = useState('');
  const [timekeeper, setTimekeeper] = useState('');
  const [scorer, setScorer] = useState('');

  const [newOpen, setNewOpen] = useState(false);
  const [newMatchNo, setNewMatchNo] = useState('');
  const [newStage, setNewStage] = useState('Semi-final');
  const [newTeamA, setNewTeamA] = useState(teams[0]?.name ?? '');
  const [newTeamB, setNewTeamB] = useState(teams[1]?.name ?? '');
  const [newDate, setNewDate] = useState('2026-12-31');
  const [newTime, setNewTime] = useState('16:00');
  const [newVenue, setNewVenue] = useState('');
  const [newCourt, setNewCourt] = useState('Court 1');
  const [newError, setNewError] = useState<string | null>(null);

  if (!user) {
    return <AuthRequired title="Sign in for match operations" />;
  }

  const canSchedule = hasPermission(user.role, 'match.schedule');
  const canAssign = hasPermission(user.role, 'official.assign');

  if (!canSchedule && !canAssign) {
    return (
      <ScreenShell tone="light" contentClassName="pb-16">
        <View className="gap-5">
          <PageHeading
            backHref="/dashboard"
            backLabel="Workspace"
            title="Match operations"
          />
          <Notice
            tone="warning"
            title="Match admin access required"
            message="Match scheduling and official assignment are available to match admins and the match handling committee."
          />
        </View>
      </ScreenShell>
    );
  }

  const openAssign = (fixture: Fixture) => {
    setAssigning(fixture);
    setReferee1(fixture.officials.referee1);
    setReferee2(fixture.officials.referee2);
    setTimekeeper(fixture.officials.timekeeper);
    setScorer(fixture.officials.scorer);
  };

  const saveOfficials = () => {
    if (!assigning) return;
    updateFixture(assigning.id, {
      officials: { referee1, referee2, timekeeper, scorer },
    });
    setNotice(`Officials updated for Match #${assigning.matchNo}.`);
    setAssigning(null);
  };

  const advanceStatus = (fixture: Fixture) => {
    const nextStatus: Fixture['status'] =
      fixture.status === 'scheduled' ? 'live' : fixture.status === 'live' ? 'completed' : 'scheduled';
    updateFixture(fixture.id, { status: nextStatus });
    setNotice(
      `Match #${fixture.matchNo} marked ${FIXTURE_STATUS_META[nextStatus].label.toLowerCase()}.`,
    );
  };

  const openNewFixture = () => {
    const highestMatchNo = fixtures.reduce(
      (highest, fixture) => Math.max(highest, Number(fixture.matchNo) || 0),
      0,
    );
    setNewMatchNo(String(highestMatchNo + 1));
    setNewStage('Semi-final');
    setNewTeamA(teams[0]?.name ?? '');
    setNewTeamB(teams[1]?.name ?? '');
    setNewDate('2026-12-31');
    setNewTime('16:00');
    setNewVenue('Shree Shiv Chhatrapati Sports Complex');
    setNewCourt('Court 1');
    setNewError(null);
    setNewOpen(true);
  };

  const createFixture = () => {
    if (!newMatchNo.trim() || !newTeamA.trim() || !newTeamB.trim()) {
      setNewError('Match number, Team A and Team B are required.');
      return;
    }
    if (newTeamA.trim().toLowerCase() === newTeamB.trim().toLowerCase()) {
      setNewError('Team A and Team B must be different teams.');
      return;
    }
    if (!newDate.trim() || !newTime.trim() || !newVenue.trim()) {
      setNewError('Date, time and venue are required.');
      return;
    }
    const fixture: Fixture = {
      id: `fixture-${Date.now()}`,
      matchNo: newMatchNo.trim(),
      stage: newStage.trim() || 'Group',
      teamA: newTeamA.trim(),
      teamB: newTeamB.trim(),
      date: newDate.trim(),
      time: newTime.trim(),
      venue: newVenue.trim(),
      court: newCourt.trim() || 'Court 1',
      officials: { referee1: '', referee2: '', timekeeper: '', scorer: '' },
      status: 'scheduled',
      tournamentId: tournament.id,
    };
    addFixture(fixture);
    setNotice(`Fixture #${fixture.matchNo} scheduled: ${fixture.teamA} vs ${fixture.teamB}.`);
    setNewOpen(false);
  };

  const upcoming = fixtures.filter((fixture) => fixture.status === 'scheduled').length;
  const live = fixtures.filter((fixture) => fixture.status === 'live').length;
  const completed = fixtures.filter((fixture) => fixture.status === 'completed').length;
  const missingOfficials = fixtures.filter(
    (fixture) =>
      fixture.status === 'scheduled' &&
      (!fixture.officials.referee1 ||
        !fixture.officials.referee2 ||
        !fixture.officials.timekeeper ||
        !fixture.officials.scorer),
  ).length;

  return (
    <ScreenShell tone="light" contentClassName="pb-16">
      <View className="gap-5">
        <PageHeading
          backHref="/dashboard"
          backLabel="Workspace"
          eyebrow={`${tournament.name} · Match desk`}
          title="Match operations"
          subtitle="Schedule fixtures, assign referees, timekeepers and scorers, and track match-day readiness."
          actions={
            <>
              <Button label="Tournament setup" onPress={() => router.push('/tournament/setup' as never)} />
              <Button label="Venues & dates" onPress={() => router.push('/tournament/venues' as never)} />
              {canSchedule ? (
                <Button label="+ Schedule fixture" variant="primary" onPress={openNewFixture} />
              ) : null}
            </>
          }
        />

        {notice ? <Notice tone="success" title="Match operations updated" message={notice} /> : null}

        <View className="flex-row flex-wrap gap-3">
          <StatTile label="Scheduled" value={String(upcoming)} tone="accent" />
          <StatTile label="Live now" value={String(live)} tone="warning" />
          <StatTile label="Completed" value={String(completed)} tone="success" />
          <StatTile label="Officials missing" value={String(missingOfficials)} hint="Upcoming fixtures" />
        </View>

        {missingOfficials > 0 ? (
          <Notice
            tone="warning"
            title="Assignment gap"
            message={`${missingOfficials} upcoming ${
              missingOfficials === 1 ? 'fixture is' : 'fixtures are'
            } missing one or more match officials. Assign them before match day.`}
          />
        ) : null}

        <View className="gap-3">
          <SectionTitle title="Fixtures" subtitle={`${fixtures.length} matches in competition`} />
          <View className="flex-row flex-wrap gap-3">
            {fixtures.map((fixture) => {
              const statusMeta = FIXTURE_STATUS_META[fixture.status];
              const officialsReady =
                fixture.officials.referee1 &&
                fixture.officials.referee2 &&
                fixture.officials.timekeeper &&
                fixture.officials.scorer;
              return (
                <Card key={fixture.id} className="min-w-[330px] flex-1 gap-3">
                  <View className="flex-row flex-wrap items-start justify-between gap-3">
                    <View className="flex-1 gap-1">
                      <Text className="text-[11px] font-semibold uppercase tracking-[1px] text-foreground-muted">
                        Match #{fixture.matchNo} · {fixture.stage}
                      </Text>
                      <Text className="text-base font-semibold text-foreground">
                        {fixture.teamA} vs {fixture.teamB}
                      </Text>
                      <Text className="text-xs text-foreground-muted">
                        {fixture.date === 'TBD' ? 'Date TBD' : fixture.date} ·{' '}
                        {fixture.time === 'TBD' ? 'Time TBD' : fixture.time}
                      </Text>
                      <Text className="text-xs text-foreground-muted">
                        {fixture.venue === 'TBD' ? 'Venue TBD' : fixture.venue}
                        {fixture.court !== 'TBD' ? ` · ${fixture.court}` : ''}
                      </Text>
                    </View>
                    <StatusPill label={statusMeta.label} className={statusMeta.className} />
                  </View>

                  <View className="rounded-lg border border-border bg-surface-alt/50 px-3 py-1.5">
                    <OfficialRow label="Referee 1" value={fixture.officials.referee1} />
                    <OfficialRow label="Referee 2" value={fixture.officials.referee2} />
                    <OfficialRow label="Timekeeper" value={fixture.officials.timekeeper} />
                    <OfficialRow label="Scorer" value={fixture.officials.scorer} />
                  </View>

                  {!officialsReady && fixture.status === 'scheduled' ? (
                    <Text className="text-xs font-medium text-amber-700">
                      Assignment incomplete — officials must be confirmed before the match starts.
                    </Text>
                  ) : null}

                  <View className="flex-row flex-wrap gap-2 border-t border-border pt-3">
                    {canAssign ? (
                      <Button label="Assign officials" className="h-9" onPress={() => openAssign(fixture)} />
                    ) : null}
                    {canSchedule ? (
                      <Button
                        label="Set date & venue"
                        className="h-9"
                        onPress={() =>
                          router.push({
                            pathname: '/tournament/venues',
                            params: { fixtureId: fixture.id },
                          } as never)
                        }
                      />
                    ) : null}
                    <Button
                      label={
                        fixture.status === 'scheduled'
                          ? 'Mark live'
                          : fixture.status === 'live'
                            ? 'Mark completed'
                            : 'Reopen'
                      }
                      variant="ghost"
                      className="h-9"
                      onPress={() => advanceStatus(fixture)}
                    />
                  </View>
                </Card>
              );
            })}
          </View>
        </View>
      </View>

      <Modal
        visible={Boolean(assigning)}
        transparent
        animationType="fade"
        onRequestClose={() => setAssigning(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/50 p-4">
          <ScrollView
            className="w-full max-w-[520px]"
            contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
            keyboardShouldPersistTaps="handled"
          >
            <View className="gap-4 rounded-2xl border border-border bg-surface p-5">
              <View className="gap-1">
                <Text className="text-lg font-semibold text-foreground">Assign match officials</Text>
                <Text className="text-[13px] text-foreground-secondary">
                  Match #{assigning?.matchNo} · {assigning?.teamA} vs {assigning?.teamB}
                </Text>
              </View>
              <Field label="Referee 1" value={referee1} onChangeText={setReferee1} placeholder="Referee name" />
              <Field label="Referee 2" value={referee2} onChangeText={setReferee2} placeholder="Referee name" />
              <View className="flex-col gap-4 md:flex-row">
                <Field
                  className="flex-1"
                  label="Timekeeper"
                  value={timekeeper}
                  onChangeText={setTimekeeper}
                  placeholder="Timekeeper name"
                />
                <Field
                  className="flex-1"
                  label="Scorer"
                  value={scorer}
                  onChangeText={setScorer}
                  placeholder="Scorer name"
                />
              </View>
              <View className="flex-row justify-end gap-2 border-t border-border pt-3">
                <Button label="Cancel" onPress={() => setAssigning(null)} />
                <Button label="Save officials" variant="primary" onPress={saveOfficials} />
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={newOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setNewOpen(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/50 p-4">
          <ScrollView
            className="w-full max-w-[560px]"
            contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
            keyboardShouldPersistTaps="handled"
          >
            <View className="gap-4 rounded-2xl border border-border bg-surface p-5">
              <View className="gap-1">
                <Text className="text-lg font-semibold text-foreground">Schedule a fixture</Text>
                <Text className="text-[13px] text-foreground-secondary">
                  Add a match to the competition schedule. Officials can be assigned afterwards.
                </Text>
              </View>
              {newError ? <Notice tone="danger" message={newError} /> : null}
              <View className="flex-col gap-4 md:flex-row">
                <Field
                  className="w-full md:w-[120px]"
                  label="Match no."
                  value={newMatchNo}
                  onChangeText={setNewMatchNo}
                  required
                />
                <Field
                  className="flex-1"
                  label="Stage"
                  value={newStage}
                  onChangeText={setNewStage}
                  placeholder="Group, Quarter-final, Semi-final, Final"
                  required
                />
              </View>
              <Field label="Team A" value={newTeamA} onChangeText={setNewTeamA} required />
              <Field label="Team B" value={newTeamB} onChangeText={setNewTeamB} required />
              <View className="flex-col gap-4 md:flex-row">
                <Field
                  className="flex-1"
                  label="Date"
                  value={newDate}
                  onChangeText={setNewDate}
                  placeholder="YYYY-MM-DD"
                  required
                />
                <Field
                  className="flex-1"
                  label="Start time"
                  value={newTime}
                  onChangeText={setNewTime}
                  placeholder="16:00"
                  required
                />
                <Field
                  className="w-full md:w-[120px]"
                  label="Court"
                  value={newCourt}
                  onChangeText={setNewCourt}
                />
              </View>
              <Field label="Venue" value={newVenue} onChangeText={setNewVenue} required />
              <View className="flex-row justify-end gap-2 border-t border-border pt-3">
                <Button label="Cancel" onPress={() => setNewOpen(false)} />
                <Button label="Schedule fixture" variant="primary" onPress={createFixture} />
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </ScreenShell>
  );
}
