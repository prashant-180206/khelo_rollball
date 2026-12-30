import { Text, View } from 'react-native';

import { AuthRequired } from '@/components/auth/auth-required';
import { ScreenShell } from '@/components/ui/screen-shell';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { useAuth } from '@/context/auth-context';
import { useActiveMatch } from '@/hooks/use-active-match';

function PeriodStep({ label, sub, active }: { label: string; sub: string; active?: boolean }) {
  return (
    <View className="min-w-[110px] flex-1 gap-1.5">
      <View className="flex-row items-center">
        <View className={`h-4 w-4 rounded-full border-2 ${active ? 'border-accent bg-[#0c0e12]' : 'border-border-strong bg-surface'}`} />
        <View className={`ml-2 h-0.5 flex-1 rounded-full ${sub ? 'bg-border-strong' : 'bg-transparent'}`} />
      </View>
      <Text className={`text-[13px] font-semibold ${active ? 'text-foreground' : 'text-foreground-secondary'}`}>{label}</Text>
      {sub ? <Text className="text-xs text-foreground-muted">{sub}</Text> : null}
    </View>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-w-[120px] flex-1 rounded-lg border border-border bg-surface-alt p-4">
      <Text className="text-xs text-foreground-muted">{label}</Text>
      <Text className="mt-2 text-xl font-semibold text-foreground">{value}</Text>
    </View>
  );
}

export default function TimekeeperScreen() {
  const { user } = useAuth();
  const { match, isLoading, error } = useActiveMatch();

  if (!user) return <AuthRequired title="Sign in to open the timekeeper" />;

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
                : 'Create or schedule a match before opening the timekeeper.'
          }
        />
      </ScreenShell>
    );
  }

  const currentPeriod = match.periods.find((period) => period.label === match.state.period);
  const statusLabel = match.state.status.replace(/([a-z])([A-Z])/g, '$1 $2');
  const suspensions = [...match.home.players, ...match.away.players]
    .filter((player) => player.suspension)
    .map((player) => `#${player.no} ${player.name}: ${player.suspension}`);

  return (
    <ScreenShell tone="dark" maxWidth={1440}>
      <View className="gap-4">
        <Card className="p-4 md:p-5">
          <View className="flex-row flex-wrap items-center justify-between gap-4">
            <View className="flex-1">
              <View className="flex-row flex-wrap gap-y-3">
                {match.periods.map((period) => (
                  <PeriodStep
                    key={period.label}
                    label={period.label}
                    sub={`${period.durationMin} min`}
                    active={period.label === match.state.period}
                  />
                ))}
              </View>
            </View>
            <Button label="Change period" variant="secondary" tone="dark" />
          </View>
        </Card>

        <View className="flex-col gap-4 xl:flex-row">
          <Card className="flex-1 p-5 md:p-6">
            <View className="flex-row flex-wrap items-start justify-between gap-4">
              <View className="flex-row items-center gap-2">
                <Text className="text-xl font-semibold tracking-tight text-foreground">{match.state.period}</Text>
                <View className="rounded-full bg-amber-500/15 px-3 py-1">
                  <Text className="text-xs font-semibold text-amber-300">{statusLabel}</Text>
                </View>
              </View>
              <Text className="text-[13px] text-foreground-muted">
                {currentPeriod?.durationMin ?? 0}:00 countdown · Match time{' '}
                <Text className="font-semibold text-foreground-secondary">{match.state.clock}</Text>
              </Text>
            </View>

            <View className="items-center py-10 md:py-14">
              <Text className="text-[96px] font-bold tracking-tighter text-foreground md:text-[160px]">{match.state.clock}</Text>
              <Text className="mt-2 text-sm text-foreground-muted">
                {match.state.status === 'Running' ? 'Match clock is running.' : 'Match clock is not running.'}
              </Text>
            </View>

            <View className="flex-row flex-wrap items-center justify-center gap-3">
              <Button label="Start" variant="primary" tone="dark" className="min-w-[140px]" />
              <Button label="Reset period" variant="secondary" tone="dark" />
              <Button label="End period" variant="secondary" tone="dark" />
            </View>
          </Card>

          <Card className="w-full p-5 xl:w-[400px]">
            <Text className="text-base font-semibold text-foreground">Match status</Text>
            <View className="mt-4 gap-3">
              <View className="rounded-lg border border-border bg-surface-alt p-4">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: match.home.color }} />
                    <Text className="text-sm font-semibold text-foreground">{match.home.short}</Text>
                  </View>
                  <Text className="text-2xl font-bold text-foreground">{match.home.score}</Text>
                </View>
                <View className="my-3 h-px bg-border" />
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: match.away.color }} />
                    <Text className="text-sm font-semibold text-foreground">{match.away.short}</Text>
                  </View>
                  <Text className="text-2xl font-bold text-foreground">{match.away.score}</Text>
                </View>
              </View>

              <StatBox label="Period" value={match.state.period} />
              <StatBox label="Venue" value={match.meta.venue || 'Not scheduled'} />
              <StatBox label="Competition" value={match.meta.competition || match.meta.stage} />
            </View>
          </Card>
        </View>

        <Card className="p-5">
          <Text className="text-base font-semibold text-foreground">Controls</Text>
          <View className="mt-4 flex-row flex-wrap gap-3">
            <StatBox label={`Time-outs (${match.home.short})`} value={match.home.timeouts} />
            <StatBox label={`Time-outs (${match.away.short})`} value={match.away.timeouts} />
            <StatBox label="Suspensions" value={suspensions.join(' · ') || 'None'} />
            <StatBox label="Buzzer" value={match.state.buzzerStatus} />
          </View>
        </Card>
      </View>
    </ScreenShell>
  );
}
