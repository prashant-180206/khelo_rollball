import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { RoleBadge, RoleMark } from '@/components/auth/role-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ScreenShell } from '@/components/ui/screen-shell';
import { SectionCard } from '@/components/ui/section-card';
import { useAuth } from '@/context/auth-context';
import { useTournament } from '@/context/tournament-context';
import { useActiveMatch } from '@/hooks/use-active-match';
import {
  ROLE_LIST,
  ROLE_META,
  type PermissionKey,
} from '@/lib/auth-data';

function HeroAction({
  label,
  onPress,
  subtle,
}: {
  label: string;
  onPress: () => void;
  subtle?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`h-10 items-center justify-center rounded-lg px-4 ${
        subtle ? 'bg-transparent' : 'border border-white/25 bg-white/5'
      }`}
    >
      <Text className={`text-sm font-semibold ${subtle ? 'text-white/70' : 'text-white'}`}>
        {label}
      </Text>
    </Pressable>
  );
}

const features = [
  {
    no: '01',
    title: 'Team & player registry',
    body: 'Team admins create their team profile, register players, maintain squad status and submit for committee approval.',
  },
  {
    no: '02',
    title: 'Role-based access',
    body: 'Five roles — player, team admin, coach, match admin and match handling committee — each with a tailored workspace.',
  },
  {
    no: '03',
    title: 'Tournament & match setup',
    body: 'Tournament setup picks the format, generates random fixtures and loads competition defaults into match setup. Venues and fixture dates can be added later.',
  },
  {
    no: '04',
    title: 'Timekeeper & scorer',
    body: 'Period flow, countdown clock, live scoreboard, possession, fouls, cards, substitutions and a timestamped feed.',
  },
  {
    no: '05',
    title: 'Official scoresheet',
    body: 'Two-page Roll Ball scoresheet with verification checks, digital sign-off, lock and print / PDF export.',
  },
  {
    no: '06',
    title: 'Arena display',
    body: 'Full-screen match-day scoreboard with team colours, period summary and a distraction-free display mode.',
  },
];

const steps = [
  {
    no: '1',
    title: 'Create a team admin account',
    body: 'Team admins self-register with their account details and team information. The team is then reviewed by the match handling committee.',
  },
  {
    no: '2',
    title: 'Register the team & players',
    body: 'Complete the team profile, add every player with jersey number and position, and keep status current for match eligibility.',
  },
  {
    no: '3',
    title: 'Configure the tournament & play',
    body: 'The tournament manager selects teams, generates random fixtures and adds venues and dates. Match admins assign officials, then the table runs timekeeping, live scoring, scoresheet sign-off and arena display.',
  },
];

const projectDetails: { label: string; value: string }[] = [
  { label: 'Sport', value: 'Roll Ball · 6-a-side · 40 m × 20 m court' },
  { label: 'Categories', value: 'Men & Women · Senior, Junior, Sub-Junior, Mini' },
  { label: 'Platform', value: 'Expo / React Native · iOS, Android & web' },
];

const permissionGroups: { role: keyof typeof ROLE_META; permissions: PermissionKey[] }[] = [
  { role: 'team_admin', permissions: ROLE_META.team_admin.permissions },
  { role: 'match_admin', permissions: ROLE_META.match_admin.permissions },
  { role: 'committee', permissions: ROLE_META.committee.permissions },
];

export default function StartScreen() {
  const { user } = useAuth();
  const { tournament } = useTournament();
  const { match } = useActiveMatch();
  const competitionLabel = tournament.name || 'Roll Ball Competition';
  const currentFixture = match
    ? `${match.meta.stage} · Match #${match.meta.matchNo} · ${match.meta.date || 'Date TBD'} ${match.meta.startTime}`
    : 'No match selected';
  const currentVenue = match?.meta.venue || tournament.primaryVenue || 'Venue not set';

  return (
    <ScreenShell tone="light" contentClassName="pb-16">
      <View className="gap-8">
        <View className="overflow-hidden rounded-2xl bg-[#0c0e12]">
          <View className="flex-col gap-8 p-6 md:p-10 xl:flex-row xl:items-center">
            <View className="flex-1 gap-5">
              <View className="self-start rounded-full border border-white/15 bg-white/5 px-3 py-1">
                <Text className="text-[11px] font-semibold uppercase tracking-[1.5px] text-white/70">
                  {competitionLabel}
                </Text>
              </View>
              <View className="gap-3">
                <Text className="text-3xl font-bold tracking-tight text-white md:text-5xl">
                  Khelo Roll Ball{'\n'}
                  <Text className="text-blue-400">Match Centre</Text>
                </Text>
                <Text className="max-w-2xl text-sm leading-6 text-white/70 md:text-base md:leading-7">
                  A complete competition workspace for Roll Ball: team registration, player
                  rosters, role management, match setup, live scoring, timekeeping, official
                  scoresheets and arena display.
                </Text>
              </View>

              <View className="flex-row flex-wrap gap-2.5">
                {user ? (
                  <Button
                    label="Open my workspace"
                    variant="primary"
                    className="min-w-[190px]"
                    onPress={() => router.push('/dashboard')}
                  />
                ) : (
                  <>
                    <Button
                      label="Team admin sign up"
                      variant="primary"
                      className="min-w-[190px]"
                      onPress={() => router.push('/auth/signup')}
                    />
                    <HeroAction label="Sign in" onPress={() => router.push('/auth/login')} />
                  </>
                )}
                <HeroAction
                  label="Explore match console"
                  subtle
                  onPress={() => router.push('/setup' as never)}
                />
              </View>

              {user ? (
                <View className="flex-row flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
                  <RoleBadge role={user.role} small />
                  <Text className="text-xs text-white/70">
                    Signed in as {user.name} · {ROLE_META[user.role].label}
                  </Text>
                </View>
              ) : null}
            </View>

            <View className="w-full gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 xl:w-[340px] xl:p-5">
              <Text className="text-[11px] font-semibold uppercase tracking-[1.5px] text-white/50">
                Project at a glance
              </Text>
              {[
                ['Competition', match?.meta.competition || competitionLabel],
                ['Venue', currentVenue],
                ['Match day', match ? `${match.meta.date || 'TBD'} · ${match.meta.startTime || 'TBD'}` : 'No match selected'],
                ['Category', match ? `${match.meta.category} · ${match.meta.ageGroup}` : 'Not set'],
                ['User roles', '5 role-based workspaces'],
              ].map(([label, value]) => (
                <View key={label} className="gap-0.5 border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
                  <Text className="text-[11px] uppercase tracking-[1px] text-white/45">{label}</Text>
                  <Text className="text-sm font-medium text-white/90">{value}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        <View className="flex-row flex-wrap gap-3">
          {[
            { value: '5', label: 'User roles with dedicated screens' },
            { value: '6', label: 'Core platform modules' },
            { value: '3', label: 'Tournament fixture formats' },
            { value: '4', label: 'Step match setup wizard' },
            { value: '2', label: 'Page official scoresheet' },
          ].map((item) => (
            <View
              key={item.label}
              className="min-w-[150px] flex-1 rounded-xl border border-border bg-surface p-4"
            >
              <Text className="text-2xl font-bold tracking-tight text-foreground">{item.value}</Text>
              <Text className="mt-1 text-xs leading-5 text-foreground-muted">{item.label}</Text>
            </View>
          ))}
        </View>

        <View className="gap-4">
          <View className="gap-1">
            <Text className="text-[12px] font-semibold uppercase tracking-[1.5px] text-accent-text">
              Project details
            </Text>
            <Text className="text-2xl font-semibold tracking-tight text-foreground">
              Everything the competition needs, in one place
            </Text>
          </View>
          <View className="flex-row flex-wrap gap-3">
            {features.map((feature) => (
              <View
                key={feature.no}
                className="min-w-[280px] flex-1 rounded-xl border border-border bg-surface p-5"
              >
                <View className="flex-row items-center gap-3">
                  <View className="h-8 w-8 items-center justify-center rounded-lg bg-accent-soft">
                    <Text className="text-xs font-bold text-accent-text">{feature.no}</Text>
                  </View>
                  <Text className="flex-1 text-base font-semibold text-foreground">
                    {feature.title}
                  </Text>
                </View>
                <Text className="mt-3 text-[13px] leading-6 text-foreground-secondary">
                  {feature.body}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View className="gap-4">
          <View className="gap-1">
            <Text className="text-[12px] font-semibold uppercase tracking-[1.5px] text-accent-text">
              Roles & access
            </Text>
            <Text className="text-2xl font-semibold tracking-tight text-foreground">
              Built for every person on match day
            </Text>
            <Text className="max-w-2xl text-sm leading-6 text-foreground-secondary">
              Each user gets a role with a clear set of permissions. The match handling committee
              can reassign roles, approve teams and audit the competition.
            </Text>
          </View>
          <View className="flex-row flex-wrap gap-3">
            {ROLE_LIST.map((role) => (
              <Card key={role.id} className="min-w-[280px] flex-1 overflow-hidden p-0">
                <View className={`h-1 w-full ${role.barClass}`} />
                <View className="gap-3 p-5">
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="flex-row items-center gap-3">
                      <RoleMark role={role.id} />
                      <View className="flex-1">
                        <Text className="text-base font-semibold text-foreground">{role.label}</Text>
                        <Text className="text-xs text-foreground-muted">{role.tagline}</Text>
                      </View>
                    </View>
                  </View>
                  <Text className="text-[13px] leading-6 text-foreground-secondary">
                    {role.description}
                  </Text>
                  <View className="gap-1.5 border-t border-border pt-3">
                    {role.responsibilities.map((item) => (
                      <View key={item} className="flex-row items-start gap-2">
                        <Text className={`text-xs font-bold ${role.textClass}`}>✓</Text>
                        <Text className="flex-1 text-xs leading-5 text-foreground-secondary">
                          {item}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              </Card>
            ))}
          </View>
        </View>

        <View className="flex-col gap-4 lg:flex-row">
          <SectionCard title="How it works" subtitle="3 steps" className="flex-1">
            <View className="gap-4">
              {steps.map((step) => (
                <View key={step.no} className="flex-row gap-3">
                  <View className="h-7 w-7 items-center justify-center rounded-full bg-accent-soft">
                    <Text className="text-xs font-bold text-accent-text">{step.no}</Text>
                  </View>
                  <View className="flex-1 gap-1">
                    <Text className="text-sm font-semibold text-foreground">{step.title}</Text>
                    <Text className="text-[13px] leading-5 text-foreground-secondary">
                      {step.body}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </SectionCard>

          <SectionCard title="Project information" subtitle="Match Centre" className="flex-1">
            <View>
              {[
                { label: 'Competition', value: competitionLabel },
                { label: 'Venue', value: currentVenue },
                { label: 'Current fixture', value: currentFixture },
                ...projectDetails,
              ].map((row) => (
                <View
                  key={row.label}
                  className="flex-row items-start justify-between gap-4 border-b border-border py-3 last:border-b-0"
                >
                  <Text className="text-[13px] text-foreground-muted">{row.label}</Text>
                  <Text className="max-w-[62%] text-right text-[13px] font-medium text-foreground">
                    {row.value}
                  </Text>
                </View>
              ))}
            </View>
          </SectionCard>
        </View>

        <View className="flex-col gap-4 lg:flex-row">
          <SectionCard title="Permission highlights" subtitle="Role management" className="flex-1">
            <View className="flex-row flex-wrap gap-4">
              {permissionGroups.map((group) => (
                <Pressable
                  key={group.role}
                  onPress={() => router.push(user ? '/roles' : '/auth/login')}
                  className="min-w-[180px] flex-1 gap-2 rounded-lg border border-border bg-surface-alt/60 p-3"
                >
                  <RoleBadge role={group.role} small />
                  <Text className="text-xs leading-5 text-foreground-secondary">
                    {group.permissions.length} permissions ·{' '}
                    {ROLE_META[group.role].responsibilities[0]}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text className="mt-4 text-xs leading-5 text-foreground-muted">
              Sign in to open the full role directory, change user roles and invite new members.
            </Text>
          </SectionCard>
        </View>

        <View className="flex-col items-start justify-between gap-4 rounded-2xl border border-accent/25 bg-accent-soft p-6 md:flex-row md:items-center md:p-8">
          <View className="flex-1 gap-1.5">
            <Text className="text-xl font-semibold tracking-tight text-foreground">
              {user ? 'Your workspace is ready' : 'Ready to register your team?'}
            </Text>
            <Text className="max-w-xl text-sm leading-6 text-foreground-secondary">
              {user
                ? 'Continue to your role-based dashboard to manage your team, players and match operations.'
                : 'Create a team admin account to register your team and squad. Player, coach, match admin and committee accounts are added by invitation.'}
            </Text>
          </View>
          <View className="flex-row flex-wrap gap-2">
            {user ? (
              <>
                <Button
                  label="Open workspace"
                  variant="primary"
                  onPress={() => router.push('/dashboard')}
                />
                <Button label="Profile" onPress={() => router.push('/profile')} />
              </>
            ) : (
              <>
                <Button
                  label="Team admin sign up"
                  variant="primary"
                  onPress={() => router.push('/auth/signup')}
                />
                <Button label="Sign in" onPress={() => router.push('/auth/login')} />
              </>
            )}
          </View>
        </View>
      </View>
    </ScreenShell>
  );
}
