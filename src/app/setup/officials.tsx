import { Text, View } from 'react-native';
import { Link } from 'expo-router';

import { awayTeam, homeTeam, matchMeta } from '@/lib/match-data';
import { ScreenShell } from '@/components/ui/screen-shell';
import { SectionCard } from '@/components/ui/section-card';
import { Field } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { SetupStepper } from '@/components/match/setup-stepper';

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-start justify-between gap-4 border-b border-border py-3 last:border-b-0">
      <Text className="text-sm text-foreground-muted">{label}</Text>
      <Text className="max-w-[60%] text-right text-sm font-medium text-foreground">{value}</Text>
    </View>
  );
}

export default function SetupOfficialsScreen() {
  return (
    <ScreenShell tone="light">
      <View className="gap-5">
        <View className="gap-1">
          <Text className="text-[13px] text-foreground-muted">{matchMeta.competition}</Text>
          <Text className="text-2xl font-semibold tracking-tight text-foreground">Match setup</Text>
        </View>

        <View className="flex-col gap-6 xl:flex-row">
          <SetupStepper activeId="officials" />

          <View className="flex-1 gap-4">
            <SectionCard title="Officials">
              <View className="gap-4">
                <View className="flex-col gap-4 lg:flex-row">
                  <Field className="flex-1" label="Referee 1" value="R. Patil" required />
                  <Field className="flex-1" label="Referee 2" value="S. Naik" />
                </View>
                <View className="flex-col gap-4 lg:flex-row">
                  <Field className="flex-1" label="Timekeeper" value="A. Jadhav" required />
                  <Field className="flex-1" label="Scorer" value="P. Kulkarni" required />
                </View>
              </View>
            </SectionCard>

            <SectionCard title="Review" subtitle="Confirm before match">
              <View>
                <ReviewRow label="Match" value={`${homeTeam.name} vs ${awayTeam.name}`} />
                <ReviewRow label="Competition" value={matchMeta.competition} />
                <ReviewRow label="Venue" value={`${matchMeta.venue}, Court 1`} />
                <ReviewRow label="Schedule" value={`${matchMeta.date} · ${matchMeta.startTime} · Match #${matchMeta.matchNo}`} />
                <ReviewRow label="Format" value="Senior · 25-10-25 · 2 time-outs/half" />
                <ReviewRow label="Toss" value="Maharashtra won, chose ball possession" />
              </View>
            </SectionCard>

            <View className="mt-2 flex-row items-center justify-between border-t border-border pt-4">
              <Link href="/setup/teams" asChild>
                <View>
                  <Button label="Back" variant="secondary" />
                </View>
              </Link>
              <Text className="text-[13px] text-foreground-muted">Step 4 of 4</Text>
              <Link href="/timekeeper" asChild>
                <View>
                  <Button label="Confirm & start match" variant="primary" />
                </View>
              </Link>
            </View>
          </View>
        </View>
      </View>
    </ScreenShell>
  );
}
