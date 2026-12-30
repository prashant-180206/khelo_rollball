import { Link } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

type PageHeadingProps = {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  backHref?:
    | '/'
    | '/dashboard'
    | '/team'
    | '/team/players'
    | '/roles'
    | '/setup'
    | '/profile'
    | '/tournament/setup'
    | '/tournament/venues';
  backLabel?: string;
  actions?: React.ReactNode;
};

export function PageHeading({
  eyebrow,
  title,
  subtitle,
  backHref,
  backLabel = 'Back',
  actions,
}: PageHeadingProps) {
  return (
    <View className="gap-3">
      {backHref ? (
        <Link href={backHref as never} asChild>
          <Pressable className="self-start">
            <Text className="text-[13px] font-medium text-accent-text">← {backLabel}</Text>
          </Pressable>
        </Link>
      ) : null}
      <View className="flex-row flex-wrap items-end justify-between gap-4">
        <View className="flex-1 gap-1">
          {eyebrow ? <Text className="text-[13px] text-foreground-muted">{eyebrow}</Text> : null}
          <Text className="text-2xl font-semibold tracking-tight text-foreground md:text-[28px]">
            {title}
          </Text>
          {subtitle ? (
            <Text className="max-w-2xl text-sm leading-6 text-foreground-secondary">
              {subtitle}
            </Text>
          ) : null}
        </View>
        {actions ? <View className="flex-row flex-wrap gap-2">{actions}</View> : null}
      </View>
    </View>
  );
}

type StatTileProps = {
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'accent' | 'success' | 'warning';
};

export function StatTile({ label, value, hint, tone = 'default' }: StatTileProps) {
  const border = {
    default: 'border-border',
    accent: 'border-accent/30 bg-accent-soft/60',
    success: 'border-emerald-200 bg-emerald-50',
    warning: 'border-amber-200 bg-amber-50',
  }[tone];
  return (
    <View className={`min-w-[140px] flex-1 gap-1 rounded-xl border p-4 ${border}`}>
      <Text className="text-xs font-medium text-foreground-muted">{label}</Text>
      <Text className="text-2xl font-semibold tracking-tight text-foreground">{value}</Text>
      {hint ? <Text className="text-xs text-foreground-muted">{hint}</Text> : null}
    </View>
  );
}

export function SectionTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <View className="flex-row flex-wrap items-end justify-between gap-3">
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-semibold text-foreground">{title}</Text>
        {subtitle ? <Text className="text-[13px] text-foreground-muted">{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  );
}
