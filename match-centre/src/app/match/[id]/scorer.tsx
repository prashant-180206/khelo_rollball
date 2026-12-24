// Scorer console. Every attempt at goal goes through the single "Shot" sheet.
import React, { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { newStats, possNow, toInfo, type MatchEvent, type TeamId } from '../../../engine';
import { useNow } from '../../../hooks/useNow';
import { eventNote, eventTime, eventTitle, isShotEvent } from '../../../lib/feed';
import { pname, tcol, tname } from '../../../lib/matchHelpers';
import { useMatch } from '../../../store/match';
import { Badge, Button, Card, Notice, SectionLabel, T, TeamDot } from '../../../ui/kit';
import { NeedSetup } from '../../../ui/NeedSetup';
import { PickSheet, type PickRequest } from '../../../ui/PickSheet';
import { ShotSheet, type ShotPreset } from '../../../ui/ShotSheet';
import { radius, space, useTheme } from '../../../ui/theme';

function Possession() {
  const c = useTheme();
  const { S, dispatch } = useMatch();
  const t = useNow(500, S.status === 'live');
  const p = possNow(S, t), tot = p.A + p.B;
  const pct = (x: number) => (tot ? Math.round((x / tot) * 100) : 50);
  return (
    <Card>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {(['A', 'B'] as TeamId[]).map(id => (
          <Button key={id} testID={`poss-${id}`} label={`${tname(S.setup, id)} ball`} icon="ellipse" variant={S.poss.team === id ? 'primary' : 'secondary'} style={{ flex: 1 }} onPress={() => S.poss.team !== id && dispatch({ type: 'POSSESSION', team: id })} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', height: 8, borderRadius: 1, overflow: 'hidden', marginTop: space.md, backgroundColor: c.surface2 }}>
        <View style={{ flex: pct(p.A) || 0.001, backgroundColor: tcol(S.setup, 'A') }} />
        <View style={{ flex: pct(p.B) || 0.001, backgroundColor: tcol(S.setup, 'B') }} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
        <T size="xs" muted>{pct(p.A)}%</T><T size="xs" muted>Possession</T><T size="xs" muted>{pct(p.B)}%</T>
      </View>
    </Card>
  );
}

function TeamPanel({ team, onShot, onPick }: { team: TeamId; onShot: (p: ShotPreset) => void; onPick: (r: PickRequest) => void }) {
  const c = useTheme();
  const { S, D, dispatch, notify } = useMatch();
  const setup = S.setup!;
  const to = toInfo(S, D, team);
  const locked = !!S.verified || S.status === 'final';
  const goalsLocked = !!S.verified;
  return (
    <Card style={{ flex: 1, minWidth: 300, gap: space.md, borderTopWidth: 5, borderTopColor: tcol(setup, team) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <TeamDot color={tcol(setup, team)} size={12} />
        <T kind="cond" weight="800" caps style={{ flex: 1, fontSize: 26, letterSpacing: 0.8 }}>{tname(setup, team)}</T>
        <T kind="cond" weight="800" testID={`score-${team}`} style={{ fontSize: 48, lineHeight: 50 }}>{D.score[team]}</T>
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
        <Badge label={`Fouls ${D.tf[team]}`} tone={D.tf[team] >= setup.rules.teamFoulPenalty ? 'danger' : D.tf[team] === setup.rules.teamFoulPenalty - 1 ? 'warning' : 'neutral'} />
        <Badge label={`Time-outs ${to.used}/${to.limit}`} />
        <Badge label={`Shots ${D.shots[team].length}`} tone="info" />
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button testID={`shot-${team}`} label="Shot" icon="locate" variant="primary" size="lg" style={{ flex: 1 }} disabled={goalsLocked} onPress={() => onShot({ team })} />
        <Button testID={`goal-${team}`} label="Goal" icon="football" variant="success" size="lg" style={{ flex: 1 }} disabled={goalsLocked} onPress={() => onShot({ team, goalHow: 'direct' })} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        <Button testID={`foul-${team}`} label="Foul" icon="flag" disabled={locked} onPress={() => onPick({ purpose: 'foul', team })} />
        <Button testID={`yellow-${team}`} label="Yellow" icon="square" iconColor="#E7B416" disabled={locked} onPress={() => onPick({ purpose: 'card', team, color: 'Y' })} />
        <Button testID={`red-${team}`} label="Red" icon="square" iconColor="#D8432E" disabled={locked} onPress={() => onPick({ purpose: 'card', team, color: 'R' })} />
        <Button testID={`sub-${team}`} label="Substitution" icon="swap-horizontal" disabled={locked} onPress={() => onPick({ purpose: 'sub', team })} />
        <Button testID={`susp-${team}`} label="Suspension" icon="hourglass" disabled={locked} onPress={() => onPick({ purpose: 'susp', team })} />
        <Button testID={`to-${team}`} label="Time-out" icon="pause-circle" disabled={locked} onPress={() => (to.ok ? dispatch({ type: 'TIMEOUT', team }) : notify(`${tname(setup, team)}: ${to.why.toLowerCase()}.`))} />
      </View>
      <SectionLabel>On court</SectionLabel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {D.court[team].map(j => {
          const s = D.ps[team][j] ?? newStats();
          return (
            <View key={j} style={{ width: 96, borderRadius: radius.md, padding: space.sm, backgroundColor: c.surface2, borderWidth: 1, borderColor: c.border }}>
              <T kind="cond" weight="800" style={{ fontSize: 30, lineHeight: 32 }}>{j}</T>
              <T size="xs" muted numberOfLines={1}>{pname(setup, team, j, true)}</T>
              <T size="xs" muted>{s.g}G · {s.sh} sh · {s.pf}PF{s.y ? ' · Y' : ''}</T>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

function Feed({ onEdit }: { onEdit: (e: MatchEvent) => void }) {
  const c = useTheme();
  const { S, D, dispatch } = useMatch();
  const setup = S.setup!;
  const events = [...S.events].reverse();
  if (!events.length) return <T muted>No entries yet.</T>;
  return (
    <View style={{ gap: 6 }}>
      {events.map(e => {
        const sys = e.type === 'SYS';
        return (
          <View key={e.id} testID={`feed-${e.type}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, borderRadius: radius.md, backgroundColor: sys ? 'transparent' : c.surface, borderWidth: sys ? 0 : 1, borderColor: D.hot[e.id] ? c.danger : c.border, opacity: e.voided ? 0.45 : 1 }}>
            <T size="xs" muted kind="mono" weight="500" style={{ width: 70 }}>{eventTime(e)}</T>
            {e.team ? <TeamDot color={tcol(setup, e.team)} /> : <View style={{ width: 10 }} />}
            <View style={{ flex: 1 }}>
              <T size="sm" weight={sys ? '400' : '600'} muted={sys} style={e.voided ? { textDecorationLine: 'line-through' } : undefined}>{eventTitle(setup, e)}</T>
              {!sys && !e.voided && eventNote(D, e) ? <T size="xs" muted>{eventNote(D, e)}</T> : null}
            </View>
            {!sys && !S.verified ? (
              <View style={{ flexDirection: 'row', gap: 4 }}>
                {isShotEvent(e) && !e.voided ? <Button label="Edit" variant="ghost" onPress={() => onEdit(e)} testID={`edit-${e.id}`} /> : null}
                {e.voided ? <Button label="Restore" variant="ghost" onPress={() => dispatch({ type: 'RESTORE', target: e.id })} /> : <Button label="Undo" variant="ghost" onPress={() => dispatch({ type: 'UNDO', target: e.id })} testID={`undo-${e.id}`} />}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function ScorerBody() {
  const { width } = useWindowDimensions();
  const S = useMatch(s => s.S);
  const [shot, setShot] = useState<ShotPreset | null>(null);
  const [edit, setEdit] = useState<MatchEvent | null>(null);
  const [pick, setPick] = useState<PickRequest | null>(null);
  const wide = width >= 900;
  return (
    <>
      <ScrollView contentContainerStyle={{ padding: space.md, gap: space.md, paddingBottom: 120 }} testID="scorer-screen">
        {S.verified ? <Notice tone="warning" icon="lock-closed" text="Scoresheet verified and locked. Unlock it on the Scoresheet tab to make corrections." /> : null}
        {S.status === 'ready' ? <Notice tone="info" icon="stopwatch-outline" text="The clock has not started. Entries are timed from the Timekeeper's game clock." /> : null}
        <Possession />
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: space.md }}>
          <TeamPanel team="A" onShot={setShot} onPick={setPick} />
          <TeamPanel team="B" onShot={setShot} onPick={setPick} />
        </View>
        <SectionLabel>Match feed</SectionLabel>
        <Feed onEdit={setEdit} />
      </ScrollView>
      <ShotSheet preset={shot} edit={edit} onClose={() => { setShot(null); setEdit(null); }} />
      <PickSheet req={pick} onClose={() => setPick(null)} />
    </>
  );
}

export default function Scorer() {
  return <NeedSetup><ScorerBody /></NeedSetup>;
}
