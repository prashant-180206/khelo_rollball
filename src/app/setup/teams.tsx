import { Text, View } from 'react-native';
import { Link } from 'expo-router';

import { awayTeam, homeTeam } from '@/lib/match-data';
import { ScreenShell } from '@/components/ui/screen-shell';
import { SectionCard } from '@/components/ui/section-card';
import { Field } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { SetupStepper } from '@/components/match/setup-stepper';
import { useTournament } from '@/context/tournament-context';

const players = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

function TeamCard({ name, color }: { name: string; color: string }) {
  return (
    <SectionCard title={name} subtitle="Squad & starting six">
      <View className="gap-4">
        <View className="flex-row items-center gap-3">
          <View className="h-4 w-4 rounded-full" style={{ backgroundColor: color }} />
          <Text className="text-sm text-foreground-secondary">Team colour used on scorer and display</Text>
        </View>
        <View className="flex-row flex-wrap gap-2">
          {players.map((p) => (
            <View key={p} className="min-w-[72px] rounded-lg border border-border bg-surface-alt px-3 py-2">
              <Text className="text-xs text-foreground-muted">Player</Text>
              <Text className="text-sm font-semibold text-foreground">#{p}</Text>
            </View>
          ))}
        </View>
        <View className="flex-col gap-4 lg:flex-row">
          <Field className="flex-1" label="Captain" value="Player #7" />
          <Field className="flex-1" label="Goalkeeper" value="Player #1" />
        </View>
      </View>
    </SectionCard>
  );
}

export default function SetupTeamsScreen() {
  const { competitionHelper } = useTournament();

  return (
    <ScreenShell tone="light">
      <View className="gap-5">
        <View className="gap-1">
          <Text className="text-[13px] text-foreground-muted">{competitionHelper.competition}</Text>
          <Text className="text-2xl font-semibold tracking-tight text-foreground">Match setup</Text>
        </View>

        <View className="flex-col gap-6 xl:flex-row">
          <SetupStepper activeId="teams" />

          <View className="flex-1 gap-4">
            <TeamCard name={competitionHelper.homeTeam} color={homeTeam.color} />
            <TeamCard name={competitionHelper.awayTeam} color={awayTeam.color} />

            <View className="mt-2 flex-row items-center justify-between border-t border-border pt-4">
              <Link href="/setup/rules" asChild>
                <View>
                  <Button label="Back" variant="secondary" />
                </View>
              </Link>
              <Text className="text-[13px] text-foreground-muted">Step 3 of 4</Text>
              <Link href="/setup/officials" asChild>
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
