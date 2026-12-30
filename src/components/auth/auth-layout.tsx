import { Link, usePathname } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { ScreenShell } from '@/components/ui/screen-shell';
import { useTournament } from '@/context/tournament-context';
import { ROLE_LIST } from '@/lib/auth-data';

type AuthLayoutProps = {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
};

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  const pathname = usePathname();
  const { tournament } = useTournament();
  return (
    <ScreenShell tone="light" showHeader={false} contentClassName="pb-16">
      <View className="gap-6">
        <View className="flex-row flex-wrap items-center justify-between gap-3">
          <Link href="/" asChild>
            <Pressable className="flex-row items-center gap-2.5">
              <View className="h-8 w-8 items-center justify-center rounded-full bg-accent">
                <View className="h-4 w-4 items-center justify-center rounded-full border-[2.5px] border-white">
                  <View className="h-0.5 w-0.5 rounded-full bg-white" />
                </View>
              </View>
              <View>
                <Text className="text-[15px] font-bold tracking-tight text-foreground">
                  Khelo Roll Ball
                </Text>
                <Text className="text-[11px] font-medium uppercase tracking-[1.5px] text-foreground-muted">
                  Match Centre
                </Text>
              </View>
            </Pressable>
          </Link>
          <View className="flex-row items-center gap-2">
            <Link href="/" asChild>
              <Pressable className="px-2 py-2">
                <Text className="text-[13px] font-medium text-foreground-secondary">
                  ← Project overview
                </Text>
              </Pressable>
            </Link>
            {pathname !== '/auth/login' ? (
              <Link href="/auth/login" asChild>
                <Pressable className="rounded-lg border border-border-strong bg-surface px-3 py-2">
                  <Text className="text-[13px] font-semibold text-foreground">Sign in</Text>
                </Pressable>
              </Link>
            ) : null}
          </View>
        </View>

        <View className="flex-col gap-6 lg:flex-row lg:items-start">
          <View className="w-full overflow-hidden rounded-2xl bg-[#0c0e12] p-6 lg:flex-1 lg:p-8">
            <View className="gap-5">
              <View className="self-start rounded-full border border-white/15 bg-white/5 px-3 py-1">
                <Text className="text-[11px] font-semibold uppercase tracking-[1.5px] text-white/70">
                  {tournament.name || 'Roll Ball Competition'}
                </Text>
              </View>
              <View className="gap-2">
                <Text className="text-2xl font-semibold tracking-tight text-white md:text-3xl">
                  One platform for teams, officials and the match committee.
                </Text>
                <Text className="text-sm leading-6 text-white/65">
                  Register your team, enrol players, assign officials and run every fixture from
                  first whistle to the signed scoresheet.
                </Text>
              </View>

              <View className="gap-2.5">
                {ROLE_LIST.map((role) => (
                  <View
                    key={role.id}
                    className="flex-row items-start gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5"
                  >
                    <View
                      className={`mt-0.5 h-8 w-8 items-center justify-center rounded-lg ${role.barClass}`}
                    >
                      <Text className="text-[11px] font-bold text-white">{role.initials}</Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-[13px] font-semibold text-white">{role.label}</Text>
                      <Text className="text-xs leading-5 text-white/55">{role.tagline}</Text>
                    </View>
                  </View>
                ))}
              </View>

              <View className="border-t border-white/10 pt-4">
                {tournament.primaryVenue ? (
                  <Text className="text-xs text-white/50">{tournament.primaryVenue}</Text>
                ) : null}
              </View>
            </View>
          </View>

          <View className="w-full lg:w-[520px]">
            <View className="rounded-2xl border border-border bg-surface p-5 md:p-6">
              <View className="gap-1">
                <Text className="text-xl font-semibold tracking-tight text-foreground">{title}</Text>
                <Text className="text-sm leading-5 text-foreground-secondary">{subtitle}</Text>
              </View>
              <View className="mt-5 gap-4">{children}</View>
              {footer ? (
                <View className="mt-5 border-t border-border pt-4">{footer}</View>
              ) : null}
            </View>
          </View>
        </View>
      </View>
    </ScreenShell>
  );
}
