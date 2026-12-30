import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AuthRequired } from '@/components/auth/auth-required';
import { InitialsAvatar, RoleBadge, StatusPill } from '@/components/auth/role-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { PageHeading, SectionTitle } from '@/components/ui/page-heading';
import { ScreenShell } from '@/components/ui/screen-shell';
import { useAuth } from '@/context/auth-context';
import {
  ROLE_META,
  TEAM_STATUS_META,
  hasPermission,
  type TeamInfo,
  type UserRole,
} from '@/lib/auth-data';

const AGE_GROUPS = [
  'Senior (Above 17)',
  'Junior (Under 17)',
  'Sub-Junior (Under 14)',
  'Mini (Under 11)',
];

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

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-start justify-between gap-4 border-b border-border py-3 last:border-b-0">
      <Text className="text-[13px] text-foreground-muted">{label}</Text>
      <Text className="max-w-[62%] text-right text-[13px] font-medium text-foreground">
        {value}
      </Text>
    </View>
  );
}

function TeamDirectoryCard({ team, playerCount }: { team: TeamInfo; playerCount: number }) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="gap-3">
      <View className="flex-row flex-wrap items-start justify-between gap-3">
        <View className="flex-row items-start gap-3">
          <InitialsAvatar name={team.name} color={team.colorHex} />
          <View className="flex-1 gap-1">
            <Text className="text-base font-semibold text-foreground">{team.name}</Text>
            <Text className="text-xs text-foreground-muted">
              {team.shortCode} · {team.city}, {team.state} · {playerCount} players
            </Text>
          </View>
        </View>
        <StatusPill
          label={TEAM_STATUS_META[team.status].label}
          className={TEAM_STATUS_META[team.status].className}
        />
      </View>
      <View className="flex-row flex-wrap items-center gap-2">
        <View className="rounded-full border border-border bg-surface-alt px-2.5 py-1">
          <Text className="text-[11px] font-medium text-foreground-secondary">
            {team.category} · {team.ageGroup}
          </Text>
        </View>
        <View className="rounded-full border border-border bg-surface-alt px-2.5 py-1">
          <Text className="text-[11px] font-medium text-foreground-secondary">
            Coach: {team.coachName}
          </Text>
        </View>
      </View>
      {open ? (
        <View className="border-t border-border pt-2">
          <InfoRow label="Home venue" value={team.homeVenue} />
          <InfoRow label="Manager" value={team.managerName} />
          <InfoRow label="Contact" value={`${team.contactEmail} · ${team.contactPhone}`} />
          <InfoRow label="Registered on" value={team.registeredOn} />
          {team.committeeNote ? (
            <Notice tone="info" title="Committee note" message={team.committeeNote} className="mt-3" />
          ) : null}
        </View>
      ) : null}
      <Button
        label={open ? 'Hide team details' : 'View team details'}
        variant="ghost"
        className="self-start"
        onPress={() => setOpen((current) => !current)}
      />
    </Card>
  );
}

export default function TeamInformationScreen() {
  const { user, currentTeam, currentPlayers, teams, users, players, updateTeam, teamName } = useAuth();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(currentTeam?.name ?? '');
  const [shortCode, setShortCode] = useState(currentTeam?.shortCode ?? '');
  const [city, setCity] = useState(currentTeam?.city ?? '');
  const [stateName, setStateName] = useState(currentTeam?.state ?? '');
  const [homeVenue, setHomeVenue] = useState(currentTeam?.homeVenue ?? '');
  const [category, setCategory] = useState<'Men' | 'Women'>(currentTeam?.category ?? 'Men');
  const [ageGroup, setAgeGroup] = useState(currentTeam?.ageGroup ?? AGE_GROUPS[0]);
  const [coachName, setCoachName] = useState(currentTeam?.coachName ?? '');
  const [managerName, setManagerName] = useState(currentTeam?.managerName ?? '');
  const [contactEmail, setContactEmail] = useState(currentTeam?.contactEmail ?? '');
  const [contactPhone, setContactPhone] = useState(currentTeam?.contactPhone ?? '');

  const resetForm = (team: TeamInfo) => {
    setName(team.name);
    setShortCode(team.shortCode);
    setCity(team.city);
    setStateName(team.state);
    setHomeVenue(team.homeVenue);
    setCategory(team.category);
    setAgeGroup(team.ageGroup);
    setCoachName(team.coachName);
    setManagerName(team.managerName);
    setContactEmail(team.contactEmail);
    setContactPhone(team.contactPhone);
  };

  if (!user) {
    return <AuthRequired title="Sign in to view team information" />;
  }

  const isTeamMember = user.role === 'team_admin' || user.role === 'coach' || user.role === 'player';
  const canManage = hasPermission(user.role, 'team.manage');
  const teamUsers = currentTeam
    ? users.filter((item) => item.teamId === currentTeam.id)
    : [];

  if (!isTeamMember) {
    return (
      <ScreenShell tone="light" contentClassName="pb-16">
        <View className="gap-5">
          <PageHeading
            backHref="/dashboard"
            backLabel="Workspace"
            eyebrow="Team registry"
            title="Registered teams"
            subtitle="Review team information submitted for the competition. Team admins manage their own profile and roster."
          />
          <View className="flex-row flex-wrap gap-3">
            {teams.map((team) => (
              <View key={team.id} className="min-w-[320px] flex-1">
                <TeamDirectoryCard
                  team={team}
                  playerCount={players.filter((player) => player.teamId === team.id).length}
                />
              </View>
            ))}
          </View>
          {user.role === 'committee' ? (
            <Card className="flex-row flex-wrap items-center justify-between gap-3">
              <Text className="flex-1 text-[13px] text-foreground-secondary">
                Committee members can approve pending teams and request changes from the committee
                desk.
              </Text>
              <Button label="Open committee desk" variant="primary" onPress={() => router.push('/committee')} />
            </Card>
          ) : null}
        </View>
      </ScreenShell>
    );
  }

  if (!currentTeam) {
    return (
      <ScreenShell tone="light" contentClassName="pb-16">
        <View className="gap-5">
          <PageHeading backHref="/dashboard" backLabel="Workspace" title="Team information" />
          <Notice
            tone="warning"
            title="No team linked"
            message="Your account is not linked to a team yet. Ask the match handling committee to assign you to a team."
          />
        </View>
      </ScreenShell>
    );
  }

  const save = () => {
    if (!name.trim() || !shortCode.trim() || !city.trim() || !stateName.trim() || !homeVenue.trim()) {
      setError('Team name, short code, location and home venue are required.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(contactEmail.trim())) {
      setError('Enter a valid team contact email.');
      return;
    }
    updateTeam(currentTeam.id, {
      name: name.trim(),
      shortCode: shortCode.trim().toUpperCase(),
      city: city.trim(),
      state: stateName.trim(),
      homeVenue: homeVenue.trim(),
      category,
      ageGroup,
      coachName: coachName.trim() || 'Not appointed yet',
      managerName: managerName.trim() || user.name,
      contactEmail: contactEmail.trim().toLowerCase(),
      contactPhone: contactPhone.trim(),
    });
    setError(null);
    setEditing(false);
    setSaved(true);
  };

  const startEditing = () => {
    resetForm(currentTeam);
    setError(null);
    setSaved(false);
    setEditing(true);
  };

  const statusMeta = TEAM_STATUS_META[currentTeam.status];

  return (
    <ScreenShell tone="light" contentClassName="pb-16">
      <View className="gap-5">
        <PageHeading
          backHref="/dashboard"
          backLabel="Workspace"
          eyebrow={`Team · ${currentTeam.shortCode}`}
          title="Team information"
          subtitle={
            canManage
              ? 'Keep the team profile accurate. Changes are visible to the match admin and the match handling committee.'
              : 'Review your team profile, venue and contact details. Only the team admin can edit this information.'
          }
          actions={
            canManage && !editing ? (
              <Button label="Edit team info" variant="primary" onPress={startEditing} />
            ) : null
          }
        />

        {saved ? (
          <Notice
            tone="success"
            title="Team information saved"
            message="The updated team profile is now available to the competition office."
          />
        ) : null}

        <View className="flex-col gap-4 lg:flex-row">
          <View className="flex-1 gap-4">
            {editing ? (
              <>
                {error ? <Notice tone="danger" title="Check team details" message={error} /> : null}
                <Card className="gap-4">
                  <SectionTitle title="Team profile" subtitle="Basic information" />
                  <Field label="Team name" value={name} onChangeText={setName} required />
                  <View className="flex-col gap-4 md:flex-row">
                    <Field
                      className="w-full md:w-[140px]"
                      label="Short code"
                      value={shortCode}
                      onChangeText={(value) => setShortCode(value.toUpperCase())}
                      maxLength={5}
                      required
                    />
                    <Field className="flex-1" label="City" value={city} onChangeText={setCity} required />
                    <Field className="flex-1" label="State" value={stateName} onChangeText={setStateName} required />
                  </View>
                  <Field label="Home venue" value={homeVenue} onChangeText={setHomeVenue} required />
                  <View className="gap-2">
                    <Text className="text-[13px] font-medium text-foreground">Category</Text>
                    <View className="flex-row gap-2">
                      {(['Men', 'Women'] as const).map((option) => (
                        <View key={option} className="flex-1">
                          <ChoicePill
                            label={option}
                            selected={category === option}
                            onPress={() => setCategory(option)}
                          />
                        </View>
                      ))}
                    </View>
                  </View>
                  <View className="gap-2">
                    <Text className="text-[13px] font-medium text-foreground">Age group</Text>
                    <View className="flex-row flex-wrap gap-2">
                      {AGE_GROUPS.map((option) => (
                        <ChoicePill
                          key={option}
                          label={option}
                          selected={ageGroup === option}
                          onPress={() => setAgeGroup(option)}
                        />
                      ))}
                    </View>
                  </View>
                </Card>

                <Card className="gap-4">
                  <SectionTitle title="Team officials & contact" subtitle="Visible to match admin" />
                  <View className="flex-col gap-4 md:flex-row">
                    <Field className="flex-1" label="Coach" value={coachName} onChangeText={setCoachName} placeholder="Coach name" />
                    <Field className="flex-1" label="Team manager" value={managerName} onChangeText={setManagerName} />
                  </View>
                  <View className="flex-col gap-4 md:flex-row">
                    <Field
                      className="flex-1"
                      label="Contact email"
                      value={contactEmail}
                      onChangeText={setContactEmail}
                      keyboardType="email-address"
                      required
                    />
                    <Field
                      className="flex-1"
                      label="Contact phone"
                      value={contactPhone}
                      onChangeText={setContactPhone}
                      keyboardType="phone-pad"
                    />
                  </View>
                </Card>

                <View className="flex-row flex-wrap justify-end gap-2">
                  <Button
                    label="Cancel"
                    onPress={() => {
                      resetForm(currentTeam);
                      setError(null);
                      setEditing(false);
                    }}
                  />
                  <Button label="Save team information" variant="primary" onPress={save} />
                </View>
              </>
            ) : (
              <>
                <Card className="overflow-hidden p-0">
                  <View
                    className="h-1.5 w-full"
                    style={{ backgroundColor: currentTeam.colorHex }}
                  />
                  <View className="gap-4 p-5">
                    <View className="flex-row flex-wrap items-start justify-between gap-3">
                      <View className="flex-row items-center gap-3">
                        <InitialsAvatar name={currentTeam.name} color={currentTeam.colorHex} size="lg" />
                        <View className="gap-1">
                          <Text className="text-xl font-semibold tracking-tight text-foreground">
                            {currentTeam.name}
                          </Text>
                          <Text className="text-[13px] text-foreground-muted">
                            {currentTeam.shortCode} · {currentTeam.city}, {currentTeam.state}
                          </Text>
                        </View>
                      </View>
                      <StatusPill label={statusMeta.label} className={statusMeta.className} />
                    </View>
                    <View>
                      <InfoRow label="Home venue" value={currentTeam.homeVenue} />
                      <InfoRow label="Category" value={currentTeam.category} />
                      <InfoRow label="Age group" value={currentTeam.ageGroup} />
                      <InfoRow label="Coach" value={currentTeam.coachName} />
                      <InfoRow label="Team manager" value={currentTeam.managerName} />
                      <InfoRow label="Contact email" value={currentTeam.contactEmail} />
                      <InfoRow label="Contact phone" value={currentTeam.contactPhone || 'Not provided'} />
                      <InfoRow label="Registered on" value={currentTeam.registeredOn} />
                    </View>
                    {currentTeam.committeeNote ? (
                      <Notice tone="info" title="Committee note" message={currentTeam.committeeNote} />
                    ) : null}
                  </View>
                </Card>

                <Card className="gap-3">
                  <SectionTitle
                    title="Squad quick view"
                    subtitle={`${currentPlayers.length} players registered`}
                    action={<Button label="Open full roster" onPress={() => router.push('/team/players')} />}
                  />
                  <View className="flex-row flex-wrap gap-2">
                    {currentPlayers.slice(0, 8).map((player) => (
                      <View
                        key={player.id}
                        className="flex-row items-center gap-2 rounded-lg border border-border bg-surface-alt/60 px-3 py-2"
                      >
                        <View className="h-7 w-7 items-center justify-center rounded-full bg-surface">
                          <Text className="text-xs font-bold text-foreground">{player.jerseyNo}</Text>
                        </View>
                        <View>
                          <Text className="text-[13px] font-medium text-foreground">{player.name}</Text>
                          <Text className="text-[11px] text-foreground-muted">{player.position}</Text>
                        </View>
                      </View>
                    ))}
                    {!currentPlayers.length ? (
                      <Text className="text-[13px] text-foreground-muted">No players registered yet.</Text>
                    ) : null}
                  </View>
                </Card>
              </>
            )}
          </View>

          <View className="w-full gap-4 lg:w-[330px]">
            <Card className="gap-3">
              <SectionTitle title="Team access" subtitle="Assigned users" />
              {teamUsers.map((member) => (
                <View key={member.id} className="flex-row items-center gap-3">
                  <RoleBadge role={member.role as UserRole} small />
                  <View className="flex-1">
                    <Text className="text-[13px] font-medium text-foreground">{member.name}</Text>
                    <Text className="text-[11px] text-foreground-muted">
                      {member.email} · {member.status}
                    </Text>
                  </View>
                </View>
              ))}
              <Text className="border-t border-border pt-3 text-xs leading-5 text-foreground-muted">
                Role permissions: {ROLE_META[user.role].label}. Team admins can update the profile;
                coaches and players have read-only access.
              </Text>
            </Card>

            <Card className="gap-3">
              <SectionTitle title="Registration status" />
              <StatusPill label={statusMeta.label} className={statusMeta.className} />
              <Text className="text-[13px] leading-5 text-foreground-secondary">
                {currentTeam.status === 'approved'
                  ? 'Your team is approved for the competition and eligible for fixture scheduling.'
                  : currentTeam.status === 'pending'
                    ? 'The match handling committee is reviewing your team registration. You can keep registering players in the meantime.'
                    : 'The committee requested changes. Update the highlighted information or contact the competition office.'}
              </Text>
              <Text className="text-xs text-foreground-muted">
                Linked to {teamName(currentTeam.id)} · {currentPlayers.length} players
              </Text>
            </Card>

            {canManage ? (
              <Button
                label="Register a player"
                variant="primary"
                onPress={() => router.push('/team/players/register')}
              />
            ) : null}
          </View>
        </View>
      </View>
    </ScreenShell>
  );
}
