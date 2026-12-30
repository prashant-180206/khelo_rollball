import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { AuthRequired } from '@/components/auth/auth-required';
import { InitialsAvatar, RoleBadge, RoleMark, StatusPill } from '@/components/auth/role-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeading, SectionTitle } from '@/components/ui/page-heading';
import { ScreenShell } from '@/components/ui/screen-shell';
import { useAuth } from '@/context/auth-context';
import {
  PERMISSION_LABELS,
  ROLE_META,
  USER_STATUS_META,
  hasPermission,
} from '@/lib/auth-data';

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

export default function ProfileScreen() {
  const { user, currentTeam, currentPlayers, teamName, logout } = useAuth();

  if (!user) {
    return <AuthRequired title="Sign in to view your profile" />;
  }

  const meta = ROLE_META[user.role];
  const statusMeta = USER_STATUS_META[user.status];

  return (
    <ScreenShell tone="light" contentClassName="pb-16">
      <View className="gap-5">
        <PageHeading
          backHref="/dashboard"
          backLabel="Workspace"
          eyebrow="Account"
          title="Profile & permissions"
          subtitle="Your account details, assigned role and what you can access in Match Centre."
        />

        <View className="flex-col gap-4 lg:flex-row">
          <View className="flex-1 gap-4">
            <Card className="overflow-hidden p-0">
              <View className={`h-1 w-full ${meta.barClass}`} />
              <View className="gap-4 p-5">
                <View className="flex-row flex-wrap items-center gap-4">
                  <InitialsAvatar name={user.name} size="lg" />
                  <View className="flex-1 gap-1">
                    <Text className="text-xl font-semibold tracking-tight text-foreground">
                      {user.name}
                    </Text>
                    <Text className="text-[13px] text-foreground-secondary">{user.email}</Text>
                    <View className="mt-1 flex-row flex-wrap items-center gap-2">
                      <RoleBadge role={user.role} />
                      <StatusPill label={statusMeta.label} className={statusMeta.className} />
                    </View>
                  </View>
                </View>
                <View>
                  <InfoRow label="Phone" value={user.phone || 'Not provided'} />
                  <InfoRow label="Role" value={meta.label} />
                  <InfoRow label="Team" value={user.teamId ? teamName(user.teamId) : 'Competition office'} />
                  <InfoRow label="Account status" value={statusMeta.label} />
                  <InfoRow label="Member since" value={user.joinedOn} />
                </View>
              </View>
            </Card>

            {currentTeam ? (
              <Card className="gap-3">
                <SectionTitle
                  title="Linked team"
                  subtitle={currentTeam.name}
                  action={<Button label="Open team" onPress={() => router.push('/team' as never)} />}
                />
                <View className="flex-row flex-wrap gap-2">
                  <View className="rounded-full border border-border bg-surface-alt px-2.5 py-1">
                    <Text className="text-[11px] font-medium text-foreground-secondary">
                      {currentTeam.shortCode}
                    </Text>
                  </View>
                  <View className="rounded-full border border-border bg-surface-alt px-2.5 py-1">
                    <Text className="text-[11px] font-medium text-foreground-secondary">
                      {currentTeam.city}, {currentTeam.state}
                    </Text>
                  </View>
                  <View className="rounded-full border border-border bg-surface-alt px-2.5 py-1">
                    <Text className="text-[11px] font-medium text-foreground-secondary">
                      {currentPlayers.length} players
                    </Text>
                  </View>
                </View>
                <View className="flex-row flex-wrap gap-2">
                  <Button label="Team information" onPress={() => router.push('/team' as never)} />
                  <Button label="Player roster" onPress={() => router.push('/team/players')} />
                  {hasPermission(user.role, 'player.register') ? (
                    <Button
                      label="Register player"
                      variant="primary"
                      onPress={() => router.push('/team/players/register')}
                    />
                  ) : null}
                </View>
              </Card>
            ) : null}
          </View>

          <View className="w-full gap-4 lg:w-[350px]">
            <Card className="gap-3">
              <View className="flex-row items-center gap-3">
                <RoleMark role={user.role} />
                <View className="flex-1">
                  <Text className="text-[15px] font-semibold text-foreground">{meta.label}</Text>
                  <Text className="text-xs text-foreground-muted">{meta.tagline}</Text>
                </View>
              </View>
              <Text className="text-[13px] leading-6 text-foreground-secondary">
                {meta.description}
              </Text>
              <View className="gap-2 border-t border-border pt-3">
                {meta.permissions.map((permission) => (
                  <View key={permission} className="flex-row items-start gap-2">
                    <Text className={`text-xs font-bold ${meta.textClass}`}>✓</Text>
                    <Text className="flex-1 text-[13px] leading-5 text-foreground-secondary">
                      {PERMISSION_LABELS[permission]}
                    </Text>
                  </View>
                ))}
              </View>
            </Card>

            <Card className="gap-3">
              <SectionTitle title="Workspace shortcuts" />
              <Button label="Workspace dashboard" onPress={() => router.push('/dashboard')} />
              <Button label="Role directory" onPress={() => router.push('/roles')} />
              {hasPermission(user.role, 'committee.desk') ? (
                <Button label="Committee desk" onPress={() => router.push('/committee')} />
              ) : null}
              {hasPermission(user.role, 'match.schedule') ? (
                <Button label="Match operations" onPress={() => router.push('/match-admin')} />
              ) : null}
            </Card>

            <Button
              label="Sign out"
              variant="danger"
              onPress={() => {
                logout();
                router.replace('/');
              }}
            />
          </View>
        </View>
      </View>
    </ScreenShell>
  );
}
