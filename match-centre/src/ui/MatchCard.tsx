import { router } from 'expo-router';
import React, { memo } from 'react';
import { Pressable, View } from 'react-native';
import { fmtDate } from '../lib/matchHelpers';
import type { MatchSummary } from '../types/api';
import { Badge, T, TeamDot } from './kit';
import { radius, space, useTheme } from './theme';

const STATUS: Record<MatchSummary['status'], { label: string; tone: 'neutral' | 'success' | 'warning' | 'danger' | 'info' }> = {
  scheduled: { label: 'Scheduled', tone: 'neutral' },
  ready: { label: 'Ready', tone: 'warning' },
  live: { label: 'Live', tone: 'danger' },
  final: { label: 'Full time', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  abandoned: { label: 'Abandoned', tone: 'neutral' },
};

/** A fixture, laid out like a programme line: teams stacked, score in a column on the right. */
export const MatchCard = memo(function MatchCard({ m }: { m: MatchSummary }) {
  const c = useTheme();
  const st = STATUS[m.status];
  const shown = m.status === 'live' || m.status === 'final';
  const rail = m.status === 'live' ? c.danger : m.status === 'ready' ? c.accent : m.status === 'final' ? c.border : c.rule;
  const lead = shown && m.score.A !== m.score.B ? (m.score.A > m.score.B ? 'A' : 'B') : null;
  const row = (id: 'A' | 'B') => {
    const team = id === 'A' ? m.teamA : m.teamB;
    const won = m.status === 'final' && lead === id;
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 34 }}>
        <TeamDot color={team.color} size={12} />
        <T size="lg" kind="cond" weight={won || m.status !== 'final' ? '700' : '500'} caps={false} numberOfLines={1} style={{ flex: 1, fontSize: 22, letterSpacing: 0.3 }} color={m.status === 'final' && !won ? c.textMuted : c.text}>{team.name}</T>
        <T kind="cond" weight="800" style={{ fontSize: 28, minWidth: 28, textAlign: 'right' }} color={m.status === 'final' && !won ? c.textMuted : c.text}>{shown ? m.score[id] : ''}</T>
      </View>
    );
  };
  return (
    <Pressable testID={`match-${m.id}`} accessibilityRole="button" onPress={() => router.push(`/match/${m.id}`)}
      style={({ pressed }) => ({ backgroundColor: pressed ? c.surface2 : c.surface, borderWidth: 1, borderColor: c.border, borderLeftWidth: 4, borderLeftColor: rail, borderRadius: radius.md, paddingVertical: space.md, paddingHorizontal: space.lg })}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm, marginBottom: 4 }}>
        <T muted kind="cond" weight="600" caps numberOfLines={1} style={{ flex: 1, fontSize: 13, letterSpacing: 1.1 }}>{m.tournament} · {m.stage} · M{m.matchNo}</T>
        <Badge label={st.label} tone={st.tone} />
      </View>
      {row('A')}
      {row('B')}
      <T size="xs" muted style={{ marginTop: 6 }} numberOfLines={1}>{fmtDate(m.date)} · {m.time} · Court {m.court} · {m.venue}</T>
    </Pressable>
  );
});
