import { Text, View } from 'react-native';

import { awayTeam, homeTeam, matchMeta } from '@/lib/match-data';
import { ScreenShell } from '@/components/ui/screen-shell';
import { Card } from '@/components/ui/card';

const feed = [
  { time: "18:27", text: "GOAL · MAH #7 S. Deshmukh" },
  { time: "12:04", text: "FOUL · KAR #3 M. Shetty" },
  { time: "09:41", text: "TIME-OUT · Maharashtra" },
];

export default function DisplayScreen() {
  return (
    <ScreenShell tone="dark" maxWidth={1440}>
      <View className="gap-4">
        <Card className="p-5 md:p-8">
          <View className="flex-row items-center justify-between gap-4">
            <View>
              <Text className="text-sm font-medium text-foreground-muted">{matchMeta.competition}</Text>
              <Text className="mt-1 text-sm text-foreground-secondary">{matchMeta.venue} · Court 1</Text>
            </View>
            <View className="rounded-full bg-emerald-500/15 px-4 py-2">
              <Text className="text-sm font-semibold text-emerald-300">LIVE · 1st Half</Text>
            </View>
          </View>

          <View className="mt-8 flex-col items-center justify-center gap-6 md:flex-row md:gap-10">
            <View className="flex-1 items-center gap-3">
              <View className="h-16 w-16 items-center justify-center rounded-2xl" style={{ backgroundColor: homeTeam.color }}>
                <Text className="text-xl font-bold text-white">{homeTeam.short}</Text>
              </View>
              <Text className="text-center text-2xl font-semibold text-foreground">{homeTeam.name}</Text>
            </View>

            <View className="items-center px-4">
              <Text className="text-[88px] font-bold tracking-tighter text-foreground md:text-[140px]">1–0</Text>
              <Text className="mt-2 text-2xl font-semibold text-foreground-secondary">18:27</Text>
              <Text className="mt-1 text-sm text-foreground-muted">Match time 06:33</Text>
            </View>

            <View className="flex-1 items-center gap-3">
              <View className="h-16 w-16 items-center justify-center rounded-2xl" style={{ backgroundColor: awayTeam.color }}>
                <Text className="text-xl font-bold text-white">{awayTeam.short}</Text>
              </View>
              <Text className="text-center text-2xl font-semibold text-foreground">{awayTeam.name}</Text>
            </View>
          </View>
        </Card>

        <View className="flex-col gap-4 lg:flex-row">
          <Card className="flex-1 p-5">
            <Text className="text-base font-semibold text-foreground">Match info</Text>
            <View className="mt-4 gap-3">
              <Row label="Stage" value={matchMeta.stage} />
              <Row label="Period" value="1st Half" />
              <Row label="Time-outs" value="MAH 2 · KAR 2" />
              <Row label="Fouls" value="MAH 1 · KAR 2" />
            </View>
          </Card>
          <Card className="flex-1 p-5">
            <Text className="text-base font-semibold text-foreground">Latest events</Text>
            <View className="mt-4 gap-3">
              {feed.map((e) => (
                <View key={e.time + e.text} className="flex-row gap-3 border-b border-border pb-3 last:border-b-0 last:pb-0">
                  <Text className="w-12 text-xs font-medium text-foreground-muted">{e.time}</Text>
                  <Text className="flex-1 text-sm text-foreground">{e.text}</Text>
                </View>
              ))}
            </View>
          </Card>
        </View>
      </View>
    </ScreenShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between border-b border-border pb-3 last:border-b-0 last:pb-0">
      <Text className="text-sm text-foreground-muted">{label}</Text>
      <Text className="text-sm font-medium text-foreground">{value}</Text>
    </View>
  );
}
