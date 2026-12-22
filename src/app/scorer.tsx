import { Text, View } from 'react-native';

import { awayTeam, homeTeam } from '@/lib/match-data';
import { ScreenShell } from '@/components/ui/screen-shell';
import { Card } from '@/components/ui/card';

type Player = {
  no: string;
  name: string;
  fouls: number;
  goals: number;
  yellow?: boolean;
  onCourt: boolean;
};

const homePlayers: Player[] = [
  { no: '1', name: 'A. Kulkarni', fouls: 0, goals: 0, onCourt: true },
  { no: '3', name: 'R. Patil', fouls: 1, goals: 0, onCourt: true },
  { no: '5', name: 'N. Jadhav', fouls: 0, goals: 0, onCourt: true },
  { no: '7', name: 'S. Deshmukh', fouls: 0, goals: 1, onCourt: true },
  { no: '9', name: 'P. Shinde', fouls: 0, goals: 0, onCourt: true },
  { no: '11', name: 'V. More', fouls: 0, goals: 0, onCourt: true },
  { no: '2', name: 'M. Kale', fouls: 0, goals: 0, onCourt: false },
  { no: '4', name: 'S. Pawar', fouls: 0, goals: 0, onCourt: false },
  { no: '6', name: 'D. Bhosale', fouls: 0, goals: 0, onCourt: false },
];

const awayPlayers: Player[] = [
  { no: '1', name: 'V. Nair', fouls: 0, goals: 0, onCourt: true },
  { no: '3', name: 'M. Shetty', fouls: 2, goals: 0, onCourt: true },
  { no: '5', name: 'S. Hegde', fouls: 0, goals: 0, onCourt: true },
  { no: '8', name: 'K. Rao', fouls: 0, goals: 0, onCourt: true },
  { no: '10', name: 'R. Jain', fouls: 1, goals: 0, onCourt: true },
  { no: '12', name: 'T. Gowda', fouls: 0, goals: 0, onCourt: true },
  { no: '2', name: 'A. Dsouza', fouls: 0, goals: 0, onCourt: false },
  { no: '6', name: 'P. Kotian', fouls: 0, goals: 0, onCourt: false },
  { no: '9', name: 'N. Salian', fouls: 0, goals: 0, onCourt: false },
];

const events = [
  { time: "06:33", team: 'MAH', label: 'Goal', detail: '#7 S. Deshmukh · Field goal' },
  { time: '12:56', team: 'KAR', label: 'Foul', detail: '#3 M. Shetty · Personal (2nd)' },
  { time: '15:19', team: 'MAH', label: 'Foul', detail: '#3 R. Patil · Personal (1st)' },
];

function Action({ label, tone = 'default', wide }: { label: string; tone?: 'default' | 'goal' | 'warn' | 'danger'; wide?: boolean }) {
  const map = {
    default: { box: 'border-border-strong bg-surface-alt', text: 'text-foreground' },
    goal: { box: 'border-accent/40 bg-accent/15', text: 'text-accent-text' },
    warn: { box: 'border-amber-500/30 bg-amber-500/10', text: 'text-amber-300' },
    danger: { box: 'border-red-500/30 bg-red-500/10', text: 'text-red-300' },
  }[tone];
  return (
    <View className={`${wide ? 'min-w-[48%] flex-1' : 'min-w-[30%] flex-1'} items-center justify-center rounded-xl border px-3 py-4 ${map.box}`}>
      <Text className={`text-sm font-semibold ${map.text}`}>{label}</Text>
    </View>
  );
}

function Roster({
  name,
  short,
  color,
  score,
  players,
  active,
  possession,
}: {
  name: string;
  short: string;
  color: string;
  score: number;
  players: Player[];
  active?: boolean;
  possession?: boolean;
}) {
  const onCourt = players.filter((p) => p.onCourt);
  const bench = players.filter((p) => !p.onCourt);
  return (
    <Card className={`flex-1 overflow-hidden ${active ? 'border-accent/50' : ''}`}>
      <View className="flex-row items-center justify-between border-b border-border px-4 py-4">
        <View className="flex-row items-center gap-3">
          <View className="h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: color }}>
            <Text className="text-sm font-bold text-white">{short}</Text>
          </View>
          <View>
            <View className="flex-row items-center gap-2">
              <Text className="text-base font-semibold text-foreground">{name}</Text>
              {possession ? <View className="h-2 w-2 rounded-full bg-emerald-400" /> : null}
            </View>
            <Text className="text-xs text-foreground-muted">{possession ? 'In possession' : 'On court / bench'}</Text>
          </View>
        </View>
        <Text className="text-4xl font-bold text-foreground">{score}</Text>
      </View>

      <View className="px-3 py-3">
        <View className="mb-2 flex-row px-2">
          <Text className="w-10 text-[11px] font-semibold uppercase tracking-wide text-foreground-muted">#</Text>
          <Text className="flex-1 text-[11px] font-semibold uppercase tracking-wide text-foreground-muted">Player</Text>
          <Text className="w-10 text-center text-[11px] font-semibold uppercase tracking-wide text-foreground-muted">G</Text>
          <Text className="w-10 text-center text-[11px] font-semibold uppercase tracking-wide text-foreground-muted">F</Text>
        </View>
        {onCourt.map((p) => {
          const selected = active && p.no === '7';
          return (
            <View
              key={p.no}
              className={`flex-row items-center rounded-lg px-2 py-2.5 ${selected ? 'bg-accent/12 border border-accent/40' : ''}`}
            >
              <View className={`h-7 w-7 items-center justify-center rounded-md ${selected ? 'bg-accent' : 'bg-surface-muted'}`}>
                <Text className={`text-xs font-bold ${selected ? 'text-white' : 'text-foreground'}`}>{p.no}</Text>
              </View>
              <Text className="ml-3 flex-1 text-sm text-foreground" numberOfLines={1}>{p.name}</Text>
              <Text className="w-10 text-center text-sm text-foreground-secondary">{p.goals}</Text>
              <Text className={`w-10 text-center text-sm ${p.fouls >= 2 ? 'font-semibold text-amber-300' : 'text-foreground-secondary'}`}>{p.fouls}</Text>
            </View>
          );
        })}

        <View className="mt-3 border-t border-border pt-3">
          <Text className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wide text-foreground-muted">Bench</Text>
          <View className="flex-row flex-wrap gap-2 px-2">
            {bench.map((p) => (
              <View key={p.no} className="flex-row items-center gap-2 rounded-md bg-surface-muted/60 px-2.5 py-1.5">
                <Text className="text-xs font-semibold text-foreground-muted">#{p.no}</Text>
                <Text className="text-xs text-foreground-secondary">{p.name.split(' ').pop()}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    </Card>
  );
}

export default function ScorerScreen() {
  return (
    <ScreenShell tone="dark" maxWidth={1600}>
      <View className="gap-4">
        {/* Scoreboard */}
        <Card className="px-5 py-4 md:px-6">
          <View className="flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <View className="flex-row items-center gap-3 lg:w-[28%]">
              <View className="h-12 w-12 items-center justify-center rounded-xl" style={{ backgroundColor: homeTeam.color }}>
                <Text className="text-base font-bold text-white">{homeTeam.short}</Text>
              </View>
              <View>
                <Text className="text-lg font-semibold text-foreground">{homeTeam.name}</Text>
                <Text className="text-xs text-emerald-300">● Possession</Text>
              </View>
            </View>

            <View className="items-center">
              <View className="flex-row items-center gap-4">
                <Text className="text-5xl font-bold tracking-tight text-foreground md:text-6xl">1</Text>
                <View className="items-center px-2">
                  <View className="rounded-full bg-emerald-500/15 px-3 py-1">
                    <Text className="text-xs font-semibold text-emerald-300">1ST HALF · RUNNING</Text>
                  </View>
                  <Text className="mt-2 text-2xl font-semibold text-foreground-secondary">18:27</Text>
                </View>
                <Text className="text-5xl font-bold tracking-tight text-foreground md:text-6xl">0</Text>
              </View>
            </View>

            <View className="flex-row items-center justify-start gap-3 lg:w-[28%] lg:justify-end">
              <View className="items-start lg:items-end">
                <Text className="text-lg font-semibold text-foreground">{awayTeam.name}</Text>
                <Text className="text-xs text-foreground-muted">Away</Text>
              </View>
              <View className="h-12 w-12 items-center justify-center rounded-xl" style={{ backgroundColor: awayTeam.color }}>
                <Text className="text-base font-bold text-white">{awayTeam.short}</Text>
              </View>
            </View>
          </View>

          <View className="mt-4 flex-row flex-wrap gap-3 border-t border-border pt-4">
            <View className="flex-row items-center gap-2 rounded-lg bg-surface-alt px-3 py-2">
              <Text className="text-xs text-foreground-muted">Fouls</Text>
              <Text className="text-xs font-semibold text-foreground">MAH 1 · KAR 2</Text>
            </View>
            <View className="flex-row items-center gap-2 rounded-lg bg-surface-alt px-3 py-2">
              <Text className="text-xs text-foreground-muted">Time-outs</Text>
              <Text className="text-xs font-semibold text-foreground">MAH 2 · KAR 2</Text>
            </View>
            <View className="flex-row items-center gap-2 rounded-lg bg-surface-alt px-3 py-2">
              <Text className="text-xs text-foreground-muted">Match</Text>
              <Text className="text-xs font-semibold text-foreground">#14 · Court 1</Text>
            </View>
          </View>
        </Card>

        <View className="flex-col gap-4 xl:flex-row">
          <Roster name={homeTeam.name} short={homeTeam.short} color={homeTeam.color} score={1} players={homePlayers} active possession />
          <View className="w-full gap-4 xl:w-[430px]">
            <Card className="p-5">
              <Text className="text-xs font-medium uppercase tracking-wide text-foreground-muted">Selected player</Text>
              <View className="mt-3 flex-row items-center justify-between rounded-xl border border-accent/40 bg-accent/10 px-4 py-4">
                <View className="flex-row items-center gap-3">
                  <View className="h-10 w-10 items-center justify-center rounded-lg bg-accent">
                    <Text className="text-sm font-bold text-white">7</Text>
                  </View>
                  <View>
                    <Text className="text-base font-semibold text-foreground">S. Deshmukh</Text>
                    <Text className="text-xs text-foreground-secondary">Maharashtra · Forward</Text>
                  </View>
                </View>
                <Text className="text-xs font-semibold text-accent-text">ON COURT</Text>
              </View>

              <Text className="mb-2 mt-5 text-[11px] font-semibold uppercase tracking-wide text-foreground-muted">Record action</Text>
              <View className="gap-3">
                <View className="flex-row gap-3">
                  <Action label="Goal" tone="goal" wide />
                  <Action label="Penalty goal" tone="goal" wide />
                </View>
                <View className="flex-row gap-3">
                  <Action label="Foul" tone="warn" />
                  <Action label="Yellow card" tone="warn" />
                  <Action label="Red card" tone="danger" />
                </View>
                <View className="flex-row gap-3">
                  <Action label="Substitution" />
                  <Action label="Time-out" />
                  <Action label="Penalty" />
                </View>
              </View>

              <View className="mt-5 rounded-xl border border-border bg-surface-alt p-4">
                <View className="flex-row items-center justify-between">
                  <Text className="text-xs text-foreground-muted">Last event</Text>
                  <View className="rounded-md border border-border-strong px-3 py-1.5">
                    <Text className="text-xs font-medium text-foreground-secondary">Undo</Text>
                  </View>
                </View>
                <Text className="mt-2 text-sm font-medium text-foreground">Goal · #7 S. Deshmukh</Text>
                <Text className="mt-1 text-xs text-foreground-muted">06:33 · 1st Half · Field goal</Text>
              </View>
            </Card>
          </View>
          <Roster name={awayTeam.name} short={awayTeam.short} color={awayTeam.color} score={0} players={awayPlayers} />
        </View>

        <Card className="overflow-hidden">
          <View className="flex-row items-center justify-between border-b border-border px-5 py-4">
            <Text className="text-base font-semibold text-foreground">Match events</Text>
            <Text className="text-xs text-foreground-muted">Newest first</Text>
          </View>
          <View className="flex-row border-b border-border bg-surface-alt px-5 py-2.5">
            <Text className="w-16 text-[11px] font-semibold uppercase tracking-wide text-foreground-muted">Time</Text>
            <Text className="w-16 text-[11px] font-semibold uppercase tracking-wide text-foreground-muted">Team</Text>
            <Text className="w-28 text-[11px] font-semibold uppercase tracking-wide text-foreground-muted">Action</Text>
            <Text className="flex-1 text-[11px] font-semibold uppercase tracking-wide text-foreground-muted">Detail</Text>
          </View>
          {events.map((e, i) => (
            <View key={i} className="flex-row items-center border-b border-border px-5 py-3 last:border-b-0">
              <Text className="w-16 text-sm text-foreground-secondary">{e.time}</Text>
              <View className="w-16">
                <View className="self-start rounded bg-surface-muted px-2 py-0.5">
                  <Text className="text-[11px] font-semibold text-foreground-secondary">{e.team}</Text>
                </View>
              </View>
              <Text className={`w-28 text-sm font-medium ${e.label === 'Goal' ? 'text-emerald-300' : e.label === 'Foul' ? 'text-amber-300' : 'text-foreground'}`}>{e.label}</Text>
              <Text className="flex-1 text-sm text-foreground-secondary">{e.detail}</Text>
            </View>
          ))}
        </Card>
      </View>
    </ScreenShell>
  );
}
