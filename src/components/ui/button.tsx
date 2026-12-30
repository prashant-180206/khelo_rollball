import { ActivityIndicator, Pressable, Text, View } from 'react-native';

type ButtonProps = {
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  tone?: 'light' | 'dark';
  onPress?: () => void;
  className?: string;
  disabled?: boolean;
  loading?: boolean;
  testID?: string;
};

export function Button({
  label,
  variant = 'secondary',
  tone = 'light',
  onPress,
  className = '',
  disabled,
  loading,
  testID,
}: ButtonProps) {
  const isDark = tone === 'dark';
  const base = 'h-10 flex-row items-center justify-center rounded-lg px-4';
  const styles = {
    primary: 'bg-accent border border-accent',
    secondary: isDark
      ? 'bg-transparent border border-border-strong'
      : 'bg-surface border border-border-strong',
    ghost: 'bg-transparent border border-transparent',
    danger: 'bg-danger border border-danger',
  } as const;
  const text = {
    primary: 'text-white',
    secondary: isDark ? 'text-foreground' : 'text-foreground',
    ghost: isDark ? 'text-foreground-secondary' : 'text-foreground-secondary',
    danger: 'text-white',
  } as const;
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
      disabled={inactive}
      onPress={inactive ? undefined : onPress}
      className={`${base} ${styles[variant]} ${inactive ? 'opacity-50' : ''} ${className}`}
    >
      {loading ? <ActivityIndicator size="small" color={variant === 'secondary' || variant === 'ghost' ? '#3b82f6' : '#ffffff'} /> : null}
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
