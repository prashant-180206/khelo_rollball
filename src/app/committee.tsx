import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, ScrollView, Text, View } from 'react-native';

import { AuthRequired } from '@/components/auth/auth-required';
import { InitialsAvatar, RoleBadge, StatusPill } from '@/components/auth/role-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { PageHeading, SectionTitle, StatTile } from '@/components/ui/page-heading';
import { ScreenShell } from '@/components/ui/screen-shell';
import { useAuth } from '@/context/auth-context';
import { useTournament } from '@/context/tournament-context';
import {
  ROLE_LIST,
  ROLE_META,
  ROLE_ORDER,
  TEAM_STATUS_META,
  hasPermission,
  type TeamInfo,
  type UserRole,
} from '@/lib/auth-data';

type ReviewAction = 'approve' | 'changes' | 'reset';

export default function CommitteeScreen() {
  const { user, teams, users, players, updateTeamStatus, teamName } = useAuth();
  const { fixtures } = useTournament();
  const [notice, setNotice] = useState<string | null>(null);
  const [reviewTeam, setReviewTeam] = useState<TeamInfo | null>(null);
  const [reviewAction, setReviewAction] = useState<ReviewAction>('approve');
  const [reviewNote, setReviewNote] = useState('');
  const [verifiedMatches, setVerifiedMatches] = useState<string[]>([]);

  if (!user) {
    return <AuthRequired title="Sign in for the committee desk" />;
  }

  if (!hasPermission(user.role, 'committee.desk')) {
    return (
      <ScreenShell tone="light" contentClassName="pb-16">
        <View className="gap-5">
          <PageHeading backHref="/dashboard" backLabel="Workspace" title="Committee desk" />
          <Notice
            tone="warning"
            title="Match handling committee access required"
            message="Team approvals, role oversight and result verification are reserved for the match handling committee."
          />
        </View>
      </ScreenShell>
    );
  }

  const pendingTeams = teams.filter((team) => team.status !== 'approved');
  const approvedTeams = teams.filter((team) => team.status === 'approved');
  const completedFixtures = fixtures.filter((fixture) => fixture.status === 'completed');
  const roleCounts = Object.fromEntries(
    ROLE_ORDER.map((role) => [role, users.filter((item) => item.role === role).length]),
  ) as Record<UserRole, number>;

  const openReview = (team: TeamInfo, action: ReviewAction) => {
    setReviewTeam(team);
    setReviewAction(action);
    setReviewNote(team.committeeNote ?? '');
  };

  const submitReview = () => {
    if (!reviewTeam) return;
    if (reviewAction === 'approve') {
      updateTeamStatus(
        reviewTeam.id,
        'approved',
        reviewNote.trim() || 'Registration approved by the match handling committee.',
      );
      setNotice(`${reviewTeam.name} is approved for competition entry.`);
    } else if (reviewAction === 'changes') {
      const note = reviewNote.trim() || 'Please update the highlighted registration details.';
      updateTeamStatus(reviewTeam.id, 'changes_requested', note);
      setNotice(`Changes requested from ${reviewTeam.name}.`);
    } else {
      updateTeamStatus(
        reviewTeam.id,
        'pending',
        reviewNote.trim() || 'Registration reopened for review.',
      );
      setNotice(`${reviewTeam.name} moved back to pending review.`);
    }
    setReviewTeam(null);
  };

  const verifyResult = (matchId: string, matchNo: string) => {
    setVerifiedMatches((current) => [...current, matchId]);
    setNotice(`Match #${matchNo} result verified and locked.`);
  };

  return (
    <ScreenShell tone="light" contentClassName="pb-16">
      <View className="gap-5">
        <PageHeading
          backHref="/dashboard"
          backLabel="Workspace"
          eyebrow="Match Handling Committee"
          title="Committee desk"
          subtitle="Approve team registrations, oversee role access and verify official match results."
          actions={
            <>
              <Button label="Role management" onPress={() => router.push('/roles')} />
              <Button
                label="Match operations"
                variant="primary"
                onPress={() => router.push('/match-admin')}
              />
            </>
          }
        />

        {notice ? <Notice tone="success" title="Committee action recorded" message={notice} /> : null}

        <View className="flex-row flex-wrap gap-3">
          <StatTile
            label="Team registrations"
            value={String(teams.length)}
            hint={`${approvedTeams.length} approved`}
            tone="accent"
          />
          <StatTile
            label="Awaiting review"
            value={String(pendingTeams.length)}
            hint="Teams needing committee action"
            tone="warning"
          />
          <StatTile
            label="Registered players"
            value={String(players.length)}
            hint="Across all teams"
            tone="success"
          />
          <StatTile
            label="Verified results"
            value={`${verifiedMatches.length}/${completedFixtures.length}`}
            hint="Completed matches locked"
          />
        </View>

        <View className="gap-3">
          <SectionTitle
            title="Team registration approvals"
            subtitle="Approve teams or send a change request"
          />
          {!teams.length ? (
            <Notice tone="info" message="No teams have registered yet." />
          ) : (
            <View className="flex-row flex-wrap gap-3">
              {teams.map((team) => {
                const statusMeta = TEAM_STATUS_META[team.status];
                const rosterCount = players.filter((player) => player.teamId === team.id).length;
                const teamAdmin = users.find(
                  (item) => item.teamId === team.id && item.role === 'team_admin',
                );
                return (
                  <Card key={team.id} className="min-w-[340px] flex-1 gap-3">
                    <View className="flex-row flex-wrap items-start justify-between gap-3">
                      <View className="flex-row items-start gap-3">
                        <InitialsAvatar name={team.name} color={team.colorHex} />
                        <View className="flex-1 gap-1">
                          <Text className="text-[15px] font-semibold text-foreground">
                            {team.name}
                          </Text>
                          <Text className="text-xs text-foreground-muted">
                            {team.shortCode} · {team.city}, {team.state} · {rosterCount} players
                          </Text>
                          <Text className="text-xs text-foreground-muted">
                            Team admin: {teamAdmin?.name ?? 'Not assigned'} ·{' '}
                            {team.contactEmail}
                          </Text>
                        </View>
                      </View>
                      <StatusPill label={statusMeta.label} className={statusMeta.className} />
                    </View>

                    <View className="rounded-lg border border-border bg-surface-alt/50 p-3">
                      <Text className="text-xs text-foreground-secondary">
                        Coach: {team.coachName} · Venue: {team.homeVenue}
                      </Text>
                      <Text className="mt-1 text-xs text-foreground-secondary">
                        Category: {team.category} · {team.ageGroup} · Registered {team.registeredOn}
                      </Text>
                      {team.committeeNote ? (
                        <Text className="mt-2 text-xs leading-5 text-foreground-muted">
                          Note: {team.committeeNote}
                        </Text>
                      ) : null}
                    </View>

                    <View className="flex-row flex-wrap gap-2 border-t border-border pt-3">
                      {team.status !== 'approved' ? (
                        <Button
                          label="Approve team"
                          variant="primary"
                          className="h-9"
                          onPress={() => openReview(team, 'approve')}
                        />
                      ) : (
                        <Button
                          label="Reopen review"
                          className="h-9"
                          onPress={() => openReview(team, 'reset')}
                        />
                      )}
                      {team.status !== 'changes_requested' ? (
                        <Button
                          label="Request changes"
                          variant="ghost"
                          className="h-9"
                          onPress={() => openReview(team, 'changes')}
                        />
                      ) : null}
                    </View>
                  </Card>
                );
              })}
            </View>
          )}
        </View>

        <View className="flex-col gap-4 lg:flex-row">
          <Card className="flex-1 gap-3">
            <SectionTitle
              title="Role oversight"
              subtitle={`${users.length} user accounts across ${ROLE_LIST.length} roles`}
              action={<Button label="Open role manager" onPress={() => router.push('/roles')} />}
            />
            <View className="gap-2">
              {ROLE_LIST.map((role) => (
                <View
                  key={role.id}
                  className="flex-row items-center justify-between gap-3 rounded-lg border border-border bg-surface-alt/50 px-3 py-2.5"
                >
                  <View className="flex-1">
                    <Text className="text-[13px] font-semibold text-foreground">{role.label}</Text>
                    <Text className="text-[11px] text-foreground-muted">{role.tagline}</Text>
                  </View>
                  <RoleBadge role={role.id} small />
                  <Text className="w-8 text-right text-sm font-semibold text-foreground">
                    {roleCounts[role.id]}
                  </Text>
                </View>
              ))}
            </View>
          </Card>

          <Card className="flex-1 gap-3">
            <SectionTitle
              title="Result verification"
              subtitle="Completed matches awaiting lock"
            />
            {completedFixtures.map((fixture) => {
              const verified = verifiedMatches.includes(fixture.id);
              return (
                <View
                  key={fixture.id}
                  className="gap-2 rounded-xl border border-border bg-surface-alt/50 p-3"
                >
                  <View className="flex-row flex-wrap items-start justify-between gap-2">
                    <View className="flex-1">
                      <Text className="text-[11px] font-semibold uppercase tracking-[1px] text-foreground-muted">
                        Match #{fixture.matchNo} · {fixture.stage}
                      </Text>
                      <Text className="text-[13px] font-semibold text-foreground">
                        {fixture.teamA} vs {fixture.teamB}
                      </Text>
                      <Text className="text-xs text-foreground-muted">
                        {fixture.date} · {fixture.venue}, {fixture.court}
                      </Text>
                    </View>
                    {verified ? (
                      <StatusPill
                        label="Verified & locked"
                        className="border-emerald-200 bg-emerald-50 text-emerald-700"
                      />
                    ) : (
                      <StatusPill
                        label="Provisional"
                        className="border-amber-200 bg-amber-50 text-amber-800"
                      />
                    )}
                  </View>
                  <View className="flex-row flex-wrap gap-2">
                    <Button
                      label={verified ? 'Result locked' : 'Verify & lock result'}
                      variant={verified ? 'ghost' : 'primary'}
                      className="h-9"
                      disabled={verified}
                      onPress={() => verifyResult(fixture.id, fixture.matchNo)}
                    />
                    <Button
                      label="Open scoresheet"
                      className="h-9"
                      onPress={() => router.push('/scoresheet')}
                    />
                  </View>
                </View>
              );
            })}
            {!completedFixtures.length ? (
              <Text className="text-[13px] text-foreground-muted">
                No completed matches are ready for verification.
              </Text>
            ) : null}
          </Card>
        </View>

        <Card className="gap-3">
          <SectionTitle
            title="Access & audit notes"
            subtitle="Committee quick actions"
          />
          <View className="flex-row flex-wrap gap-2">
            <Button label="Open user directory" onPress={() => router.push('/roles')} />
            <Button label="Review team rosters" onPress={() => router.push('/team/players')} />
            <Button label="Tournament setup" onPress={() => router.push('/tournament/setup' as never)} />
            <Button label="Venues & dates" onPress={() => router.push('/tournament/venues' as never)} />
            <Button label="Open match operations" onPress={() => router.push('/match-admin')} />
            <Button label="Open scoresheet" onPress={() => router.push('/scoresheet')} />
          </View>
          <Text className="text-xs leading-5 text-foreground-muted">
            Signed in as {user.name} · {ROLE_META[user.role].label} ·{' '}
            {teamName(user.teamId)}. Committee actions are recorded against this account.
          </Text>
        </Card>
      </View>

      <Modal
        visible={Boolean(reviewTeam)}
        transparent
        animationType="fade"
        onRequestClose={() => setReviewTeam(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/50 p-4">
          <ScrollView
            className="w-full max-w-[480px]"
            contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
            keyboardShouldPersistTaps="handled"
          >
            <View className="gap-4 rounded-2xl border border-border bg-surface p-5">
              <View className="gap-1">
                <Text className="text-lg font-semibold text-foreground">
                  {reviewAction === 'approve'
                    ? 'Approve team registration'
                    : reviewAction === 'changes'
                      ? 'Request team changes'
                      : 'Reopen team review'}
                </Text>
                <Text className="text-[13px] text-foreground-secondary">
                  {reviewTeam?.name} · {reviewTeam?.shortCode}
                </Text>
              </View>
              <Field
                label="Committee note"
                value={reviewNote}
                onChangeText={setReviewNote}
                placeholder="Add a note for the team admin..."
                multiline
                hint="This note is shown on the team information screen."
              />
              <View className="flex-row justify-end gap-2 border-t border-border pt-3">
                <Button label="Cancel" onPress={() => setReviewTeam(null)} />
                <Button
                  label={
                    reviewAction === 'approve'
                      ? 'Approve'
                      : reviewAction === 'changes'
                        ? 'Send request'
                        : 'Reopen'
                  }
                  variant="primary"
                  onPress={submitReview}
                />
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </ScreenShell>
  );
}
