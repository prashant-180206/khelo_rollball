// "Shot" entry: one sheet for every attempt at goal.
//   1. What happened?   Goal (how it went in) or Not scored (saved / pole / missed + how close)
//   2. Who?             player tiles
//   3. Where?           optional tap on the attacking half of the court
// A scored goal then offers an optional assist.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View, useWindowDimensions, type ScrollView } from 'react-native';
import { GOAL_HOW, MISS_KINDS, NOT_SCORED, type GoalHow, type MatchEvent, type MissKind, type ShotResult, type TeamId } from '../engine';
import type { Pt } from '../court/geometry';
import { jerseyLabel, pname, tcode, tcol, tname } from '../lib/matchHelpers';
import { useMatch } from '../store/match';
import { Court } from './Court';
import { Button, Chip, Notice, SectionLabel, Segmented, Sheet, T } from './kit';
import { OUTCOME_COLOR, onColor, radius, space, useTheme } from './theme';

export interface ShotPreset { team: TeamId; goalHow?: GoalHow }

function PlayerTiles({ team, selected, onPick, exclude, includeBench = true }: { team: TeamId; selected: string | null; onPick: (j: string) => void; exclude?: string | null; includeBench?: boolean }) {
  const c = useTheme();
  const { S, D } = useMatch();
  const tiles = [...D.court[team], ...(includeBench ? D.bench[team].filter(j => !D.ps[team][j]?.off) : [])].filter(j => j !== exclude);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {tiles.map(j => {
        const on = selected === j, onCourt = D.court[team].includes(j), st = D.ps[team][j];
        return (
          <Pressable key={j} testID={`player-${team}-${j}`} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${jerseyLabel(j)} ${pname(S.setup, team, j)}`} onPress={() => onPick(j)}
            style={{ width: 96, minHeight: 64, borderRadius: radius.md, padding: space.sm, backgroundColor: on ? tcol(S.setup, team) : c.surface2, borderWidth: 1, borderColor: on ? tcol(S.setup, team) : c.border, opacity: onCourt ? 1 : 0.7 }}>
            <T kind="cond" weight="800" color={on ? onColor(tcol(S.setup, team)) : c.text} style={{ fontSize: 28, lineHeight: 30 }}>{j}</T>
            <T size="xs" numberOfLines={1} color={on ? onColor(tcol(S.setup, team)) : c.textMuted}>{pname(S.setup, team, j, true)}</T>
            {st && st.sh > 0 ? <T size="xs" color={on ? onColor(tcol(S.setup, team)) : c.textMuted}>{st.g}G · {st.sh} sh</T> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function ShotSheet({ preset, edit, onClose }: { preset: ShotPreset | null; edit?: MatchEvent | null; onClose: () => void }) {
  const { S, dispatch } = useMatch();
  const { width } = useWindowDimensions();
  const [team, setTeam] = useState<TeamId>('A');
  const [goalHow, setGoalHow] = useState<GoalHow | null>(null);
  const [result, setResult] = useState<ShotResult | null>(null);
  const [miss, setMiss] = useState<MissKind | null>(null);
  const [jersey, setJersey] = useState<string | null>(null);
  const [pos, setPos] = useState<Pt | null>(null);
  const [assistFor, setAssistFor] = useState<{ id: string; scorer: string } | null>(null);

  useEffect(() => {
    setAssistFor(null);
    if (edit) {
      setTeam(edit.team as TeamId); setJersey(edit.jersey ?? null);
      setGoalHow(edit.type === 'GOAL' ? (edit.how ?? 'direct') : null);
      setResult(edit.type === 'SHOT' ? (edit.result ?? 'saved') : null);
      setMiss(edit.type === 'SHOT' ? (edit.miss ?? null) : null);
      setPos(edit.x != null && edit.y != null ? { x: edit.x, y: edit.y } : null);
      return;
    }
    if (!preset) return;
    setTeam(preset.team); setGoalHow(preset.goalHow ?? null); setResult(null); setMiss(null); setJersey(null); setPos(null);
  }, [preset, edit]);

  const wide = width >= 900;
  const courtW = wide ? 380 : Math.min(width - space.lg * 4, 520);
  const setup = S.setup;
  const valid = !!jersey && (!!goalHow || (!!result && (result !== 'miss' || !!miss)));

  // In one column the court is below the fold, so shots were saved without a location and never
  // reached the shot map. Bring it into view as soon as the first two steps are done.
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const showCourt = valid && !edit && !wide;
  useEffect(() => { if (showCourt) scroller.current?.scrollToEnd({ animated: true }); }, [showCourt]);

  const summary = useMemo(() => {
    const what = goalHow ? 'Goal · ' + GOAL_HOW.find(h => h.key === goalHow)!.label
      : result === 'miss' ? 'Missed' + (miss ? ' · ' + MISS_KINDS.find(m => m.key === miss)!.label : '')
        : result ? NOT_SCORED.find(n => n.key === result)!.label : 'Choose what happened';
    return `${what}${jersey ? ` · ${jerseyLabel(jersey)} ${pname(setup, team, jersey, true)}` : ''}`;
  }, [goalHow, result, miss, jersey, team, setup]);

  if ((!preset && !edit) || !setup) return null;
  const isEdit = !!edit;
  const lockGoal = isEdit && edit!.type === 'SHOT';   // a shot cannot be turned into a goal by editing
  const lockShot = isEdit && edit!.type === 'GOAL';   // and a goal cannot become a non-goal (use Undo)

  const pickGoal = (h: GoalHow) => { setGoalHow(h); setResult(null); setMiss(null); };
  const pickResult = (r: ShotResult) => { setResult(r); setGoalHow(null); if (r !== 'miss') setMiss(null); };
  const switchTeam = (t: TeamId) => { setTeam(t); setJersey(null); };

  const save = () => {
    if (!valid || !jersey) return;
    const loc = pos ? { x: Math.round(pos.x * 10) / 10, y: Math.round(pos.y * 10) / 10 } : {};
    if (isEdit && edit) {
      // null (not undefined) so that "no location" survives JSON on its way to the server
      const where = pos ? loc : { x: null, y: null };
      dispatch({ type: 'EDIT', target: edit.id, patch: edit.type === 'GOAL' ? { jersey, how: goalHow, ...where } : { jersey, result, miss: result === 'miss' ? miss : null, ...where } });
      useMatch.getState().notify('Entry corrected');
      return onClose();
    }
    if (goalHow) {
      const id = dispatch({ type: 'GOAL', team, jersey, how: goalHow, ...loc });
      // a penalty throw has no assist; the final Grand Goal ends the match
      if (goalHow === 'penalty' || useMatch.getState().S.status === 'final') return onClose();
      setAssistFor({ id, scorer: jersey });
      return;
    }
    dispatch({ type: 'SHOT', team, jersey, result, miss: result === 'miss' ? miss : undefined, ...loc });
    onClose();
  };

  if (assistFor) {
    return (
      <Sheet visible title="Assist (optional)" subtitle={`${tname(setup, team)} · goal by ${jerseyLabel(assistFor.scorer)} ${pname(setup, team, assistFor.scorer, true)}`} onClose={onClose}
        footer={<Button label="No assist" variant="primary" size="lg" block style={{ flex: 1 }} onPress={onClose} testID="no-assist" />}>
        <PlayerTiles team={team} selected={null} exclude={assistFor.scorer} includeBench={false}
          onPick={j => { dispatch({ type: 'EDIT', target: assistFor.id, patch: { assist: j } }); useMatch.getState().notify(`Assist added: ${jerseyLabel(j)} ${pname(setup, team, j, true)}`); onClose(); }} />
      </Sheet>
    );
  }

  const left = (
    <View style={{ flex: 1, minWidth: 280 }}>
      <SectionLabel>1 · What happened?</SectionLabel>
      <T size="xs" weight="700" color={OUTCOME_COLOR.goal} kind="cond" caps style={{ marginBottom: 6, fontSize: 14 }}>Goal · how did it go in?</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {GOAL_HOW.map(h => <Chip key={h.key} testID={`goal-${h.key}`} label={h.label} selected={goalHow === h.key} color={OUTCOME_COLOR.goal} disabled={lockGoal} onPress={() => pickGoal(h.key)} />)}
      </View>
      <T size="xs" weight="700" color={OUTCOME_COLOR.pole} kind="cond" caps style={{ marginTop: space.md, marginBottom: 6, fontSize: 14 }}>Not scored</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {NOT_SCORED.map(n => <Chip key={n.key} testID={`result-${n.key}`} label={n.label} selected={result === n.key} color={OUTCOME_COLOR.pole} disabled={lockShot} onPress={() => pickResult(n.key)} />)}
      </View>
      {result === 'miss' ? (
        <View style={{ marginTop: space.md, gap: 6 }}>
          <T size="xs" weight="700" muted>HOW CLOSE?</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {MISS_KINDS.map(m => <Chip key={m.key} testID={`miss-${m.key}`} label={m.label} selected={miss === m.key} color={OUTCOME_COLOR.close} onPress={() => setMiss(m.key)} />)}
          </View>
        </View>
      ) : null}
      <SectionLabel>2 · Who took it?</SectionLabel>
      <PlayerTiles team={team} selected={jersey} onPick={setJersey} />
    </View>
  );

  const right = (
    <View style={{ alignItems: 'center' }}>
      <View style={{ alignSelf: 'stretch' }}><SectionLabel>3 · Where from? (optional)</SectionLabel></View>
      <T size="xs" muted style={{ marginBottom: 6, alignSelf: 'stretch' }}>{tname(setup, team)} attack the goal on the right. Tap where the shot was taken.</T>
      <Court width={courtW} view="attack" pending={pos} onTap={setPos} testID="location-court" label="Court: tap where the shot was taken" />
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm, alignSelf: 'stretch', alignItems: 'center' }}>
        <T size="xs" muted style={{ flex: 1 }}>{pos ? `Marked at ${pos.x.toFixed(1)} m, ${pos.y.toFixed(1)} m` : 'No location: it will not appear on the shot map.'}</T>
        {pos ? <Button label="Clear" variant="ghost" onPress={() => setPos(null)} /> : null}
      </View>
    </View>
  );

  return (
    <Sheet visible title={isEdit ? 'Correct entry' : 'Shot'} subtitle={summary} onClose={onClose} wide scrollRef={scroller}
      footer={<>
        <Button label="Cancel" size="lg" onPress={onClose} style={{ flex: 1 }} />
        <Button label={isEdit ? 'Save correction' : valid && !pos ? 'Save without location' : goalHow ? 'Save goal' : 'Save shot'} variant={goalHow ? 'success' : 'primary'} size="lg" disabled={!valid} onPress={save} style={{ flex: 2 }} testID="save-shot" />
      </>}>
      {S.verified ? <Notice tone="warning" icon="lock-closed" text="The scoresheet is verified and locked. Unlock it to add shots." /> : null}
      {isEdit ? null : <Segmented value={team} onChange={switchTeam} options={[{ value: 'A', label: tcode(setup, 'A'), color: tcol(setup, 'A') }, { value: 'B', label: tcode(setup, 'B'), color: tcol(setup, 'B') }]} />}
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: space.xl }}>
        {left}
        {right}
      </View>
    </Sheet>
  );
}
