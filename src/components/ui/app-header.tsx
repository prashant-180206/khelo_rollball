import { Link, usePathname } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { RoleBadge } from '@/components/auth/role-badge';
import { useAuth } from '@/context/auth-context';
import { useActiveMatch } from '@/hooks/use-active-match';

type NavIconType = 'home' | 'setup' | 'timekeeper' | 'scorer' | 'scoresheet' | 'display';

type NavItem = {
  label: string;
  href: '/' | '/tournament/setup' | '/setup' | '/timekeeper' | '/scorer' | '/scoresheet' | '/display';
  match: string;
  icon: NavIconType;
};

const navItems: NavItem[] = [
  { label: 'Start', href: '/', match: '/', icon: 'home' },
  { label: 'Tournament', href: '/tournament/setup', match: '/tournament', icon: 'setup' },
  { label: 'Setup', href: '/setup', match: '/setup', icon: 'setup' },
  { label: 'Timekeeper', href: '/timekeeper', match: '/timekeeper', icon: 'timekeeper' },
  { label: 'Scorer', href: '/scorer', match: '/scorer', icon: 'scorer' },
  { label: 'Scoresheet', href: '/scoresheet', match: '/scoresheet', icon: 'scoresheet' },
  { label: 'Display', href: '/display', match: '/display', icon: 'display' },
];

const PRIMARY_NAV_COUNT = 4;
const primaryNavItems = navItems.slice(0, PRIMARY_NAV_COUNT);
const overflowNavItems = navItems.slice(PRIMARY_NAV_COUNT);

type AppHeaderProps = {
  tone?: 'light' | 'dark';
  showMatchPill?: boolean;
};

type MenuMode = 'more' | 'menu' | null;

export function AppHeader({ tone = 'light', showMatchPill }: AppHeaderProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { match } = useActiveMatch();
  const [menuMode, setMenuMode] = useState<MenuMode>(null);
  const isDark = tone === 'dark';
  const scorePill = showMatchPill ?? isDark;

  const isActive = (item: NavItem) =>
    item.href === '/'
      ? pathname === '/'
      : pathname === item.match || pathname.startsWith(`${item.match}/`);

  const overflowActive = overflowNavItems.some(isActive);

  return (
    <View className={`relative z-50 border-b border-border ${isDark ? 'bg-[#101319]' : 'bg-surface'}`}>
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

          <View className="hidden flex-1 flex-row items-center gap-0.5 lg:flex">
            {primaryNavItems.map((item) => {
              const active = isActive(item);
              return (
                <Link key={item.href} href={item.href as never} asChild>
                  <Pressable className="relative flex-row items-center gap-1.5 px-2 py-2.5">
                    <NavIcon type={item.icon} active={active} />
                    <Text
                      className={`text-[13px] font-medium ${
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

            {overflowNavItems.length ? (
              <View className="relative z-50">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="More navigation options"
                  onPress={() => setMenuMode(menuMode === 'more' ? null : 'more')}
                  className={`flex-row items-center gap-1.5 rounded-lg px-2 py-2.5 ${
                    menuMode === 'more' ? 'bg-accent-soft' : ''
                  }`}
                >
                  <Text
                    className={`text-[13px] font-medium ${
                      overflowActive || menuMode === 'more'
                        ? 'text-foreground'
                        : 'text-foreground-secondary'
                    }`}
                  >
                    More
                  </Text>
                  <View className="mt-[-2px] h-2 w-2 rotate-45 border-b border-r border-foreground-muted" />
                  {overflowActive ? (
                    <View className="absolute right-0 top-1 h-1.5 w-1.5 rounded-full bg-accent" />
                  ) : null}
                </Pressable>

                {menuMode === 'more' ? (
                  <MenuPanel
                    mode="more"
                    onClose={() => setMenuMode(null)}
                    isActive={isActive}
                    className="absolute left-0 top-full mt-1 w-56"
                  />
                ) : null}
              </View>
            ) : null}
          </View>

          <View className="ml-auto flex-row items-center gap-1.5 md:gap-2.5">
            {scorePill && match ? (
              <View className="hidden flex-row items-center gap-2 rounded-lg border border-border bg-surface-alt px-3 py-2 xl:flex">
                <View
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: match.home.color }}
                />
                <Text className="text-[13px] font-semibold text-foreground">
                  {match.home.short} {match.home.score}–{match.away.score} {match.away.short}
                </Text>
                <View
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: match.away.color }}
                />
                <View className="mx-1 h-4 w-px bg-border-strong" />
                <Text className="text-[13px] text-foreground-secondary">
                  {match.state.periodShort} {match.state.clock}
                </Text>
              </View>
            ) : null}

            {user ? (
              <Link href="/dashboard" asChild>
                <Pressable className="flex-row items-center gap-2.5 rounded-lg border border-border-strong bg-surface px-2 py-1.5 sm:px-2.5">
                  <View className="h-7 w-7 items-center justify-center rounded-full bg-accent">
                    <Text className="text-[11px] font-bold text-white">
                      {user.name
                        .split(' ')
                        .slice(0, 2)
                        .map((part) => part[0]?.toUpperCase())
                        .join('')}
                    </Text>
                  </View>
                  <View className="hidden sm:flex">
                    <Text className="max-w-[140px] text-xs font-semibold text-foreground" numberOfLines={1}>
                      {user.name}
                    </Text>
                    <RoleBadge role={user.role} small />
                  </View>
                </Pressable>
              </Link>
            ) : (
              <>
                <Link href="/auth/login" asChild>
                  <Pressable className="hidden rounded-lg border border-border-strong bg-surface px-3 py-2 sm:flex">
                    <Text className="text-[13px] font-semibold text-foreground">Sign in</Text>
                  </Pressable>
                </Link>
                <Link href="/auth/signup" asChild>
                  <Pressable className="hidden rounded-lg border border-accent bg-accent px-3 py-2 md:flex">
                    <Text className="text-[13px] font-semibold text-white">Team admin sign up</Text>
                  </Pressable>
                </Link>
              </>
            )}

            <View className="relative z-50 lg:hidden">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open navigation menu"
                onPress={() => setMenuMode(menuMode === 'menu' ? null : 'menu')}
                className={`flex-row items-center gap-2 rounded-lg border px-2.5 py-2 ${
                  menuMode === 'menu'
                    ? 'border-accent bg-accent-soft'
                    : 'border-border-strong bg-surface'
                }`}
              >
                <View className="gap-1">
                  <View
                    className={`h-[1.5px] w-4 rounded-full ${
                      menuMode === 'menu' ? 'bg-accent' : 'bg-foreground'
                    }`}
                  />
                  <View
                    className={`h-[1.5px] w-4 rounded-full ${
                      menuMode === 'menu' ? 'bg-accent' : 'bg-foreground'
                    }`}
                  />
                  <View
                    className={`h-[1.5px] w-4 rounded-full ${
                      menuMode === 'menu' ? 'bg-accent' : 'bg-foreground'
                    }`}
                  />
                </View>
                <Text
                  className={`text-[13px] font-semibold ${
                    menuMode === 'menu' ? 'text-accent-text' : 'text-foreground'
                  }`}
                >
                  Menu
                </Text>
              </Pressable>

              {menuMode === 'menu' ? (
                <MenuPanel
                  mode="menu"
                  onClose={() => setMenuMode(null)}
                  isActive={isActive}
                  className="absolute right-0 top-full mt-2 w-64"
                />
              ) : null}
            </View>
          </View>
        </View>
      </View>

    </View>
  );
}

function MenuPanel({
  mode,
  onClose,
  isActive,
  className = '',
}: {
  mode: Exclude<MenuMode, null>;
  onClose: () => void;
  isActive: (item: NavItem) => boolean;
  className?: string;
}) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { height } = useWindowDimensions();
  const items = mode === 'more' ? overflowNavItems : navItems;
  const isLinkActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <View
      className={`z-50 overflow-hidden rounded-card border border-border bg-surface ${className}`}
    >
      <View className="flex-row items-center justify-between gap-3 border-b border-border px-4 py-2.5">
        <Text className="text-sm font-semibold text-foreground">
          {mode === 'more' ? 'More options' : 'Menu'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close navigation menu"
          onPress={onClose}
          className="h-7 w-7 items-center justify-center rounded-md"
        >
          <Text className="text-base font-semibold text-foreground-muted">×</Text>
        </Pressable>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 8, gap: 2 }}
        style={{ maxHeight: Math.max(200, height - 170) }}
      >
        {mode === 'menu' ? (
          <Text className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[1px] text-foreground-muted">
            Match centre
          </Text>
        ) : null}

        {items.map((item) => {
          const active = isActive(item);
          return (
            <Link key={item.href} href={item.href as never} asChild>
              <Pressable
                onPress={onClose}
                className={`flex-row items-center gap-3 rounded-lg px-3 py-2.5 ${
                  active ? 'bg-accent-soft' : ''
                }`}
              >
                <NavIcon type={item.icon} active={active} />
                <Text
                  className={`text-[13px] font-medium ${
                    active ? 'text-accent-text' : 'text-foreground'
                  }`}
                >
                  {item.label}
                </Text>
              </Pressable>
            </Link>
          );
        })}

        {mode === 'menu' ? (
          <View className="mt-2 gap-1 border-t border-border px-1 pt-3">
            <Text className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[1px] text-foreground-muted">
              Account
            </Text>
            {user ? (
              <>
                <MenuLink
                  label="Workspace dashboard"
                  href="/dashboard"
                  active={isLinkActive('/dashboard')}
                  onPress={onClose}
                />
                <MenuLink
                  label="Profile & permissions"
                  href="/profile"
                  active={isLinkActive('/profile')}
                  onPress={onClose}
                />
              </>
            ) : (
              <>
                <MenuLink
                  label="Sign in"
                  href="/auth/login"
                  active={isLinkActive('/auth/login')}
                  onPress={onClose}
                />
                <MenuLink
                  label="Team admin sign up"
                  href="/auth/signup"
                  active={isLinkActive('/auth/signup')}
                  onPress={onClose}
                />
              </>
            )}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function MenuLink({
  label,
  href,
  active,
  onPress,
}: {
  label: string;
  href: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Link href={href as never} asChild>
      <Pressable
        onPress={onPress}
        className={`flex-row items-center justify-between gap-3 rounded-lg px-3 py-2.5 ${
          active ? 'bg-accent-soft' : ''
        }`}
      >
        <Text
          className={`text-[13px] font-medium ${
            active ? 'text-accent-text' : 'text-foreground'
          }`}
        >
          {label}
        </Text>
        <Text className={`text-xs ${active ? 'text-accent-text' : 'text-foreground-muted'}`}>
          →
        </Text>
      </Pressable>
    </Link>
  );
}

function NavIcon({ type, active }: { type: NavIconType; active?: boolean }) {
  const ring = active ? 'border-foreground' : 'border-foreground-muted';
  const bar = active ? 'bg-foreground' : 'bg-foreground-muted';

  if (type === 'home') {
    return (
      <View className="h-4 w-4 items-center justify-center">
        <View className={`h-[7px] w-[11px] rounded-t-[2px] border-b-0 border-[1.5px] ${ring}`} />
        <View className={`-mt-[1px] h-[3px] w-[13px] rounded-[1px] border-[1.5px] ${ring}`} />
      </View>
    );
  }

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

export function ExpandIcon() {
  return (
    <View className="relative h-3.5 w-3.5">
      <View className="absolute left-0 top-0 h-1.5 w-1.5 border-l-[1.5px] border-t-[1.5px] border-foreground-muted" />
      <View className="absolute right-0 top-0 h-1.5 w-1.5 border-r-[1.5px] border-t-[1.5px] border-foreground-muted" />
      <View className="absolute bottom-0 left-0 h-1.5 w-1.5 border-b-[1.5px] border-l-[1.5px] border-foreground-muted" />
      <View className="absolute bottom-0 right-0 h-1.5 w-1.5 border-b-[1.5px] border-r-[1.5px] border-foreground-muted" />
    </View>
  );
}

export function VolumeIcon() {
  return (
    <View className="h-4 w-4 flex-row items-end justify-center gap-[2px]">
      <View className="h-[5px] w-[2px] rounded-sm bg-foreground-muted" />
      <View className="h-[9px] w-[2px] rounded-sm bg-foreground-muted" />
      <View className="h-[13px] w-[2px] rounded-sm bg-foreground-muted" />
    </View>
  );
}
