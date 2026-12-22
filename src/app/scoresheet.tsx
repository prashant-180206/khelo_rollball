import { Text, View } from 'react-native';

import { awayTeam, homeTeam, matchMeta } from '@/lib/match-data';
import { ScreenShell } from '@/components/ui/screen-shell';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

const scoreRows = [
  { label: '1st Half', home: '1', away: '0' },
  { label: '2nd Half', home: '2', away: '1' },
  { label: 'Extra time', home: '0', away: '0' },
  { label: 'Full time', home: '3', away: '1', total: true },
];

const signOffs = [
  { role: 'Referee 1', name: 'R. Patil', status: 'Pending' },
  { role: 'Referee 2', name: 'S. Naik', status: 'Pending' },
  { role: 'Timekeeper', name: 'A. Jadhav', status: 'Signed' },
  { role: 'Scorer', name: 'P. Kulkarni', status: 'Signed' },
];

function ScoreLine({ label, home, away, total }: { label: string; home: string; away: string; total?: boolean }) {
  return (
    <View className={`flex-row items-center border-b border-border px-4 py-3 ${total ? 'bg-surface-alt' : ''}`}>
      <Text className={`flex-1 text-sm ${total ? 'font-semibold text-foreground' : 'text-foreground-secondary'}`}>{label}</Text>
      <Text className={`w-16 text-center text-sm ${total ? 'font-bold text-foreground' : 'font-medium text-foreground'}`}>{home}</Text>
      <Text className={`w-16 text-center text-sm ${total ? 'font-bold text-foreground' : 'font-medium text-foreground'}`}>{away}</Text>
    </View>
  );
}

export default function ScoresheetScreen() {
  return (
    <ScreenShell tone="light">
      <View className="gap-5">
        <View className="flex-row flex-wrap items-end justify-between gap-4">
          <View className="gap-1">
            <Text className="text-[13px] text-foreground-muted">{matchMeta.competition} · Match #{matchMeta.matchNo}</Text>
            <Text className="text-2xl font-semibold tracking-tight text-foreground">Scoresheet</Text>
          </View>
          <View className="flex-row gap-3">
            <Button label="Export PDF" variant="secondary" />
            <Button label="Send for sign-off" variant="primary" />
          </View>
        </View>

        <Card className="p-5">
          <View className="flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <View className="flex-row items-center gap-4">
              <View className="items-center gap-2">
                <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: homeTeam.color }}>
                  <Text className="text-sm font-bold text-white">{homeTeam.short}</Text>
                </View>
                <Text className="text-sm font-semibold text-foreground">{homeTeam.name}</Text>
              </View>
              <View className="items-center px-4">
                <Text className="text-4xl font-bold tracking-tight text-foreground">3 – 1</Text>
                <Text className="mt-1 text-xs font-medium text-foreground-muted">Full time</Text>
              </View>
              <View className="items-center gap-2">
                <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: awayTeam.color }}>
                  <Text className="text-sm font-bold text-white">{awayTeam.short}</Text>
                </View>
                <Text className="text-sm font-semibold text-foreground">{awayTeam.name}</Text>
              </View>
            </View>
            <View className="gap-1">
              <Text className="text-sm text-foreground-secondary">{matchMeta.venue}</Text>
              <Text className="text-sm text-foreground-secondary">{matchMeta.date} · {matchMeta.startTime}</Text>
              <View className="mt-1 self-start rounded-full bg-amber-100 px-3 py-1">
                <Text className="text-xs font-semibold text-amber-700">Awaiting sign-off</Text>
              </View>
            </View>
          </View>
        </Card>

        <View className="flex-col gap-4 lg:flex-row">
          <Card className="flex-1 overflow-hidden">
            <View className="border-b border-border px-4 py-4">
              <Text className="text-base font-semibold text-foreground">Score summary</Text>
            </View>
            <View className="flex-row border-b border-border bg-surface-alt px-4 py-2">
              <Text className="flex-1 text-xs font-semibold text-foreground-muted">Period</Text>
              <Text className="w-16 text-center text-xs font-semibold text-foreground-muted">{homeTeam.short}</Text>
              <Text className="w-16 text-center text-xs font-semibold text-foreground-muted">{awayTeam.short}</Text>
            </View>
            {scoreRows.map((r) => (
              <ScoreLine key={r.label} {...r} />
            ))}
          </Card>

          <Card className="flex-1 p-5">
            <Text className="text-base font-semibold text-foreground">Official sign-off</Text>
            <Text className="mt-1 text-[13px] text-foreground-muted">All officials must sign before the scoresheet is locked.</Text>
            <View className="mt-4 gap-3">
              {signOffs.map((s) => (
                <View key={s.role} className="flex-row items-center justify-between rounded-lg border border-border bg-surface-alt px-4 py-3">
                  <View>
                    <Text className="text-sm font-medium text-foreground">{s.role}</Text>
                    <Text className="text-xs text-foreground-muted">{s.name}</Text>
                  </View>
                  <View className={`rounded-full px-3 py-1 ${s.status === 'Signed' ? 'bg-emerald-100' : 'bg-surface-muted'}`}>
                    <Text className={`text-xs font-semibold ${s.status === 'Signed' ? 'text-emerald-700' : 'text-foreground-muted'}`}>
                      {s.status}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </Card>
        </View>

        <Card className="p-5">
          <Text className="text-base font-semibold text-foreground">Match notes</Text>
          <Text className="mt-2 text-sm leading-6 text-foreground-secondary">
            Match completed under regulation. No protests recorded. Maharashtra won 3–1 after full time. Goal scorers and disciplinary records are available in the match feed and scorer log.
          </Text>
        </Card>
      </View>
    </ScreenShell>
  );
}
