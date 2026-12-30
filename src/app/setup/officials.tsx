import { Text, View } from 'react-native';
import { Link } from 'expo-router';

import { ScreenShell } from '@/components/ui/screen-shell';
import { SectionCard } from '@/components/ui/section-card';
import { Field } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { SetupStepper } from '@/components/match/setup-stepper';
import { useTournament } from '@/context/tournament-context';
import { useActiveMatch } from '@/hooks/use-active-match';

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-start justify-between gap-4 border-b border-border py-3 last:border-b-0">
      <Text className="text-sm text-foreground-muted">{label}</Text>
      <Text className="max-w-[60%] text-right text-sm font-medium text-foreground">{value}</Text>
    </View>
  );
}

export default function SetupOfficialsScreen() {
  const { competitionHelper } = useTournament();
  const { match } = useActiveMatch();
  const officialName = (role: string) =>
    match?.officials.find((official) => official.role === role)?.name ?? '';

  return (
    <ScreenShell tone="light">
      <View className="gap-5">
        <View className="gap-1">
          <Text className="text-[13px] text-foreground-muted">{competitionHelper.competition}</Text>
          <Text className="text-2xl font-semibold tracking-tight text-foreground">Match setup</Text>
        </View>

        <View className="flex-col gap-6 xl:flex-row">
          <SetupStepper activeId="officials" />

          <View className="flex-1 gap-4">
            <SectionCard title="Officials">
              <View className="gap-4">
                <View className="flex-col gap-4 lg:flex-row">
                  <Field className="flex-1" label="Referee 1" value={officialName('Referee1')} placeholder="Assign from match operations" required />
                  <Field className="flex-1" label="Referee 2" value={officialName('Referee2')} placeholder="Assign from match operations" />
                </View>
                <View className="flex-col gap-4 lg:flex-row">
                  <Field className="flex-1" label="Timekeeper" value={officialName('Timekeeper')} placeholder="Assign from match operations" required />
                  <Field className="flex-1" label="Scorer" value={officialName('Scorer')} placeholder="Assign from match operations" required />
                </View>
              </View>
            </SectionCard>

            <SectionCard title="Review" subtitle="Confirm before match">
              <View>
                <ReviewRow label="Match" value={match ? `${match.home.name} vs ${match.away.name}` : `${competitionHelper.homeTeam} vs ${competitionHelper.awayTeam}`} />
                <ReviewRow label="Competition" value={match?.meta.competition || competitionHelper.competition} />
                <ReviewRow label="Venue" value={match?.meta.venue || `${competitionHelper.venue}, ${competitionHelper.court}`} />
                <ReviewRow label="Schedule" value={match ? `${match.meta.date || 'Date TBD'} · ${match.meta.startTime || 'Time TBD'} · Match #${match.meta.matchNo}` : `${competitionHelper.date} · ${competitionHelper.startTime} · Match #${competitionHelper.matchNo}`} />
                <ReviewRow label="Format" value={`${competitionHelper.ageGroup} · ${competitionHelper.timingLabel} · ${competitionHelper.timeoutsPerHalf} time-out(s)/half`} />
                <ReviewRow label="Toss" value={match?.toss.wonBy ? `${match.toss.wonBy} won, chose ${match.toss.choice || 'not recorded'}` : 'Not recorded'} />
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
