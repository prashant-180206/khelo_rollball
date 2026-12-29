import React from 'react';
import { View } from 'react-native';
import { PSHORT, elapsedAt, fmtDown, fmtMT, pdur } from '../engine';
import { useNow } from '../hooks/useNow';
import { tcode, tcol } from '../lib/matchHelpers';
import { useMatch } from '../store/match';
import { T } from './kit';
import { radius, space, useTheme } from './theme';

/** Remaining time for a timed period, elapsed time for the open-ended Grand Goal. */
export function clockText(now: number): string {
  const { S } = useMatch.getState();
  if (S.period === 'END') return 'FT';
  const d = pdur(S, S.period), el = elapsedAt(S, now);
  return d != null ? fmtDown(d - el) : fmtMT(el);
}

/** The scoreboard plate: dark in every theme, kit-colour edges, amber clock. */
export function ScoreBar() {
  const c = useTheme();
  const { S, D } = useMatch();
  const t = useNow(100, !!S.setup);
  if (!S.setup) return null;
  const side = (id: 'A' | 'B') => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {id === 'A' ? <View style={{ width: 4, height: 22, backgroundColor: tcol(S.setup, id) }} /> : null}
      <T kind="cond" weight="700" size="md" color={c.plateText} style={{ letterSpacing: 1 }}>{tcode(S.setup, id)}</T>
      {id === 'B' ? <View style={{ width: 4, height: 22, backgroundColor: tcol(S.setup, id) }} /> : null}
    </View>
  );
  const running = S.clock.running;
  return (
    <View testID="score-bar" style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: c.plate, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 4, borderWidth: 1, borderColor: c.isDark ? '#2D2A25' : '#000' }}>
      {side('A')}
      <T kind="cond" weight="800" color={c.plateText} testID="score-text" style={{ fontSize: 30, lineHeight: 34, letterSpacing: 1 }}>{D.score.A}–{D.score.B}</T>
      {side('B')}
      <View style={{ width: 1, alignSelf: 'stretch', backgroundColor: '#3B3830', marginVertical: 2 }} />
      <T kind="cond" weight="700" color="#A39D90" style={{ letterSpacing: 1 }}>{PSHORT[S.period]}</T>
      {S.period === 'END' ? null : (
        <T kind="cond" weight="700" testID="clock-text" color={running ? '#F0A81E' : '#8A8374'} style={{ fontSize: 24, lineHeight: 28, letterSpacing: 1.2 }}>{clockText(t)}</T>
      )}
    </View>
  );
}
