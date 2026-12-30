import { Text, View } from 'react-native';
import { Link } from 'expo-router';

import { ScreenShell } from '@/components/ui/screen-shell';
import { SectionCard } from '@/components/ui/section-card';
import { Field } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { SetupStepper } from '@/components/match/setup-stepper';
import { useTournament } from '@/context/tournament-context';

function Preset({ label, sub, value, note, selected }: { label: string; sub: string; value: string; note: string; selected?: boolean }) {
  return (
    <View className={`min-w-[150px] flex-1 rounded-lg border p-4 ${selected ? 'border-accent bg-accent-soft' : 'border-border bg-surface'}`}>
      <View className="flex-row items-center justify-between">
        <Text className="text-sm font-semibold text-foreground">{label}</Text>
        {selected ? <Text className="text-xs font-semibold text-accent">●</Text> : null}
      </View>
      <Text className="mt-1 text-xs text-foreground-muted">{sub}</Text>
      <Text className="mt-3 text-2xl font-semibold tracking-tight text-foreground">{value}</Text>
      <Text className="mt-2 text-xs text-foreground-muted">{note}</Text>
    </View>
  );
}

export default function SetupRulesScreen() {
  const { competitionHelper } = useTournament();

  return (
    <ScreenShell tone="light">
      <View className="gap-5">
        <View className="flex-row flex-wrap items-end justify-between gap-4">
          <View className="gap-1">
            <Text className="text-[13px] text-foreground-muted">{competitionHelper.competition}</Text>
            <Text className="text-2xl font-semibold tracking-tight text-foreground">Match setup</Text>
          </View>
          <Text className="text-xs font-medium text-accent-text">
            Timing preset: {competitionHelper.timingLabel} · from tournament setup
          </Text>
        </View>

        <View className="flex-col gap-6 xl:flex-row">
          <SetupStepper activeId="rules" />

          <View className="flex-1 gap-4">
            <SectionCard title="Timing preset" subtitle="Rule 6.1">
              <View className="gap-4">
                <View className="flex-row flex-wrap gap-3">
                  <Preset label="Senior" sub="Above 17" value="25 · 10 · 25" note="2 time-outs per half" selected={competitionHelper.rulesPresetId === 'senior'} />
                  <Preset label="Junior" sub="Under 17" value="15 · 5 · 15" note="1 time-out per half" selected={competitionHelper.rulesPresetId === 'junior'} />
                  <Preset label="Sub-Junior" sub="Under 14" value="10 · 2 · 10" note="1 time-out per half" selected={competitionHelper.rulesPresetId === 'sub_junior'} />
                  <Preset label="Mini" sub="Under 11" value="7 · 2 · 7" note="1 time-out per half" selected={competitionHelper.rulesPresetId === 'mini'} />
                  <Preset label="Custom" sub="Tournament regulation" value={competitionHelper.timingLabel} note="Edit values below" />
                </View>
                <Text className="text-[13px] text-foreground-muted">
                  Half · interval · half, in minutes. Selecting a preset fills the timing fields below.
                </Text>
              </View>
            </SectionCard>

            <View className="flex-col gap-4 lg:flex-row">
              <SectionCard title="Match timing" subtitle="Rule 6.1" className="flex-1">
                <View className="flex-row gap-4">
                  <Field className="flex-1" label="Half duration" value={competitionHelper.halfMinutes} hint="min" />
                  <Field className="flex-1" label="Half-time interval" value={competitionHelper.intervalMinutes} hint="min" />
                </View>
              </SectionCard>
              <SectionCard title="Team time-outs" subtitle="Rule 6.8" className="flex-1">
                <View className="gap-4">
                  <View className="flex-row gap-4">
                    <Field className="flex-1" label="Per team, per half" value={competitionHelper.timeoutsPerHalf} />
                    <Field className="flex-1" label="Length" value={`${competitionHelper.timeoutSeconds} s`} />
                  </View>
                  <Text className="text-[13px] text-foreground-muted">Extra time time-outs: off (rule book default)</Text>
                </View>
              </SectionCard>
            </View>

            <SectionCard title="Discipline" subtitle="Rule 7, 7.8">
              <View className="gap-4">
                <View className="flex-col gap-4 lg:flex-row">
                  <Field className="flex-1" label="Suspension on yellow card" value={competitionHelper.yellowCardMinutes} hint="minutes (0 turns timer off)" />
                  <Field className="flex-1" label="Personal fouls to send-off" value={competitionHelper.foulsToSendOff} />
                </View>
                <Field label="Team foul that starts penalty throws" value={competitionHelper.teamFoulPenaltyThreshold} hint="Every team foul from this one on gives the opponent a penalty throw." />
              </View>
            </SectionCard>

            <View className="mt-2 flex-row items-center justify-between border-t border-border pt-4">
              <Link href={'/setup' as never} asChild>
                <View>
                  <Button label="Back" variant="secondary" />
                </View>
              </Link>
              <Text className="text-[13px] text-foreground-muted">Step 2 of 4</Text>
              <Link href="/setup/teams" asChild>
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
