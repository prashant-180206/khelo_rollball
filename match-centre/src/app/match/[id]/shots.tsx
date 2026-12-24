// Court heatmap and shot map (client feature 1).
// Filter by team, half and player. Heatmap = where attacking shots came from.
// Shot map = every shot, shape and colour by outcome. Tap the court to inspect a shot.
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import {
  COURT_W, DEFAULT_FILTER, displayPos, filterShots, heatGrid, summarise, type HalfFilter, type ShotFilter,
} from '../../../court/geometry';
import { GOAL_HOW, OUTCOME_LABEL, PSHORT, describeShot, fmtMT, type ShotOutcome, type TeamId } from '../../../engine';
import { jerseyLabel, pname, tcode, tcol, tname } from '../../../lib/matchHelpers';
import { useMatch } from '../../../store/match';
import { Court, type Marker } from '../../../ui/Court';
import { Card, Chip, EmptyState, Notice, Segmented, SectionLabel, T, TeamDot } from '../../../ui/kit';
import { NeedSetup } from '../../../ui/NeedSetup';
import { OUTCOME_COLOR, radius, space, useTheme } from '../../../ui/theme';

type Mode = 'both' | 'heat' | 'map';
const GLYPH: Record<ShotOutcome, string> = { goal: '●', saved: '◯', pole: '■', close: '▲', wide: '✕' };
const HALVES: { value: HalfFilter; label: string }[] = [{ value: 'all', label: 'Whole match' }, { value: 'H1', label: '1st half' }, { value: 'H2', label: '2nd half' }, { value: 'ET', label: 'Extra time' }];

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  const c = useTheme();
  return (
    <View style={{ flex: 1, minWidth: 80, backgroundColor: c.surface2, borderRadius: radius.md, padding: space.md }}>
      <T size="xs" muted>{label}</T>
      <T size="xl" weight="800">{value}</T>
      {sub ? <T size="xs" muted>{sub}</T> : null}
    </View>
  );
}

function ShotsBody() {
  const c = useTheme();
  const { width } = useWindowDimensions();
  const { S, D } = useMatch();
  const setup = S.setup!;
  const [filter, setFilter] = useState<ShotFilter>(DEFAULT_FILTER);
  const [mode, setMode] = useState<Mode>('both');
  const [selected, setSelected] = useState<string | null>(null);

  const shots = useMemo(() => filterShots(D, filter), [D, filter]);
  const sum = useMemo(() => summarise(shots), [shots]);
  const both = filter.team === 'all';
  const located = useMemo(() => shots.map(s => ({ s, p: displayPos(s, both) })).filter((x): x is { s: typeof x.s; p: NonNullable<typeof x.p> } => !!x.p), [shots, both]);
  const heat = useMemo(() => (mode === 'map' ? null : heatGrid(located.map(l => l.p))), [located, mode]);
  const markers: Marker[] = useMemo(() => (mode === 'heat' ? [] : located.map(l => ({ id: l.s.id, x: l.p.x, y: l.p.y, outcome: l.s.outcome, team: l.s.team, selected: l.s.id === selected }))), [located, mode, selected]);
  const sel = shots.find(s => s.id === selected) ?? null;

  const playersWithShots = useMemo(() => {
    if (filter.team === 'all') return [];
    return [...new Set(D.shots[filter.team].map(s => s.jersey))].sort((a, b) => Number(a) - Number(b));
  }, [D, filter.team]);

  const courtW = Math.min(width - space.md * 2, 880);
  const pickNearest = (p: { x: number; y: number }) => {
    let best: string | null = null, bd = 2.0 * 2.0;
    for (const l of located) { const d = (l.p.x - p.x) ** 2 + (l.p.y - p.y) ** 2; if (d < bd) { bd = d; best = l.s.id; } }
    setSelected(best);
  };

  const goalsByHow = GOAL_HOW.map(h => ({ ...h, n: shots.filter(s => s.outcome === 'goal' && (s.how ?? 'direct') === h.key).length }));

  if (!D.shots.A.length && !D.shots.B.length) {
    return <EmptyState icon="locate-outline" title="No shots yet" body="Shots and goals logged on the Scorer tab appear here, with a heatmap once locations are marked." />;
  }

  return (
    <ScrollView contentContainerStyle={{ padding: space.md, gap: space.md, paddingBottom: 80, alignItems: 'center' }} testID="shots-screen">
      <View style={{ width: courtW, gap: space.sm }}>
        <Segmented value={filter.team} onChange={t => { setFilter({ ...filter, team: t, jersey: 'all' }); setSelected(null); }}
          options={[{ value: 'all', label: 'Both teams' }, { value: 'A', label: tname(setup, 'A'), color: tcol(setup, 'A') }, { value: 'B', label: tname(setup, 'B'), color: tcol(setup, 'B') }]} />
        <Segmented value={filter.half} onChange={h => { setFilter({ ...filter, half: h }); setSelected(null); }} options={HALVES} />
        {playersWithShots.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            <Chip small label="All players" selected={filter.jersey === 'all'} onPress={() => setFilter({ ...filter, jersey: 'all' })} testID="player-all" />
            {playersWithShots.map(j => <Chip key={j} small testID={`player-filter-${j}`} label={`${jerseyLabel(j)} ${pname(setup, filter.team as TeamId, j, true)}`} selected={filter.jersey === j} color={tcol(setup, filter.team as TeamId)} onPress={() => setFilter({ ...filter, jersey: j })} />)}
          </ScrollView>
        ) : null}
        <Segmented value={mode} onChange={setMode} options={[{ value: 'both', label: 'Heatmap + shots' }, { value: 'heat', label: 'Heatmap' }, { value: 'map', label: 'Shot map' }]} />
      </View>

      <View style={{ width: courtW }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
          <T size="xs" muted>{both ? `${tcode(setup, 'A')} attack →` : ''}</T>
          <T size="xs" muted>{both ? `← ${tcode(setup, 'B')} attack` : `${tname(setup, filter.team as TeamId)} attack →`}</T>
        </View>
        {shots.length && !located.length ? (
          <View style={{ marginBottom: space.sm }}>
            <Notice tone="warning" icon="locate-outline" text={`The court is empty because no location was marked for ${shots.length === 1 ? 'this shot' : 'these shots'}.${S.verified ? '' : ' To add one, tap Edit on the entry in the Scorer tab.'}`} />
          </View>
        ) : null}
        <Court width={courtW} view="full" heat={heat} markers={markers} onTap={pickNearest} testID="shot-court" label="Shot map court: tap a marker for details" />
        <T size="xs" muted style={{ marginTop: 4 }}>{COURT_W} m × 20 m · {located.length} of {shots.length} shots have a location. Tap a marker for details.</T>
      </View>

      {sel ? (
        <Card style={{ width: courtW }} testID="shot-detail">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <TeamDot color={tcol(setup, sel.team)} />
            <T weight="700">{describeShot(sel)}</T>
          </View>
          <T muted>{tname(setup, sel.team)} · {jerseyLabel(sel.jersey)} {pname(setup, sel.team, sel.jersey)} · {PSHORT[sel.period]} {fmtMT(sel.mt)}</T>
          {sel.x != null && sel.y != null ? <T size="xs" muted>Position {sel.x.toFixed(1)} m, {sel.y.toFixed(1)} m (towards the goal it attacks)</T> : <T size="xs" muted>No location recorded.</T>}
        </Card>
      ) : null}

      <View style={{ width: courtW, gap: space.sm }}>
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          <Stat label="Shots" value={sum.total} />
          <Stat label="Goals" value={sum.byOutcome.goal} />
          <Stat label="On target" value={sum.onTarget} sub="goals + saved" />
          <Stat label="Accuracy" value={`${Math.round(sum.accuracy * 100)}%`} sub="goals / shots" />
        </View>
        <SectionLabel>Outcomes</SectionLabel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
          {(Object.keys(OUTCOME_LABEL) as ShotOutcome[]).map(o => (
            <View key={o} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <T style={{ color: OUTCOME_COLOR[o] }} weight="800">{GLYPH[o]}</T>
              <T size="sm">{OUTCOME_LABEL[o]} <T weight="700">{sum.byOutcome[o]}</T></T>
            </View>
          ))}
        </View>
        <SectionLabel>How the goals went in</SectionLabel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {goalsByHow.map(h => <Chip key={h.key} small label={`${h.label}: ${h.n}`} selected={false} />)}
        </View>
        {sum.located && sum.total > sum.located ? <Notice tone="info" icon="information-circle-outline" text={`${sum.total - sum.located} shot(s) have no location, so they are in the counts but not on the court.`} /> : null}
      </View>

      <View style={{ width: courtW, gap: 6 }}>
        <SectionLabel>Shot list</SectionLabel>
        {shots.map(s => (
          <Pressable key={s.id} testID={`shot-row-${s.id}`} accessibilityRole="button" onPress={() => setSelected(s.id === selected ? null : s.id)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, borderRadius: radius.md, backgroundColor: c.surface, borderWidth: 1, borderColor: s.id === selected ? c.primary : c.border }}>
            <T size="xs" muted style={{ width: 64 }}>{PSHORT[s.period]} {fmtMT(s.mt)}</T>
            <T style={{ color: OUTCOME_COLOR[s.outcome] }} weight="800">{GLYPH[s.outcome]}</T>
            <TeamDot color={tcol(setup, s.team)} />
            <T size="sm" style={{ flex: 1 }} numberOfLines={1}>{describeShot(s)} · {jerseyLabel(s.jersey)} {pname(setup, s.team, s.jersey, true)}</T>
            {s.x == null ? <T size="xs" muted>no location</T> : null}
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

export default function Shots() {
  return <NeedSetup><ShotsBody /></NeedSetup>;
}
