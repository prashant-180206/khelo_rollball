import { Text, View } from 'react-native';

import { ROLE_META, type UserRole } from '@/lib/auth-data';

export function RoleBadge({ role, small }: { role: UserRole; small?: boolean }) {
  const meta = ROLE_META[role];
  return (
    <View
      className={`self-start rounded-full border ${meta.badgeClass} ${
        small ? 'px-2 py-0.5' : 'px-2.5 py-1'
      }`}
    >
      <Text className={`${small ? 'text-[11px]' : 'text-xs'} font-semibold ${meta.textClass}`}>
        {small ? meta.shortLabel : meta.label}
      </Text>
    </View>
  );
}

export function RoleMark({ role, size = 'md' }: { role: UserRole; size?: 'sm' | 'md' | 'lg' }) {
  const meta = ROLE_META[role];
  const box =
    size === 'lg' ? 'h-12 w-12' : size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';
  const text = size === 'lg' ? 'text-base' : size === 'sm' ? 'text-[11px]' : 'text-sm';
  return (
    <View
      className={`${box} items-center justify-center rounded-xl border ${meta.softClass}`}
    >
      <Text className={`${text} font-bold ${meta.textClass}`}>{meta.initials}</Text>
    </View>
  );
}

export function InitialsAvatar({
  name,
  color = '#2563eb',
  size = 'md',
}: {
  name: string;
  color?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
  const box = size === 'lg' ? 'h-14 w-14' : size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';
  const text = size === 'lg' ? 'text-lg' : size === 'sm' ? 'text-[11px]' : 'text-sm';
  return (
    <View
      className={`${box} items-center justify-center rounded-full`}
      style={{ backgroundColor: color }}
    >
      <Text className={`${text} font-bold text-white`}>{initials || '?'}</Text>
    </View>
  );
}

export function StatusPill({ label, className }: { label: string; className: string }) {
  return (
    <View className={`self-start rounded-full border px-2.5 py-1 ${className}`}>
      <Text className="text-xs font-semibold">{label}</Text>
    </View>
  );
}
