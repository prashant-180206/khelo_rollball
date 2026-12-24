// Timekeeper console: periods, game clock, time-outs, suspensions, buzzer.
import React, { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import {
  ORDER, PERIODS, elapsedAt, isExpired, nextPeriod, pdur, suspList, toInfo, fmtDown, fmtMT, fmtSec, type PeriodKey, type TeamId,
} from '../../../engine';
import { useNow } from '../../../hooks/useNow';
import { jerseyLabel, pname, tcode, tcol, tname } from '../../../lib/matchHelpers';
import { now, useMatch } from '../../../store/match';
import { Badge, Button, Card, Chip, Notice, SectionLabel, T, TeamDot } from '../../../ui/kit';
import { Confirm } from '../../../ui/Confirm';
import { NeedSetup } from '../../../ui/NeedSetup';
import { radius, space, useTheme } from '../../../ui/theme';

function TimekeeperBody() {
  const c = useTheme();
  const { width } = useWindowDimensions();
  const { S, D, dispatch, notify } = useMatch();
  const setup = S.setup!;
  const t = useNow(100);
  const [confirm, setConfirm] = useState<{ title: string; body: string; label: string; run: () => void } | null>(null);

  const d = pdur(S, S.period), el = elapsedAt(S, t);
  const big = S.period === 'END' ? 'FT' : d != null ? fmtDown(d - el) : fmtMT(el);
  const expired = isExpired(S, t);
  const next = nextPeriod(S, D);
  const finished = S.status === 'final';
  const wide = width >= 900;
  const timeoutLeft = S.timeout ? Math.max(0, S.timeout.dur - (t - S.timeout.startedAt)) : 0;

  const startPause = () => {
    if (!S.setup || S.period === 'END') return;
    if (!S.clock.running && isExpired(S, now())) { notify(`${PERIODS[S.period]} is over. Move to the next period.`); return; }
    dispatch({ type: S.clock.running ? 'CLOCK_PAUSE' : 'CLOCK_START' });
  };

  const goNext = (to: PeriodKey) => {
    if (S.clock.running) setConfirm({ title: `End ${PERIODS[S.period]} now?`, body: `The clock is still running. It will stop and the match moves to ${PERIODS[to]}.`, label: `Go to ${PERIODS[to]}`, run: () => dispatch({ type: 'SET_PERIOD', period: to }) });
    else if (to === 'END') setConfirm({ title: 'End the match?', body: `Final score ${tname(setup, 'A')} ${D.score.A} – ${D.score.B} ${tname(setup, 'B')}. The scoresheet will be ready for sign-off.`, label: 'End match', run: () => dispatch({ type: 'SET_PERIOD', period: 'END' }) });
    else dispatch({ type: 'SET_PERIOD', period: to });
  };

  const susp = suspList(S, D, t);
  const adj = (sec: number, label: string) => <Button key={label} label={label} onPress={() => dispatch({ type: 'CLOCK_ADJUST', sec })} disabled={finished} style={{ flex: 1 }} />;

  return (
    <ScrollView contentContainerStyle={{ padding: space.md, gap: space.md, paddingBottom: 100 }} testID="timekeeper-screen">
      {S.verified ? <Notice tone="warning" icon="lock-closed" text="Scoresheet verified and locked." /> : null}
      <Card>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {ORDER.map(p => <Chip key={p} small label={PERIODS[p]} selected={S.period === p} onPress={() => p !== S.period && dispatch({ type: 'SET_PERIOD', period: p })} testID={`period-${p}`} />)}
        </ScrollView>
      </Card>

      {finished ? <Notice tone="success" icon="flag" text={`Match finished. ${D.winner === 'draw' ? 'Draw' : tname(setup, D.winner as TeamId) + ' win'} ${D.score.A}–${D.score.B}. The scoresheet is ready for sign-off.`} /> : null}
      {S.timeout ? <Notice tone="warning" icon="pause-circle" text={`Time-out: ${tname(setup, S.timeout.team)} · ${fmtSec(timeoutLeft)} left`} /> : null}

      <View style={{ flexDirection: wide ? 'row' : 'column', gap: space.md }}>
        <Card style={{ flex: 2, alignItems: 'center', gap: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <T size="lg" kind="cond" weight="700" caps style={{ fontSize: 22 }}>{PERIODS[S.period]}</T>
            <Badge label={S.clock.running ? 'Running' : expired ? 'Time up' : 'Stopped'} tone={S.clock.running ? 'success' : expired ? 'danger' : 'neutral'} />
          </View>
          <View style={{ alignSelf: 'stretch', backgroundColor: c.plate, borderRadius: radius.md, alignItems: 'center', paddingVertical: space.md, borderWidth: 1, borderColor: c.isDark ? '#2D2A25' : '#000' }}>
            <T testID="big-clock" kind="cond" weight="700" style={{ fontSize: wide ? 150 : 104, lineHeight: wide ? 156 : 108, letterSpacing: 3 }} color={expired ? '#E4604A' : S.clock.running ? '#F0A81E' : '#8A8374'}>{big}</T>
          </View>
          <T muted>{d != null ? `of ${Math.round(d / 60000)} min` : S.period === 'GG' ? 'Next goal wins' : ''}</T>
          <View style={{ flexDirection: 'row', gap: space.sm, alignSelf: 'stretch', alignItems: 'center' }}>
            {adj(-1, '−1 s')}
            <Button testID="clock-toggle" label={S.clock.running ? 'Pause' : S.clock.base > 0 ? 'Resume' : 'Start'} icon={S.clock.running ? 'pause' : 'play'} variant={S.clock.running ? 'secondary' : 'primary'} size="lg" style={{ flex: 3 }} disabled={finished} onPress={startPause} />
            {adj(1, '+1 s')}
          </View>
          <View style={{ flexDirection: 'row', gap: space.sm, alignSelf: 'stretch' }}>
            {adj(-60, '−1 min')}{adj(-10, '−10 s')}{adj(10, '+10 s')}{adj(60, '+1 min')}
          </View>
          <View style={{ flexDirection: 'row', gap: space.sm, alignSelf: 'stretch', flexWrap: 'wrap' }}>
            <Button label="Official time-out" icon="flag" disabled={finished} onPress={() => dispatch({ type: 'OFFICIAL_TO' })} style={{ flex: 1 }} />
            <Button testID="buzzer" label="Buzzer" icon="volume-high" onPress={() => dispatch({ type: 'BUZZER' })} style={{ flex: 1 }} />
            <Button label="Reset clock" icon="refresh" variant="ghost" disabled={finished} onPress={() => setConfirm({ title: `Reset the ${PERIODS[S.period]} clock?`, body: 'The clock goes back to the start of this period. Events already logged are kept.', label: 'Reset clock', run: () => dispatch({ type: 'CLOCK_RESET' }) })} />
          </View>
          {next && !finished ? (
            <Button testID="next-period" label={next === 'END' ? 'End match' : `Next: ${PERIODS[next]}`} icon="arrow-forward" variant={expired ? 'primary' : 'secondary'} size="lg" block onPress={() => goNext(next)} />
          ) : null}
        </Card>

        <View style={{ flex: 1, gap: space.md }}>
          <Card style={{ gap: space.sm }}>
            <T weight="700">Team time-outs <T muted>· {setup.rules.toSec} s</T></T>
            {(['A', 'B'] as TeamId[]).map(team => {
              const info = toInfo(S, D, team);
              const active = S.timeout?.team === team;
              return (
                <View key={team} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  <TeamDot color={tcol(setup, team)} />
                  <View style={{ flex: 1 }}>
                    <T weight="600">{tname(setup, team)}</T>
                    <T size="xs" muted>{active ? `${fmtSec(timeoutLeft)} left` : info.ok ? `${info.used}/${info.limit} used` : info.why}</T>
                  </View>
                  {active ? <Button label="End" onPress={() => dispatch({ type: 'TIMEOUT_END', tid: S.timeout!.id })} /> : <Button testID={`tk-to-${team}`} label="Start" disabled={!info.ok} onPress={() => dispatch({ type: 'TIMEOUT', team })} />}
                </View>
              );
            })}
          </Card>
          <Card style={{ gap: space.sm }}>
            <T weight="700">Suspensions <T muted>· {setup.rules.suspMin} min on yellow</T></T>
            {susp.length === 0 ? <T muted>No active suspensions. Yellow cards entered by the Scorer start a timer here. Timers run only while the game clock runs.</T> : susp.map(x => (
              <View key={x.e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, backgroundColor: x.rem <= 0 ? c.successSoft : c.surface2, borderRadius: radius.md }}>
                <TeamDot color={tcol(setup, x.e.team as TeamId)} />
                <View style={{ flex: 1 }}>
                  <T weight="600">{tcode(setup, x.e.team as TeamId)} {jerseyLabel(x.e.jersey as string)} {pname(setup, x.e.team as TeamId, x.e.jersey as string, true)}</T>
                  <T size="xs" muted>{x.rem <= 0 ? 'Served: can return' : `${fmtSec(x.rem)} left`}</T>
                </View>
                <Button label={x.rem <= 0 ? 'Return' : 'Release'} onPress={() => dispatch({ type: 'RELEASE', target: x.e.id })} />
              </View>
            ))}
          </Card>
        </View>
      </View>
      <SectionLabel>Shortcuts</SectionLabel>
      <T size="xs" muted>Entries made on the Scorer tab are timed from this clock. Other devices follow it automatically.</T>
      <Confirm visible={!!confirm} title={confirm?.title ?? ''} body={confirm?.body} confirmLabel={confirm?.label} onCancel={() => setConfirm(null)} onConfirm={() => { confirm?.run(); setConfirm(null); }} />
    </ScrollView>
  );
}

export default function Timekeeper() {
  return <NeedSetup><TimekeeperBody /></NeedSetup>;
}
