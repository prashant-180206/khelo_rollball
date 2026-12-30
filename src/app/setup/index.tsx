import { router, Link } from 'expo-router';
import { Text, View } from 'react-native';

import { ScreenShell } from '@/components/ui/screen-shell';
import { SectionCard } from '@/components/ui/section-card';
import { Field } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { SetupStepper } from '@/components/match/setup-stepper';
import { useTournament } from '@/context/tournament-context';

function RadioPill({ label, selected }: { label: string; selected?: boolean }) {
  return (
    <View
      className={`flex-1 items-center justify-center rounded-lg border px-3 py-2 ${
        selected ? 'border-accent bg-accent-soft' : 'border-border-strong bg-surface'
      }`}
    >
      <Text className={`text-sm font-medium ${selected ? 'text-accent' : 'text-foreground-secondary'}`}>
        {label}
      </Text>
    </View>
  );
}

export default function SetupMatchDetailsScreen() {
  const { competitionHelper } = useTournament();

  return (
    <ScreenShell tone="light">
      <View className="gap-5">
        <View className="flex-row flex-wrap items-end justify-between gap-4">
          <View className="gap-1">
            <Text className="text-[13px] text-foreground-muted">{competitionHelper.competition}</Text>
            <Text className="text-2xl font-semibold tracking-tight text-foreground">Match setup</Text>
          </View>
          <Button
            label="Tournament setup"
            variant="secondary"
            onPress={() => router.push('/tournament/setup' as never)}
          />
        </View>

        <Notice
          tone="info"
          title="Competition defaults loaded"
          message={`Match details are pre-filled from ${competitionHelper.sourceTournamentName}. Change format, teams or venues once in Tournament setup instead of re-entering them for every match.`}
        />

        <View className="flex-col gap-6 xl:flex-row">
          <SetupStepper activeId="details" />

          <View className="flex-1 gap-4">
            <SectionCard title="Competition">
              <View className="gap-4">
                <View className="flex-col gap-4 lg:flex-row">
                  <Field className="flex-1" label="Championship" value={competitionHelper.competition} required />
                  <View className="gap-1.5 lg:w-[320px]">
                    <Text className="text-[13px] font-medium text-foreground">Category</Text>
                    <View className="flex-row gap-2">
                      <RadioPill label="Men" selected={competitionHelper.category === 'Men'} />
                      <RadioPill label="Women" selected={competitionHelper.category === 'Women'} />
                    </View>
                  </View>
                </View>
                <View className="flex-col gap-4 lg:flex-row">
                  <Field className="flex-1" label="Age group" value={competitionHelper.ageGroup} hint="Applies the rule-book timing preset" />
                  <Field className="flex-1" label="Match stage" value={competitionHelper.stage} hint="Knockout stages enable extra time" />
                  <Field className="flex-1 lg:max-w-[220px]" label="Match no." value={competitionHelper.matchNo} required />
                </View>
              </View>
            </SectionCard>

            <SectionCard title="Venue and schedule">
              <View className="flex-col gap-4 lg:flex-row lg:flex-wrap">
                <Field className="lg:flex-[2] lg:min-w-[280px]" label="Venue" value={competitionHelper.venue} required />
                <Field className="lg:flex-1 lg:min-w-[120px]" label="Court" value={competitionHelper.court} />
                <Field className="lg:flex-1 lg:min-w-[140px]" label="Date" value={competitionHelper.date} />
                <Field className="lg:flex-1 lg:min-w-[120px]" label="Start time" value={competitionHelper.startTime} />
              </View>
            </SectionCard>

            <SectionCard title="Toss" subtitle="Rule 6.2">
              <View className="flex-col gap-4 lg:flex-row">
                <View className="flex-1 gap-1.5">
                  <Text className="text-[13px] font-medium text-foreground">Won by</Text>
                  <View className="flex-row gap-2">
                    <RadioPill label={competitionHelper.homeTeam} selected />
                    <RadioPill label={competitionHelper.awayTeam} />
                  </View>
                </View>
                <View className="flex-1 gap-1.5">
                  <Text className="text-[13px] font-medium text-foreground">Chose</Text>
                  <View className="flex-row gap-2">
                    <RadioPill label="Ball possession" selected />
                    <RadioPill label="Goal post side" />
                  </View>
                </View>
              </View>
            </SectionCard>

            <View className="mt-2 flex-row items-center justify-between border-t border-border pt-4">
              <Text className="text-[13px] text-foreground-muted">Step 1 of 4</Text>
              <Link href="/setup/rules" asChild>
                <View>
                  <Button label="Continue" variant="primary" />
                </View>
              </Link>
            </View>
          </View>
        </View>
      </View>
    </ScreenShell>
  );
}
