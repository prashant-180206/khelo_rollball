import { Text, View } from 'react-native';

const MUTED = '#8a919d';

export type ActionIconKind = 'foul' | 'yellow' | 'red' | 'substitution' | 'timeout' | 'suspension';

export function GoalIcon() {
  return (
    <View className="h-6 w-6 items-center justify-center rounded-full border-2 border-white">
      <View className="h-[2px] w-3.5 rounded-full bg-white" />
    </View>
  );
}

export function ActionIcon({ kind }: { kind: ActionIconKind }) {
  if (kind === 'yellow') {
    return <View className="h-4 w-3 rounded-[2px] bg-yellow-400" />;
  }
  if (kind === 'red') {
    return <View className="h-4 w-3 rounded-[2px] bg-red-500" />;
  }
  if (kind === 'substitution') {
    return <Text className="text-[17px] leading-none text-foreground-secondary">⇄</Text>;
  }
  if (kind === 'timeout') {
    return (
      <View className="h-4 w-4 items-center justify-center">
        <View className="h-3.5 w-3.5 items-center justify-center rounded-full border-[1.5px] border-foreground-secondary">
          <View className="h-1.5 w-[1.5px] bg-foreground-secondary" />
        </View>
        <View className="absolute -top-0.5 h-[1.5px] w-1.5 rounded-full bg-foreground-secondary" />
      </View>
    );
  }
  if (kind === 'suspension') {
    return (
      <View className="h-4 w-3.5 items-center justify-center gap-[1px]">
        <View
          style={{
            width: 0,
            height: 0,
            borderLeftWidth: 5,
            borderRightWidth: 5,
            borderTopWidth: 6,
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            borderTopColor: MUTED,
          }}
        />
        <View
          style={{
            width: 0,
            height: 0,
            borderLeftWidth: 5,
            borderRightWidth: 5,
            borderBottomWidth: 6,
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            borderBottomColor: MUTED,
          }}
        />
      </View>
    );
  }
  // foul — whistle
  return (
    <View className="h-4 w-4 items-center justify-center">
      <View className="h-3 w-3 rounded-full border-[1.5px] border-foreground-secondary" />
      <View className="absolute bottom-0 right-0 h-[1.5px] w-2 rotate-[-25deg] rounded-full bg-foreground-secondary" />
    </View>
  );
}

export function FeedIcon({ kind }: { kind: 'yellow' | 'foul' | 'goal' }) {
  if (kind === 'yellow') {
    return <View className="h-4 w-3 rounded-[2px] bg-yellow-400" />;
  }
  if (kind === 'goal') {
    return (
      <View className="h-4 w-4 items-center justify-center rounded-full border-[1.5px] border-emerald-400/80 bg-emerald-500/10">
        <View className="h-[1.5px] w-2 rounded-full bg-emerald-400" />
      </View>
    );
  }
  return (
    <View className="h-4 w-4 items-center justify-center">
      <View className="h-3 w-3 rounded-full border-[1.5px] border-foreground-muted" />
      <View className="absolute bottom-0 right-0 h-[1.5px] w-2 rotate-[-25deg] rounded-full bg-foreground-muted" />
    </View>
  );
}

export function StatFlagIcon() {
  return (
    <View className="h-3 w-3">
      <View className="absolute left-0 top-0 h-3 w-[1.5px] rounded-full bg-foreground-muted" />
      <View className="absolute left-[2px] top-0 h-[6px] w-[7px] rounded-[1px] border-[1.5px] border-foreground-muted" />
    </View>
  );
}

export function SmallClockIcon() {
  return (
    <View className="h-3 w-3 items-center justify-center">
      <View className="h-2.5 w-2.5 items-center justify-center rounded-full border-[1.5px] border-foreground-muted">
        <View className="h-[3px] w-[1.5px] bg-foreground-muted" />
      </View>
    </View>
  );
}

export function SuspensionBadge({ label }: { label: string }) {
  return (
    <View className="flex-row items-center gap-1">
      <View className="h-3 w-3 items-center justify-center gap-[0.5px]">
        <View
          style={{
            width: 0,
            height: 0,
            borderLeftWidth: 3.5,
            borderRightWidth: 3.5,
            borderTopWidth: 4,
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            borderTopColor: '#facc15',
          }}
        />
        <View
          style={{
            width: 0,
            height: 0,
            borderLeftWidth: 3.5,
            borderRightWidth: 3.5,
            borderBottomWidth: 4,
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            borderBottomColor: '#facc15',
          }}
        />
      </View>
      <Text className="text-[11px] font-semibold text-yellow-300">{label}</Text>
    </View>
  );
}
