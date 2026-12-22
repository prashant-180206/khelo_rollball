import { Link, usePathname } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

type NavItem = {
  label: string;
  href: '/' | '/timekeeper' | '/scorer' | '/scoresheet' | '/display';
  match: string;
};

const navItems: NavItem[] = [
  { label: 'Setup', href: '/', match: '/' },
  { label: 'Timekeeper', href: '/timekeeper', match: '/timekeeper' },
  { label: 'Scorer', href: '/scorer', match: '/scorer' },
  { label: 'Scoresheet', href: '/scoresheet', match: '/scoresheet' },
  { label: 'Display', href: '/display', match: '/display' },
];

type AppHeaderProps = {
  tone?: 'light' | 'dark';
  showSync?: boolean;
};

export function AppHeader({ tone = 'light', showSync = true }: AppHeaderProps) {
  const pathname = usePathname();
  const isDark = tone === 'dark';

  return (
    <View
      className={`border-b px-4 py-3 md:px-5 ${
        isDark ? 'border-border bg-surface' : 'border-border bg-surface'
      }`}
    >
      <View className="mx-auto w-full max-w-[1680px] flex-row items-center gap-4">
        <Link href="/" asChild>
          <Pressable className="flex-row items-center gap-2.5">
            <View className="h-7 w-7 items-center justify-center rounded-md bg-accent">
              <Text className="text-[11px] font-bold text-white">RB</Text>
            </View>
            <Text className={`text-[15px] font-bold ${isDark ? 'text-foreground' : 'text-foreground'}`}>
              Match Centre
            </Text>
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
                <Pressable className="px-3 py-3">
                  <Text
                    className={`text-sm font-medium ${
                      active ? 'text-foreground' : 'text-foreground-secondary'
                    }`}
                  >
                    {item.label}
                  </Text>
                  <View
                    className={`mt-2 h-0.5 rounded-full ${active ? 'bg-accent' : 'bg-transparent'}`}
                  />
                </Pressable>
              </Link>
            );
          })}
        </View>

        <View className="ml-auto flex-row items-center gap-2">
          {showSync ? (
            <View className="flex-row items-center gap-2 rounded-lg px-2.5 py-2">
              <View className="h-2 w-2 rounded-full bg-success" />
              <Text className="text-[13px] text-foreground-secondary">Live sync</Text>
            </View>
          ) : null}
          <View className="h-9 w-9 items-center justify-center rounded-lg border border-border">
            <Text className="text-sm text-foreground-secondary">♪</Text>
          </View>
        </View>
      </View>

      <ScrollNav pathname={pathname} />
    </View>
  );
}

function ScrollNav({ pathname }: { pathname: string }) {
  return (
    <View className="mt-2 flex-row gap-1 md:hidden">
      {navItems.map((item) => {
        const active =
          item.href === '/'
            ? pathname === '/' || pathname.startsWith('/setup')
            : pathname.startsWith(item.match);
        return (
          <Link key={item.href} href={item.href} asChild>
            <Pressable
              className={`rounded-md px-3 py-2 ${active ? 'bg-accent-soft' : 'bg-transparent'}`}
            >
              <Text className={`text-xs font-medium ${active ? 'text-accent-text' : 'text-foreground-secondary'}`}>
                {item.label}
              </Text>
            </Pressable>
          </Link>
        );
      })}
    </View>
  );
}
