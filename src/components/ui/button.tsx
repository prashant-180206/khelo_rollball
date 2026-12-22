import { Pressable, Text, View } from 'react-native';

type ButtonProps = {
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  tone?: 'light' | 'dark';
  onPress?: () => void;
  className?: string;
};

export function Button({
  label,
  variant = 'secondary',
  tone = 'light',
  onPress,
  className = '',
}: ButtonProps) {
  const isDark = tone === 'dark';
  const base = 'h-10 flex-row items-center justify-center rounded-lg px-4';
  const styles = {
    primary: 'bg-accent border border-accent',
    secondary: isDark
      ? 'bg-transparent border border-border-strong'
      : 'bg-surface border border-border-strong',
    ghost: 'bg-transparent border border-transparent',
  } as const;
  const text = {
    primary: 'text-white',
    secondary: isDark ? 'text-foreground' : 'text-foreground',
    ghost: isDark ? 'text-foreground-secondary' : 'text-foreground-secondary',
  } as const;

  return (
    <Pressable onPress={onPress} className={`${base} ${styles[variant]} ${className}`}>
      <Text className={`text-sm font-semibold ${text[variant]}`}>{label}</Text>
    </Pressable>
  );
}

type IconBadgeProps = {
  label: string;
  tone?: 'light' | 'dark';
};

export function IconBadge({ label, tone = 'light' }: IconBadgeProps) {
  const isDark = tone === 'dark';
  return (
    <View
      className={`h-9 w-9 items-center justify-center rounded-lg border ${
        isDark ? 'border-border-strong bg-transparent' : 'border-border bg-surface'
      }`}
    >
      <Text className={`text-sm ${isDark ? 'text-foreground-secondary' : 'text-foreground-secondary'}`}>
        {label}
      </Text>
    </View>
  );
}
