import { useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { AuthRequired } from '@/components/auth/auth-required';
import { ScreenShell } from '@/components/ui/screen-shell';
import { Notice } from '@/components/ui/notice';
import { useAuth } from '@/context/auth-context';
import { useActiveMatch } from '@/hooks/use-active-match';
import type { MatchTeam } from '@/lib/match-data';

function timeoutUsed(timeouts: string) {
  return timeouts.split('/')[0]?.trim() || '0';
}

function FullscreenIcon({ active }: { active?: boolean }) {
  if (active) {
    return (
      <View className="relative h-3.5 w-3.5">
        <View className="absolute left-0 top-0 h-1.5 w-1.5 border-b-[1.5px] border-l-[1.5px] border-foreground-muted" />
        <View className="absolute right-0 top-0 h-1.5 w-1.5 border-b-[1.5px] border-r-[1.5px] border-foreground-muted" />
        <View className="absolute bottom-0 left-0 h-1.5 w-1.5 border-l-[1.5px] border-t-[1.5px] border-foreground-muted" />
        <View className="absolute bottom-0 right-0 h-1.5 w-1.5 border-r-[1.5px] border-t-[1.5px] border-foreground-muted" />
      </View>
    );
  }

  return (
    <View className="relative h-3.5 w-3.5">
      <View className="absolute left-0 top-0 h-1.5 w-1.5 border-l-[1.5px] border-t-[1.5px] border-foreground-muted" />
      <View className="absolute right-0 top-0 h-1.5 w-1.5 border-r-[1.5px] border-t-[1.5px] border-foreground-muted" />
      <View className="absolute bottom-0 left-0 h-1.5 w-1.5 border-b-[1.5px] border-l-[1.5px] border-foreground-muted" />
      <View className="absolute bottom-0 right-0 h-1.5 w-1.5 border-b-[1.5px] border-r-[1.5px] border-foreground-muted" />
    </View>
  );
}

type TeamScoreCardProps = {
  team: MatchTeam;
  score: number;
  fouls: number;
  timeouts: string;
  minHeight?: number;
};

function TeamScoreCard({ team, score, fouls, timeouts, minHeight }: TeamScoreCardProps) {
  return (
    <View
      style={minHeight ? { minHeight } : undefined}
      className="flex-1 overflow-hidden rounded-2xl border border-[#232b36] bg-[#11151c]"
    >
      <View style={{ backgroundColor: team.color }} className="h-1 w-full" />
      <View className="flex-1 items-center justify-between px-4 py-6 md:px-8 md:py-9">
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          className="text-center text-[28px] font-bold tracking-tight text-foreground md:text-[42px] xl:text-[46px]"
        >
          {team.name}
        </Text>

        <Text
          className="my-2 text-center text-[112px] font-bold leading-none tracking-tight text-foreground md:my-4 md:text-[176px] xl:text-[210px]"
          style={{ includeFontPadding: false }}
        >
          {score}
        </Text>

        <View className="flex-row items-center justify-center gap-5 md:gap-9">
          <Text className="text-[12px] text-foreground-muted md:text-[17px]">
            Fouls <Text className="font-bold text-foreground">{fouls}</Text>
          </Text>
          <Text className="text-[12px] text-foreground-muted md:text-[17px]">
            Time-outs <Text className="font-bold text-foreground">{timeoutUsed(timeouts)}</Text>
          </Text>
        </View>
      </View>
    </View>
  );
}

function MatchClock({ period, clock }: { period: string; clock: string }) {
  return (
    <View className="items-center justify-center px-2 py-3 lg:w-[230px] xl:w-[300px]">
      <Text className="text-[22px] font-semibold text-foreground-secondary md:text-[28px]">
        {period}
      </Text>
      <Text
        className="mt-2 text-center text-[64px] font-bold leading-none tracking-tight text-foreground md:mt-4 md:text-[96px] xl:text-[112px]"
        style={{ includeFontPadding: false }}
      >
        {clock}
      </Text>
    </View>
  );
}

function PeriodSummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-w-[148px] flex-1 flex-row items-center justify-between rounded-xl border border-[#232b36] bg-[#11151c] px-4 py-3 md:py-3.5">
      <Text className="text-[12px] text-foreground-muted md:text-[13px]">{label}</Text>
      <Text className="ml-3 text-[18px] font-bold text-foreground md:text-[20px]">{value}</Text>
    </View>
  );
}

export default function DisplayScreen() {
  const { user } = useAuth();
  const { match, isLoading, error } = useActiveMatch();
  const { height, width } = useWindowDimensions();
  const [isFullscreen, setIsFullscreen] = useState(false);

  const isCompact = width < 1024;
  const stageMinHeight = isCompact ? undefined : Math.max(420, height - 310);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullscreen = async () => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        } else {
          await document.documentElement.requestFullscreen();
        }
      } catch {
        setIsFullscreen((current) => !current);
      }
      return;
    }
    setIsFullscreen((current) => !current);
  };

  const hideHeader = isFullscreen && Platform.OS !== 'web';

  if (!user) return <AuthRequired title="Sign in to open the arena display" />;

  if (error || !match) {
    return (
      <ScreenShell tone="dark">
        <Notice
          tone={error ? 'danger' : 'info'}
          title={error ? 'Could not load match data' : isLoading ? 'Loading match data' : 'No match available'}
          message={
            error instanceof Error
              ? error.message
              : isLoading
                ? 'Match details will appear when the API responds.'
                : 'Create or schedule a match before opening the arena display.'
          }
        />
      </ScreenShell>
    );
  }

  const periodCards = match.periods.map((period) => ({
    label: period.label,
    value: `${period.home} – ${period.away}`,
  }));

  return (
    <ScreenShell
      tone="dark"
      maxWidth={1680}
      showHeader={!hideHeader}
      contentClassName="pb-8"
    >
      <View className="gap-4">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text className="text-[12px] text-foreground-secondary md:text-[14px]">
            {match.meta.competition} · {match.meta.stage} · Match {match.meta.matchNo}
          </Text>
          <Pressable
            onPress={toggleFullscreen}
            accessibilityRole="button"
            accessibilityLabel={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
            className="flex-row items-center gap-1.5 rounded-lg px-2 py-1.5 active:bg-surface-alt"
          >
            <FullscreenIcon active={isFullscreen} />
            <Text className="text-[12px] text-foreground-secondary md:text-[13px]">
              {isFullscreen ? 'Exit full screen' : 'Full screen'}
            </Text>
          </Pressable>
        </View>

        <View
          style={stageMinHeight ? { minHeight: stageMinHeight } : undefined}
          className="flex-col gap-4 lg:flex-row lg:items-stretch lg:gap-6"
        >
          <TeamScoreCard
            team={match.homeTeam}
            score={match.home.score}
            fouls={match.home.fouls}
            timeouts={match.home.timeouts}
            minHeight={stageMinHeight}
          />
          <MatchClock period={match.state.period} clock={match.state.clock} />
          <TeamScoreCard
            team={match.awayTeam}
            score={match.away.score}
            fouls={match.away.fouls}
            timeouts={match.away.timeouts}
            minHeight={stageMinHeight}
          />
        </View>

        <View className="flex-row flex-wrap gap-2.5">
          {periodCards.map((item) => (
            <PeriodSummaryCard key={item.label} label={item.label} value={item.value} />
          ))}
        </View>
      </View>
    </ScreenShell>
  );
}
