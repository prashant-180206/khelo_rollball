import { View } from 'react-native';

import { AuthRequired } from '@/components/auth/auth-required';
import { Notice } from '@/components/ui/notice';
import { ScreenShell } from '@/components/ui/screen-shell';
import { MatchFeed } from '@/components/scorer/match-feed';
import { PossessionBar, Scoreboard } from '@/components/scorer/scoreboard';
import { TeamPanel } from '@/components/scorer/team-panel';
import { useAuth } from '@/context/auth-context';
import { useActiveMatch } from '@/hooks/use-active-match';

export default function ScorerScreen() {
  const { user } = useAuth();
  const { match, isLoading, error } = useActiveMatch();

  if (!user) return <AuthRequired title="Sign in to open the scorer" />;

  if (error || !match) {
    return (
      <ScreenShell tone="dark" maxWidth={1680} contentClassName="pb-16">
        <Notice
          tone={error ? 'danger' : 'info'}
          title={error ? 'Could not load match data' : isLoading ? 'Loading match data' : 'No match available'}
          message={
            error instanceof Error
              ? error.message
              : isLoading
                ? 'Match details will appear when the API responds.'
                : 'Create or schedule a match before opening the scorer.'
          }
        />
      </ScreenShell>
    );
  }

  const lastAction = match.feed[0]
    ? { label: match.feed[0].title, actionLabel: 'Undo' }
    : undefined;

  return (
    <ScreenShell tone="dark" maxWidth={1680} contentClassName="pb-16">
      <View className="gap-4">
        <Scoreboard home={match.home} away={match.away} state={match.state} />
        <PossessionBar home={match.home} away={match.away} state={match.state} />

        <View className="flex-col gap-4 xl:flex-row xl:items-start">
          <View className="w-full flex-col gap-4 lg:flex-row xl:flex-1">
            <TeamPanel team={match.home} />
            <TeamPanel team={match.away} toast={lastAction} />
          </View>
          <MatchFeed entries={match.feed} />
        </View>
      </View>
    </ScreenShell>
  );
}
