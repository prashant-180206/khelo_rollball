import { Pressable, Text, View } from 'react-native';

import type { ScorerTeam } from '@/lib/scorer-data';
import { SmallClockIcon, StatFlagIcon } from '@/components/scorer/icons';

type MatchState = {
  period: string;
  periodShort: string;
  clock: string;
  status: string;
  homePossession: number;
  awayPossession: number;
  activePossession: 'home' | 'away';
};

type ScoreboardProps = {
  home: ScorerTeam;
  away: ScorerTeam;
  state: MatchState;
};

export function Scoreboard({ home, away, state }: ScoreboardProps) {
  return (
    <View className="relative overflow-hidden rounded-card border border-border bg-surface">
      <View className="absolute bottom-0 left-0 top-0 w-[3px] bg-[#3b82f6]" />
      <View className="absolute bottom-0 right-0 top-0 w-[3px] bg-[#ef4444]" />

      <View className="flex-col lg:flex-row">
        <View className="flex-1 flex-row items-center justify-between gap-4 px-6 py-5 md:px-8 md:py-6">
          <View className="flex-1">
            <Text className="text-[22px] font-semibold tracking-tight text-foreground md:text-[26px]">
              {home.name}
            </Text>
            <View className="mt-2 flex-row flex-wrap items-center gap-x-4 gap-y-1">
              <View className="flex-row items-center gap-1.5">
                <StatFlagIcon />
                <Text className="text-[13px] text-foreground-muted">Fouls {home.fouls}</Text>
              </View>
              <Text className="text-[13px] text-foreground-muted">Time-outs {home.timeouts}</Text>
            </View>
          </View>
          <Text className="text-[64px] font-bold leading-none tracking-tight text-foreground md:text-[72px]">
            {home.score}
          </Text>
        </View>

        <View className="items-center justify-center gap-1 border-y border-border bg-surface-alt/70 px-6 py-5 lg:w-[280px] lg:border-x lg:border-y-0">
          <Text className="text-[13px] text-foreground-secondary">{state.period}</Text>
          <Text className="text-[52px] font-bold leading-none tracking-tight text-foreground md:text-[58px]">
            {state.clock}
          </Text>
          <View className="mt-1 flex-row items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1">
            <View className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <Text className="text-xs font-medium text-emerald-300">{state.status}</Text>
          </View>
          <View className="mt-1 flex-row items-center gap-1.5">
            <SmallClockIcon />
            <Text className="text-xs text-foreground-muted">Clock from Timekeeper</Text>
          </View>
        </View>

        <View className="flex-1 flex-row items-center justify-between gap-4 px-6 py-5 md:px-8 md:py-6">
          <Text className="text-[64px] font-bold leading-none tracking-tight text-foreground md:text-[72px]">
            {away.score}
          </Text>
          <View className="flex-1 items-end">
            <Text className="text-[22px] font-semibold tracking-tight text-foreground md:text-[26px]">
              {away.name}
            </Text>
            <View className="mt-2 flex-row flex-wrap items-center justify-end gap-x-4 gap-y-1">
              <View className="flex-row items-center gap-1.5">
                <StatFlagIcon />
                <Text className="text-[13px] text-foreground-muted">Fouls {away.fouls}</Text>
              </View>
              <Text className="text-[13px] text-foreground-muted">Time-outs {away.timeouts}</Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

type PossessionBarProps = {
  home: ScorerTeam;
  away: ScorerTeam;
  state: MatchState;
};

export function PossessionBar({ home, away, state }: PossessionBarProps) {
  return (
    <View className="flex-col gap-3 rounded-card border border-border bg-surface px-3 py-3 md:px-5 md:py-4 xl:flex-row xl:items-center xl:gap-5">
      <PossessionPill team={home} selected={state.activePossession === 'home'} />

      <View className="flex-1 gap-2">
        <View className="flex-row items-center justify-between">
          <Text className="text-sm font-semibold text-foreground">{state.homePossession}%</Text>
          <Text className="flex-1 text-center text-[13px] text-foreground-muted">Ball possession</Text>
          <Text className="text-sm font-semibold text-foreground">{state.awayPossession}%</Text>
        </View>
        <View className="h-2.5 flex-row gap-1">
          <View
            className="rounded-full bg-[#3b82f6]"
            style={{ flex: state.homePossession }}
          />
          <View
            className="rounded-full bg-[#e5484d]"
            style={{ flex: state.awayPossession }}
          />
        </View>
      </View>

      <PossessionPill team={away} selected={state.activePossession === 'away'} />
    </View>
  );
}

function PossessionPill({ team, selected }: { team: ScorerTeam; selected?: boolean }) {
  return (
    <Pressable
      className={`flex-row items-center justify-center gap-2.5 rounded-lg border px-4 py-3 xl:w-[190px] ${
        selected
          ? 'border-accent bg-accent/10'
          : 'border-border-strong bg-surface-alt/60'
      }`}
    >
      <View className="h-2 w-2 rounded-full" style={{ backgroundColor: team.color }} />
      <Text className="text-sm font-semibold text-foreground">{team.short} ball</Text>
    </Pressable>
  );
}
