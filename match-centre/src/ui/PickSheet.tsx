// Player picker for fouls, cards, substitutions and suspensions (ported from
// the prototype's pickers). Goals and shots use ShotSheet instead.
import React, { useEffect, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import type { TeamId } from '../engine';
import { jerseyLabel, pname, tcode, tcol, tname } from '../lib/matchHelpers';
import { useMatch } from '../store/match';
import { Button, Notice, SectionLabel, Segmented, Sheet, T } from './kit';
import { radius, space, useTheme } from './theme';

export type PickPurpose = 'foul' | 'card' | 'sub' | 'susp';
export interface PickRequest { purpose: PickPurpose; team: TeamId; color?: 'Y' | 'R' }

const TITLES: Record<PickPurpose, string> = { foul: 'Foul: which player?', card: 'Card: which player?', sub: 'Substitution', susp: 'Suspension: which player?' };

export function PickSheet({ req, onClose }: { req: PickRequest | null; onClose: () => void }) {
  const c = useTheme();
  const { S, D, dispatch } = useMatch();
  const [team, setTeam] = useState<TeamId>('A');
  const [foulKind, setFoulKind] = useState<'personal' | 'technical' | 'bench'>('personal');
  const [color, setColor] = useState<'Y' | 'R'>('Y');
  const [teamFoul, setTeamFoul] = useState(true);
  const [subOut, setSubOut] = useState<string | null>(null);

  useEffect(() => {
    if (!req) return;
    setTeam(req.team); setColor(req.color ?? 'Y'); setFoulKind('personal'); setTeamFoul(true); setSubOut(null);
  }, [req]);

  const setup = S.setup;
  if (!req || !setup) return null;
  const r = setup.rules;
  const purpose = req.purpose;
  const court = D.court[team];
  const bench = D.bench[team].filter(j => !D.ps[team][j]?.off);
  const officials = purpose === 'foul' || purpose === 'card' ? ['C', 'M'] : [];

  const choose = (j: string) => {
    switch (purpose) {
      case 'foul': dispatch({ type: 'FOUL', team, jersey: j, kind: j === 'C' || j === 'M' ? 'bench' : foulKind }); onClose(); break;
      case 'card': dispatch({ type: 'CARD', team, jersey: j, color, foul: teamFoul }); onClose(); break;
      case 'susp': dispatch({ type: 'SUSPENSION', team, jersey: j, sec: (r.suspMin || 2) * 60 }); onClose(); break;
      case 'sub':
        if (!subOut) setSubOut(j);
        else { dispatch({ type: 'SUB', team, out: subOut, in: j }); onClose(); }
        break;
    }
  };

  const tile = (j: string, label?: string) => {
    const st = D.ps[team][j];
    return (
      <Pressable key={j} testID={`pick-${team}-${j}`} accessibilityRole="button" accessibilityLabel={`${jerseyLabel(j)} ${label ?? pname(setup, team, j)}`} onPress={() => choose(j)}
        style={{ width: 96, minHeight: 64, borderRadius: radius.md, padding: space.sm, backgroundColor: c.surface2, borderWidth: 1, borderColor: c.border }}>
        <T kind="cond" weight="800" style={{ fontSize: 28, lineHeight: 30 }}>{j}</T>
        <T size="xs" muted numberOfLines={1}>{label ?? pname(setup, team, j, true)}</T>
        {st && (st.pf || st.y) ? <T size="xs" color={c.warning}>{st.pf ? `${st.pf}PF ` : ''}{st.y ? `${st.y}Y` : ''}</T> : null}
      </Pressable>
    );
  };

  const subbing = purpose === 'sub';
  const list = subbing && subOut ? bench : court;
  const heading = subbing ? (subOut ? 'Player coming on' : 'Player going off') : 'On court';

  return (
    <Sheet visible title={TITLES[purpose]} subtitle={subbing && subOut ? `Off: ${jerseyLabel(subOut)} ${pname(setup, team, subOut, true)}` : `${tname(setup, team)} · time is taken from the game clock`} onClose={onClose}
      footer={<Button label="Cancel" size="lg" block style={{ flex: 1 }} onPress={onClose} />}>
      {S.verified ? <Notice tone="warning" icon="lock-closed" text="The scoresheet is verified and locked." /> : null}
      {!subbing || !subOut ? (
        <Segmented value={team} onChange={t => { setTeam(t); setSubOut(null); }} options={[{ value: 'A', label: tcode(setup, 'A'), color: tcol(setup, 'A') }, { value: 'B', label: tcode(setup, 'B'), color: tcol(setup, 'B') }]} />
      ) : null}
      {purpose === 'foul' ? (
        <View style={{ marginTop: space.md }}>
          <Segmented value={foulKind} onChange={setFoulKind} options={[{ value: 'personal', label: 'Personal' }, { value: 'technical', label: 'Technical' }, { value: 'bench', label: 'Bench' }]} />
        </View>
      ) : null}
      {purpose === 'card' ? (
        <View style={{ marginTop: space.md, gap: space.md }}>
          <Segmented value={color} onChange={setColor} options={[{ value: 'Y', label: 'Yellow', color: '#C99A12' }, { value: 'R', label: 'Red', color: '#C73E2A' }]} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T>Count as team foul</T>
            <Switch value={teamFoul} onValueChange={setTeamFoul} trackColor={{ true: c.accent, false: c.border }} thumbColor={c.text} />
          </View>
          {color === 'Y' && r.suspMin ? <T size="xs" muted>Starts a {r.suspMin}-minute suspension timer on the Timekeeper.</T> : null}
        </View>
      ) : null}
      {purpose === 'susp' ? <T size="xs" muted style={{ marginTop: space.md }}>{r.suspMin || 2}-minute suspension. The timer runs only while the game clock runs.</T> : null}
      <SectionLabel>{heading}</SectionLabel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {list.map(j => tile(j))}
        {subbing && subOut && list.length === 0 ? <T muted>No eligible substitutes.</T> : null}
      </View>
      {!subbing && bench.length ? (
        <>
          <SectionLabel>Bench</SectionLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{bench.map(j => tile(j))}</View>
        </>
      ) : null}
      {officials.length ? (
        <>
          <SectionLabel>Team officials</SectionLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{officials.map(j => tile(j, j === 'C' ? 'Coach' : 'Manager'))}</View>
        </>
      ) : null}
    </Sheet>
  );
}
