import { Text, View } from 'react-native';

import { awayTeam, homeTeam, matchMeta } from '@/lib/match-data';
import { ScreenShell } from '@/components/ui/screen-shell';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

const periods = [
  { label: '1st Half', sub: '25 min', active: true },
  { label: 'Half-time', sub: '10 min' },
  { label: '2nd Half', sub: '25 min' },
  { label: 'Extra time 1', sub: '5 min, if tied' },
  { label: 'Extra time 2', sub: '5 min, if tied' },
  { label: 'Grand Goal', sub: 'Next goal wins' },
  { label: 'Full time', sub: '' },
];

function PeriodStep({ label, sub, active }: { label: string; sub: string; active?: boolean }) {
  return (
    <View className="min-w-[110px] flex-1 gap-1.5">
      <View className="flex-row items-center">
        <View className={`h-4 w-4 rounded-full border-2 ${active ? 'border-accent bg-[#0c0e12]' : 'border-border-strong bg-surface'}`} />
        <View className={`ml-2 h-0.5 flex-1 rounded-full ${sub ? 'bg-border-strong' : 'bg-transparent'}`} />
      </View>
      <Text className={`text-[13px] font-semibold ${active ? 'text-foreground' : 'text-foreground-secondary'}`}>{label}</Text>
      {sub ? <Text className="text-xs text-foreground-muted">{sub}</Text> : null}
    </View>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-w-[120px] flex-1 rounded-lg border border-border bg-surface-alt p-4">
      <Text className="text-xs text-foreground-muted">{label}</Text>
      <Text className="mt-2 text-xl font-semibold text-foreground">{value}</Text>
    </View>
  );
}

export default function TimekeeperScreen() {
  return (
    <ScreenShell tone="dark" maxWidth={1440}>
      <View className="gap-4">
        <Card className="p-4 md:p-5">
          <View className="flex-row flex-wrap items-center justify-between gap-4">
            <View className="flex-1">
              <View className="flex-row flex-wrap gap-y-3">
                {periods.map((p) => (
                  <PeriodStep key={p.label} label={p.label} sub={p.sub} active={p.active} />
                ))}
              </View>
            </View>
            <Button label="Change period" variant="secondary" tone="dark" />
          </View>
        </Card>

        <View className="flex-col gap-4 xl:flex-row">
          <Card className="flex-1 p-5 md:p-6">
            <View className="flex-row flex-wrap items-start justify-between gap-4">
              <View className="flex-row items-center gap-2">
                <Text className="text-xl font-semibold tracking-tight text-foreground">1st Half</Text>
                <View className="rounded-full bg-amber-500/15 px-3 py-1">
                  <Text className="text-xs font-semibold text-amber-300">Paused</Text>
                </View>
              </View>
              <Text className="text-[13px] text-foreground-muted">25:00 countdown · Match time <Text className="font-semibold text-foreground-secondary">00:00</Text></Text>
            </View>

            <View className="items-center py-10 md:py-14">
              <Text className="text-[96px] font-bold tracking-tighter text-foreground md:text-[160px]">25:00</Text>
              <Text className="mt-2 text-sm text-foreground-muted">Ready to start. Press Start when the whistle blows.</Text>
            </View>

            <View className="flex-row flex-wrap items-center justify-center gap-3">
              <Button label="Start" variant="primary" tone="dark" className="min-w-[140px]" />
              <Button label="Reset period" variant="secondary" tone="dark" />
              <Button label="End period" variant="secondary" tone="dark" />
            </View>
          </Card>

          <Card className="w-full p-5 xl:w-[400px]">
            <Text className="text-base font-semibold text-foreground">Match status</Text>
            <View className="mt-4 gap-3">
              <View className="rounded-lg border border-border bg-surface-alt p-4">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: homeTeam.color }} />
                    <Text className="text-sm font-semibold text-foreground">{homeTeam.short}</Text>
                  </View>
                  <Text className="text-2xl font-bold text-foreground">0</Text>
                </View>
                <View className="my-3 h-px bg-border" />
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: awayTeam.color }} />
                    <Text className="text-sm font-semibold text-foreground">{awayTeam.short}</Text>
                  </View>
                  <Text className="text-2xl font-bold text-foreground">0</Text>
                </View>
              </View>

              <StatBox label="Period" value="1st Half" />
              <StatBox label="Venue" value="Court 1" />
              <StatBox label="Competition" value={matchMeta.stage} />
            </View>
          </Card>
        </View>

        <Card className="p-5">
          <Text className="text-base font-semibold text-foreground">Controls</Text>
          <View className="mt-4 flex-row flex-wrap gap-3">
            <StatBox label="Time-outs (MAH)" value="2 left" />
            <StatBox label="Time-outs (KAR)" value="2 left" />
            <StatBox label="Suspensions" value="None" />
            <StatBox label="Buzzer" value="Ready" />
          </View>
        </Card>
      </View>
    </ScreenShell>
  );
}
