import { View } from 'react-native';

import { ScreenShell } from '@/components/ui/screen-shell';
import { MatchFeed } from '@/components/scorer/match-feed';
import { PossessionBar, Scoreboard } from '@/components/scorer/scoreboard';
import { TeamPanel } from '@/components/scorer/team-panel';
import {
  awayScorerTeam,
  homeScorerTeam,
  lastAction,
  matchFeed,
} from '@/lib/scorer-data';

export default function ScorerScreen() {
  return (
    <ScreenShell tone="dark" maxWidth={1680} contentClassName="pb-16">
      <View className="gap-4">
        <Scoreboard home={homeScorerTeam} away={awayScorerTeam} />
        <PossessionBar home={homeScorerTeam} away={awayScorerTeam} />

        <View className="flex-col gap-4 xl:flex-row xl:items-start">
          <View className="w-full flex-col gap-4 lg:flex-row xl:flex-1">
            <TeamPanel team={homeScorerTeam} />
            <TeamPanel team={awayScorerTeam} toast={lastAction} />
          </View>
          <MatchFeed entries={matchFeed} />
        </View>
      </View>
    </ScreenShell>
  );
}
