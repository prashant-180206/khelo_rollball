import { Pressable, Text, View } from 'react-native';

import type { PlayerTag, ScorerPlayer, ScorerTeam } from '@/lib/scorer-data';
import { Card } from '@/components/ui/card';
import {
  ActionIcon,
  GoalIcon,
  SuspensionBadge,
  type ActionIconKind,
} from '@/components/scorer/icons';

type ToastInfo = {
  label: string;
  actionLabel: string;
};

type TeamPanelProps = {
  team: ScorerTeam;
  toast?: ToastInfo;
};

const tagStyles: Record<PlayerTag, { box: string; text: string }> = {
  GK: { box: 'bg-blue-500/20', text: 'text-blue-300' },
  C: { box: 'bg-amber-500/20', text: 'text-amber-300' },
  '1G': { box: 'bg-emerald-500/20', text: 'text-emerald-300' },
  '1/3 PF': { box: 'bg-red-500/20', text: 'text-red-300' },
};

export function TeamPanel({ team, toast }: TeamPanelProps) {
  return (
    <Card className="relative w-full overflow-hidden lg:w-auto lg:flex-1">
      <View
        className="absolute left-0 right-0 top-0 h-[2px]"
        style={{ backgroundColor: team.color }}
      />

      <View className={`p-4 md:p-5 ${toast ? 'pb-24' : ''}`}>
        <View className="flex-row items-center justify-between gap-3">
          <Text className="text-[17px] font-semibold tracking-tight text-foreground">
            {team.name}
          </Text>
          <Text className="text-[13px] text-foreground-muted">{team.players.length} on court</Text>
        </View>

        <View className="mt-4 flex-row gap-2.5 md:gap-3">
          <Pressable className="min-h-[132px] w-[28%] items-center justify-center gap-2.5 rounded-xl bg-accent active:bg-blue-600">
            <GoalIcon />
            <Text className="text-base font-semibold text-white">Goal</Text>
          </Pressable>

          <View className="flex-1 justify-between gap-2.5">
            <View className="flex-1 flex-row gap-2.5">
              <ActionButton icon="foul" label="Foul" />
              <ActionButton icon="yellow" label="Yellow" />
              <ActionButton icon="red" label="Red" />
            </View>
            <View className="flex-1 flex-row gap-2.5">
              <ActionButton icon="substitution" label="Substitution" />
              <ActionButton icon="timeout" label={`Time-out ${team.timeouts}`} />
              <ActionButton icon="suspension" label="Suspension" />
            </View>
          </View>
        </View>

        <Text className="mb-2 mt-5 text-[13px] text-foreground-muted">On court</Text>
        <View className="flex-row flex-wrap gap-2 md:gap-3">
          {team.players.map((player) => (
            <PlayerCard key={player.no} player={player} />
          ))}
        </View>

        <Text className="mb-2 mt-5 text-[13px] text-foreground-muted">Bench</Text>
        <View className="flex-row flex-wrap gap-2">
          {team.bench.map((player) => (
            <View
              key={player.no}
              className="flex-row items-center gap-1.5 rounded-lg border border-border bg-surface-alt/60 px-3 py-2"
            >
              <Text className="text-xs font-bold text-foreground">{player.no}</Text>
              <Text className="text-[13px] text-foreground-secondary">{player.name}</Text>
            </View>
          ))}
        </View>

        <Text className="mb-2 mt-5 text-[13px] text-foreground-muted">Team officials</Text>
        <View className="flex-row flex-wrap gap-2">
          {team.officials.map((official) => (
            <View
              key={official.role + official.name}
              className="flex-row items-center gap-2 rounded-lg border border-border bg-surface-alt/60 px-3 py-2"
            >
              <Text className="text-xs font-bold text-foreground">{official.role}</Text>
              <Text className="text-[13px] text-foreground-secondary">{official.name}</Text>
            </View>
          ))}
        </View>
      </View>

      {toast ? (
        <View className="absolute bottom-4 left-4 right-4 flex-row items-center justify-between gap-3 rounded-xl border border-border-strong bg-surface-alt px-4 py-3">
          <Text className="flex-1 text-[13px] font-medium text-foreground" numberOfLines={1}>
            {toast.label}
          </Text>
          <Pressable className="rounded-lg border border-border-strong bg-surface-muted px-4 py-2 active:bg-surface">
            <Text className="text-xs font-semibold text-foreground-secondary">
              {toast.actionLabel}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </Card>
  );
}

function ActionButton({ icon, label }: { icon: ActionIconKind; label: string }) {
  return (
    <Pressable className="flex-1 items-center justify-center gap-2 rounded-xl border border-border-strong/60 bg-surface-alt px-2 py-2.5 active:bg-surface-muted">
      <ActionIcon kind={icon} />
      <Text className="text-center text-[11px] font-medium text-foreground md:text-[13px]" numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function PlayerCard({ player }: { player: ScorerPlayer }) {
  const highlighted = player.yellowCard;

  return (
    <View
      className={`min-w-[116px] flex-1 basis-[30%] rounded-xl border px-3 py-3 ${
        highlighted ? 'border-amber-500/60 bg-amber-500/[0.08]' : 'border-border bg-surface-alt'
      }`}
    >
      <View className="flex-row items-start justify-between gap-2">
        <Text className="text-[19px] font-bold leading-none text-foreground">{player.no}</Text>
        <View className="flex-row flex-wrap items-center justify-end gap-1">
          {player.tags?.map((tag) => (
            <Tag key={tag} label={tag} />
          ))}
          {player.yellowCard ? (
            <View className="h-3.5 w-2.5 rounded-[1px] bg-yellow-400" />
          ) : null}
        </View>
      </View>

      <View className="mt-2 flex-row items-center justify-between gap-2">
        <Text className="flex-1 text-[13px] text-foreground-secondary" numberOfLines={1}>
          {player.name}
        </Text>
        {player.suspension ? <SuspensionBadge label={player.suspension} /> : null}
      </View>
    </View>
  );
}

function Tag({ label }: { label: PlayerTag }) {
  const styles = tagStyles[label];
  return (
    <View className={`rounded px-1.5 py-0.5 ${styles.box}`}>
      <Text className={`text-[10px] font-semibold leading-3 ${styles.text}`}>{label}</Text>
    </View>
  );
}
