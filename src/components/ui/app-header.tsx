import { Link, usePathname } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { awayTeam, homeTeam } from '@/lib/match-data';
import { matchState } from '@/lib/scorer-data';

type NavIconType = 'setup' | 'timekeeper' | 'scorer' | 'scoresheet' | 'display';

type NavItem = {
  label: string;
  href: '/' | '/timekeeper' | '/scorer' | '/scoresheet' | '/display';
  match: string;
  icon: NavIconType;
};

const navItems: NavItem[] = [
  { label: 'Setup', href: '/', match: '/', icon: 'setup' },
  { label: 'Timekeeper', href: '/timekeeper', match: '/timekeeper', icon: 'timekeeper' },
  { label: 'Scorer', href: '/scorer', match: '/scorer', icon: 'scorer' },
  { label: 'Scoresheet', href: '/scoresheet', match: '/scoresheet', icon: 'scoresheet' },
  { label: 'Display', href: '/display', match: '/display', icon: 'display' },
];

type AppHeaderProps = {
  tone?: 'light' | 'dark';
  showSync?: boolean;
  showMatchPill?: boolean;
};

export function AppHeader({ tone = 'light', showSync = true, showMatchPill }: AppHeaderProps) {
  const pathname = usePathname();
  const isDark = tone === 'dark';
  const scorePill = showMatchPill ?? isDark;

  return (
    <View className={`border-b border-border ${isDark ? 'bg-[#101319]' : 'bg-surface'}`}>
      <View className="mx-auto w-full max-w-[1680px] px-4 py-3 md:px-8">
        <View className="flex-row items-center gap-3 md:gap-5">
          <Link href="/" asChild>
            <Pressable className="flex-row items-center gap-2.5">
              <View className="h-7 w-7 items-center justify-center rounded-full bg-accent">
                <View className="h-3.5 w-3.5 items-center justify-center rounded-full border-[2.5px] border-white">
                  <View className="h-0.5 w-0.5 rounded-full bg-white" />
                </View>
              </View>
              <Text className="text-[16px] font-bold tracking-tight text-foreground">Match Centre</Text>
            </Pressable>
          </Link>

          <View className="hidden flex-1 flex-row items-center gap-1 md:flex">
            {navItems.map((item) => {
              const active =
                item.href === '/'
                  ? pathname === '/' || pathname.startsWith('/setup')
                  : pathname.startsWith(item.match);
              return (
                <Link key={item.href} href={item.href} asChild>
                  <Pressable className="relative flex-row items-center gap-2 px-2.5 py-2.5">
                    <NavIcon type={item.icon} active={active} />
                    <Text
                      className={`text-sm font-medium ${
                        active ? 'text-foreground' : 'text-foreground-secondary'
                      }`}
                    >
                      {item.label}
                    </Text>
                    {active ? (
                      <View className="absolute -bottom-3 left-2 right-2 h-[2px] rounded-full bg-accent" />
                    ) : null}
                  </Pressable>
                </Link>
              );
            })}
          </View>

          <View className="ml-auto flex-row items-center gap-1.5 md:gap-2.5">
            {scorePill ? (
              <View className="hidden flex-row items-center gap-2 rounded-lg border border-border bg-surface-alt px-3 py-2 lg:flex">
                <View
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: homeTeam.color }}
                />
                <Text className="text-[13px] font-semibold text-foreground">
                  {homeTeam.short} {matchState.homeScore}–{matchState.awayScore} {awayTeam.short}
                </Text>
                <View
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: awayTeam.color }}
                />
                <View className="mx-1 h-4 w-px bg-border-strong" />
                <Text className="text-[13px] text-foreground-secondary">
                  {matchState.periodShort} {matchState.clock}
                </Text>
              </View>
            ) : null}

            {showSync ? (
              <View className="flex-row items-center gap-2 px-2 py-2">
                <View className="h-2 w-2 rounded-full bg-emerald-400" />
                <Text className="text-[13px] text-foreground-secondary">Live sync</Text>
              </View>
            ) : null}

            <Pressable className="hidden h-8 w-8 items-center justify-center rounded-lg sm:flex">
              <ExpandIcon />
            </Pressable>
            <Pressable className="hidden h-8 w-8 items-center justify-center rounded-lg sm:flex">
              <VolumeIcon />
            </Pressable>
          </View>
        </View>

        <ScrollNav pathname={pathname} />
      </View>
    </View>
  );
}

function NavIcon({ type, active }: { type: NavIconType; active?: boolean }) {
  const ring = active ? 'border-foreground' : 'border-foreground-muted';
  const bar = active ? 'bg-foreground' : 'bg-foreground-muted';

  if (type === 'setup') {
    return (
      <View className="h-4 w-4 justify-center gap-[3px]">
        <View className="flex-row items-center gap-[2px]">
          <View className={`h-[1.5px] w-[5px] rounded-full ${bar}`} />
          <View className={`h-[3px] w-[3px] rounded-full border ${ring}`} />
          <View className={`h-[1.5px] w-[3px] rounded-full ${bar}`} />
        </View>
        <View className="flex-row items-center gap-[2px]">
          <View className={`h-[1.5px] w-[3px] rounded-full ${bar}`} />
          <View className={`h-[3px] w-[3px] rounded-full border ${ring}`} />
          <View className={`h-[1.5px] w-[5px] rounded-full ${bar}`} />
        </View>
      </View>
    );
  }

  if (type === 'timekeeper') {
    return (
      <View className="h-4 w-4 items-center justify-center">
        <View className={`h-[13px] w-[13px] items-center justify-center rounded-full border-[1.5px] ${ring}`}>
          <View className={`h-[5px] w-[1.5px] rounded-full ${bar}`} />
        </View>
        <View className={`absolute top-0 h-[1.5px] w-2 rounded-full ${bar}`} />
      </View>
    );
  }

  if (type === 'scorer') {
    return (
      <View className="h-4 w-4 items-center">
        <View className={`mt-1 h-[11px] w-[11px] items-center justify-center gap-[2px] rounded-[2px] border-[1.5px] ${ring}`}>
          <View className={`h-[1.5px] w-[5px] rounded-full ${bar}`} />
          <View className={`h-[1.5px] w-[5px] rounded-full ${bar}`} />
        </View>
        <View className={`absolute top-0 h-[2.5px] w-[6px] rounded-full ${bar}`} />
      </View>
    );
  }

  if (type === 'scoresheet') {
    return (
      <View className={`h-[13px] w-[10px] items-center justify-center gap-[2px] rounded-[2px] border-[1.5px] ${ring}`}>
        <View className={`h-[1.5px] w-[5px] rounded-full ${bar}`} />
        <View className={`h-[1.5px] w-[5px] rounded-full ${bar}`} />
      </View>
    );
  }

  return (
    <View className="h-4 w-4 items-center justify-center">
      <View className={`h-[10px] w-[14px] rounded-[2px] border-[1.5px] ${ring}`} />
      <View className={`mt-[2px] h-[1.5px] w-2 rounded-full ${bar}`} />
    </View>
  );
}

function ExpandIcon() {
  return (
    <View className="relative h-3.5 w-3.5">
      <View className="absolute left-0 top-0 h-1.5 w-1.5 border-l-[1.5px] border-t-[1.5px] border-foreground-muted" />
      <View className="absolute right-0 top-0 h-1.5 w-1.5 border-r-[1.5px] border-t-[1.5px] border-foreground-muted" />
      <View className="absolute bottom-0 left-0 h-1.5 w-1.5 border-b-[1.5px] border-l-[1.5px] border-foreground-muted" />
      <View className="absolute bottom-0 right-0 h-1.5 w-1.5 border-b-[1.5px] border-r-[1.5px] border-foreground-muted" />
    </View>
  );
}

function VolumeIcon() {
  return (
    <View className="h-4 w-4 flex-row items-end justify-center gap-[2px]">
      <View className="h-[5px] w-[2px] rounded-sm bg-foreground-muted" />
      <View className="h-[9px] w-[2px] rounded-sm bg-foreground-muted" />
      <View className="h-[13px] w-[2px] rounded-sm bg-foreground-muted" />
    </View>
  );
}

function ScrollNav({ pathname }: { pathname: string }) {
  return (
    <View className="mt-2 flex-row flex-wrap gap-1 md:hidden">
      {navItems.map((item) => {
        const active =
          item.href === '/'
            ? pathname === '/' || pathname.startsWith('/setup')
            : pathname.startsWith(item.match);
        return (
          <Link key={item.href} href={item.href} asChild>
            <Pressable
              className={`flex-row items-center gap-1.5 rounded-md px-3 py-2 ${
                active ? 'bg-accent-soft' : 'bg-transparent'
              }`}
            >
              <NavIcon type={item.icon} active={active} />
              <Text
                className={`text-xs font-medium ${
                  active ? 'text-accent-text' : 'text-foreground-secondary'
                }`}
              >
                {item.label}
              </Text>
            </Pressable>
          </Link>
        );
      })}
    </View>
  );
}
