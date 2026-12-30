import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { AuthRequired } from '@/components/auth/auth-required';
import { RoleBadge, RoleMark, StatusPill } from '@/components/auth/role-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeading, SectionTitle, StatTile } from '@/components/ui/page-heading';
import { ScreenShell } from '@/components/ui/screen-shell';
import { useAuth } from '@/context/auth-context';
import { useTournament } from '@/context/tournament-context';
import {
  PERMISSION_LABELS,
  ROLE_META,
  TEAM_STATUS_META,
  USER_STATUS_META,
  hasPermission,
  type UserRole,
} from '@/lib/auth-data';

type QuickAction = {
  title: string;
  description: string;
  tag: string;
  href: string;
};

const QUICK_ACTIONS: Record<UserRole, QuickAction[]> = {
  team_admin: [
    { title: 'Team information', description: 'Edit team profile, coach and venue details.', tag: 'Team', href: '/team' },
    { title: 'Player roster', description: 'Review, update or remove registered players.', tag: 'Squad', href: '/team/players' },
    { title: 'Register player', description: 'Add a new player to the team squad.', tag: 'New', href: '/team/players/register' },
    { title: 'Role directory', description: 'View all users, roles and permissions.', tag: 'Access', href: '/roles' },
  ],
  coach: [
    { title: 'Team information', description: 'Review the submitted team profile.', tag: 'Team', href: '/team' },
    { title: 'Player roster', description: 'Check squad status and availability.', tag: 'Squad', href: '/team/players' },
    { title: 'Role directory', description: 'View user roles and permission matrix.', tag: 'Access', href: '/roles' },
    { title: 'My profile', description: 'Account details and sign out.', tag: 'Account', href: '/profile' },
  ],
  player: [
    { title: 'My team', description: 'View team profile, coach and home venue.', tag: 'Team', href: '/team' },
    { title: 'Squad list', description: 'See registered players and jersey numbers.', tag: 'Squad', href: '/team/players' },
    { title: 'My profile', description: 'Account details and role permissions.', tag: 'Account', href: '/profile' },
    { title: 'Role directory', description: 'Understand roles across the competition.', tag: 'Access', href: '/roles' },
  ],
  match_admin: [
    { title: 'Tournament setup', description: 'Pick a format, generate random fixtures and load competition defaults.', tag: 'Tournament', href: '/tournament/setup' },
    { title: 'Venues & dates', description: 'Add venues and assign dates, times and courts to fixtures later.', tag: 'Schedule', href: '/tournament/venues' },
    { title: 'Match operations', description: 'Schedule fixtures and assign match officials.', tag: 'Matches', href: '/match-admin' },
    { title: 'Team registrations', description: 'Review registered teams and contact details.', tag: 'Teams', href: '/team' },
    { title: 'Role directory', description: 'See who holds each competition role.', tag: 'Access', href: '/roles' },
    { title: 'My profile', description: 'Account details and sign out.', tag: 'Account', href: '/profile' },
  ],
  committee: [
    { title: 'Committee desk', description: 'Approve teams and oversee competition operations.', tag: 'Committee', href: '/committee' },
    { title: 'Tournament setup', description: 'Configure formats, teams and random fixture generation.', tag: 'Tournament', href: '/tournament/setup' },
    { title: 'Venues & dates', description: 'Maintain venues and fixture scheduling.', tag: 'Schedule', href: '/tournament/venues' },
    { title: 'Role management', description: 'Change user roles, invite members and audit access.', tag: 'Access', href: '/roles' },
    { title: 'Match operations', description: 'Review fixtures and official assignments.', tag: 'Matches', href: '/match-admin' },
    { title: 'Team directory', description: 'Inspect team profiles and rosters.', tag: 'Teams', href: '/team' },
  ],
};

export default function DashboardScreen() {
  const { user, users, teams, currentTeam, currentPlayers, logout } = useAuth();
  const { fixtures } = useTournament();

  if (!user) {
    return <AuthRequired title="Sign in to open your workspace" />;
  }

  const meta = ROLE_META[user.role];
  const actions = QUICK_ACTIONS[user.role];
  const pendingTeams = teams.filter((team) => team.status === 'pending').length;
  const activePlayers = currentPlayers.filter((player) => player.status === 'active').length;
  const pendingPlayers = currentPlayers.filter((player) => player.status === 'pending').length;
  const activeUsers = users.filter((item) => item.status === 'active').length;
  const upcomingFixtures = fixtures.filter((fixture) => fixture.status === 'scheduled').length;

  const isTeamRole = user.role === 'team_admin' || user.role === 'coach' || user.role === 'player';

  return (
    <ScreenShell tone="light" contentClassName="pb-16">
      <View className="gap-5">
        <PageHeading
          eyebrow="Workspace"
          title={`Welcome, ${user.name.split(' ')[0]}`}
          subtitle={`You are signed in as ${meta.label}. ${meta.tagline}.`}
          actions={<Button label="Sign out" onPress={() => { logout(); router.replace('/'); }} />}
        />

        <Card className="overflow-hidden p-0">
          <View className={`h-1 w-full ${meta.barClass}`} />
          <View className="flex-col gap-5 p-5 md:flex-row md:items-center md:justify-between">
            <View className="flex-row items-start gap-4">
              <RoleMark role={user.role} size="lg" />
              <View className="flex-1 gap-1.5">
                <View className="flex-row flex-wrap items-center gap-2">
                  <Text className="text-lg font-semibold text-foreground">{user.name}</Text>
                  <RoleBadge role={user.role} />
                  <StatusPill
                    label={USER_STATUS_META[user.status].label}
                    className={USER_STATUS_META[user.status].className}
                  />
                </View>
                <Text className="text-[13px] text-foreground-secondary">
                  {user.email} · {user.phone || 'No phone on file'}
                </Text>
                <Text className="max-w-3xl text-[13px] leading-6 text-foreground-secondary">
                  {meta.description}
                </Text>
              </View>
            </View>
            <Button label="Profile & permissions" onPress={() => router.push('/profile')} />
          </View>
        </Card>

        <View className="flex-row flex-wrap gap-3">
          {isTeamRole && currentTeam ? (
            <>
              <StatTile label="Squad size" value={String(currentPlayers.length)} hint={currentTeam.name} tone="accent" />
              <StatTile label="Active players" value={String(activePlayers)} hint="Eligible for selection" tone="success" />
              <StatTile label="Pending review" value={String(pendingPlayers)} hint="Awaiting verification" tone="warning" />
              <StatTile label="Upcoming fixtures" value={String(upcomingFixtures)} hint="Scheduled matches" />
            </>
          ) : (
            <>
              <StatTile label="Active users" value={String(activeUsers)} hint={`${users.length} total accounts`} tone="accent" />
              <StatTile label="Registered teams" value={String(teams.length)} hint="Competition register" />
              <StatTile label="Teams pending" value={String(pendingTeams)} hint="Awaiting committee review" tone="warning" />
              <StatTile label="Upcoming fixtures" value={String(upcomingFixtures)} hint="Scheduled matches" />
            </>
          )}
        </View>

        <View className="gap-3">
          <SectionTitle title="Quick actions" subtitle="Screens available for your role" />
          <View className="flex-row flex-wrap gap-3">
            {actions.map((action) => (
              <Pressable
                key={action.href + action.title}
                onPress={() => router.push(action.href as never)}
                className="min-w-[260px] flex-1 gap-2 rounded-xl border border-border bg-surface p-4"
              >
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[15px] font-semibold text-foreground">{action.title}</Text>
                  <View className="rounded-full bg-surface-muted px-2 py-0.5">
                    <Text className="text-[11px] font-semibold text-foreground-secondary">
                      {action.tag}
                    </Text>
                  </View>
                </View>
                <Text className="text-[13px] leading-5 text-foreground-secondary">
                  {action.description}
                </Text>
                <Text className="text-xs font-semibold text-accent-text">Open →</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View className="flex-col gap-4 lg:flex-row">
          {isTeamRole && currentTeam ? (
            <Card className="flex-1 gap-3 p-5">
              <SectionTitle
                title="Team snapshot"
                subtitle={currentTeam.name}
                action={
                  <Button
                    label={hasPermission(user.role, 'team.manage') ? 'Edit team' : 'View team'}
                    onPress={() => router.push('/team' as never)}
                  />
                }
              />
              <View className="flex-row flex-wrap items-center gap-2">
                <StatusPill
                  label={TEAM_STATUS_META[currentTeam.status].label}
                  className={TEAM_STATUS_META[currentTeam.status].className}
                />
                <Text className="text-xs text-foreground-muted">
                  Code {currentTeam.shortCode} · {currentTeam.city}, {currentTeam.state}
                </Text>
              </View>
              <View className="gap-2 border-t border-border pt-3">
                <Text className="text-[13px] text-foreground-secondary">
                  Coach: <Text className="font-medium text-foreground">{currentTeam.coachName}</Text>
                </Text>
                <Text className="text-[13px] text-foreground-secondary">
                  Manager: <Text className="font-medium text-foreground">{currentTeam.managerName}</Text>
                </Text>
                <Text className="text-[13px] text-foreground-secondary">
                  Home venue: <Text className="font-medium text-foreground">{currentTeam.homeVenue}</Text>
                </Text>
                <Text className="text-[13px] text-foreground-secondary">
                  Category: <Text className="font-medium text-foreground">{currentTeam.category} · {currentTeam.ageGroup}</Text>
                </Text>
              </View>
            </Card>
          ) : (
            <Card className="flex-1 gap-3 p-5">
              <SectionTitle
                title="Competition overview"
                subtitle="Teams awaiting registration review"
                action={<Button label="Open directory" onPress={() => router.push('/roles')} />}
              />
              <View className="gap-2">
                {teams.map((team) => (
                  <View
                    key={team.id}
                    className="flex-row flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-alt/60 px-3 py-2.5"
                  >
                    <View className="flex-1">
                      <Text className="text-[13px] font-semibold text-foreground">{team.name}</Text>
                      <Text className="text-xs text-foreground-muted">
                        {team.shortCode} · {team.city}, {team.state}
                      </Text>
                    </View>
                    <StatusPill
                      label={TEAM_STATUS_META[team.status].label}
                      className={TEAM_STATUS_META[team.status].className}
                    />
                  </View>
                ))}
              </View>
            </Card>
          )}

          <Card className="flex-1 gap-3 p-5">
            <SectionTitle title="Your permissions" subtitle={meta.label} />
            <View className="gap-2">
              {meta.permissions.map((permission) => (
                <View key={permission} className="flex-row items-center gap-2">
                  <Text className={`text-xs font-bold ${meta.textClass}`}>✓</Text>
                  <Text className="flex-1 text-[13px] text-foreground-secondary">
                    {PERMISSION_LABELS[permission]}
                  </Text>
                </View>
              ))}
            </View>
            <View className="border-t border-border pt-3">
              <Text className="text-xs leading-5 text-foreground-muted">
                Permissions are assigned by role. The match handling committee can update roles from
                the role management screen.
              </Text>
            </View>
          </Card>
        </View>

        <Card className="gap-3 p-5">
          <SectionTitle title="Match console" subtitle="Open the shared match-day screens" />
          <View className="flex-row flex-wrap gap-2">
            {[
              { label: 'Tournament setup', href: '/tournament/setup' },
              { label: 'Venues & dates', href: '/tournament/venues' },
              { label: 'Match setup', href: '/setup' },
              { label: 'Timekeeper', href: '/timekeeper' },
              { label: 'Scorer', href: '/scorer' },
              { label: 'Scoresheet', href: '/scoresheet' },
              { label: 'Display', href: '/display' },
            ].map((item) => (
              <Button
                key={item.href}
                label={item.label}
                onPress={() => router.push(item.href as never)}
              />
            ))}
          </View>
        </Card>
      </View>
    </ScreenShell>
  );
}
