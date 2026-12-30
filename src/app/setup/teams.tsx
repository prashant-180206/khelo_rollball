import { Text, View } from 'react-native';
import { Link } from 'expo-router';

import { Notice } from '@/components/ui/notice';
import { ScreenShell } from '@/components/ui/screen-shell';
import { SectionCard } from '@/components/ui/section-card';
import { Button } from '@/components/ui/button';
import { SetupStepper } from '@/components/match/setup-stepper';
import { useTournament } from '@/context/tournament-context';
import { useActiveMatch } from '@/hooks/use-active-match';

function TeamCard({
  name,
  color,
  players,
}: {
  name: string;
  color: string;
  players: { no: string; name: string; tags?: string[] }[];
}) {
  return (
    <SectionCard title={name} subtitle={`${players.length} match roster players`}>
      <View className="gap-4">
        <View className="flex-row items-center gap-3">
          <View className="h-4 w-4 rounded-full" style={{ backgroundColor: color }} />
          <Text className="text-sm text-foreground-secondary">Team colour used on scorer and display</Text>
        </View>
        <View className="flex-row flex-wrap gap-2">
          {players.length ? players.map((player) => (
            <View key={player.no} className="min-w-[110px] rounded-lg border border-border bg-surface-alt px-3 py-2">
              <Text className="text-xs text-foreground-muted">#{player.no}</Text>
              <Text className="text-sm font-semibold text-foreground">{player.name}</Text>
              {player.tags?.length ? (
                <Text className="text-xs text-foreground-muted">{player.tags.join(' · ')}</Text>
              ) : null}
            </View>
          )) : (
            <Text className="text-sm text-foreground-muted">No roster players are available for this match.</Text>
          )}
        </View>
      </View>
    </SectionCard>
  );
}

export default function SetupTeamsScreen() {
  const { competitionHelper } = useTournament();
  const { match, isLoading, error } = useActiveMatch();
  const allPlayers = (team: NonNullable<typeof match>['home']) => [...team.players, ...team.bench];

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
            {error || !match ? (
              <Notice
                tone={error ? 'danger' : 'info'}
                title={error ? 'Could not load match roster' : isLoading ? 'Loading match roster' : 'No match selected'}
                message={
                  error instanceof Error
                    ? error.message
                    : isLoading
                      ? 'Team and player details will appear when the API responds.'
                      : 'Schedule a match with teams before reviewing the roster.'
                }
              />
            ) : (
              <>
                <TeamCard
                  name={match.home.name}
                  color={match.home.color}
                  players={allPlayers(match.home)}
                />
                <TeamCard
                  name={match.away.name}
                  color={match.away.color}
                  players={allPlayers(match.away)}
                />
              </>
            )}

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
