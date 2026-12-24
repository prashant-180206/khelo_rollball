// Setup wizard (4 steps): match details, rules, teams and line-ups, officials and review.
// Prefilled from the fixture and the team register; the draft is saved on the
// device so a half-finished setup survives a restart or a dropped connection.
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, Switch, View } from 'react-native';
import { PRESETS, STAGES, validateSetup, type Setup, type TeamId } from '../../../engine';
import { defaultSetup, teamFromRegister } from '../../../engine/setup';
import { storage } from '../../../lib/storage';
import { matchService } from '../../../services/matchService';
import { teamService } from '../../../services/teamService';
import { useMatch } from '../../../store/match';
import type { TeamWithRoster } from '../../../types/api';
import { KIT_COLOURS } from '../../../data/teams';
import { Button, Card, Chip, Field, Notice, SectionLabel, Segmented, T, TeamDot } from '../../../ui/kit';
import { radius, space, useTheme } from '../../../ui/theme';

const STEPS = ['Match details', 'Rules & timing', 'Teams & line-ups', 'Officials & review'];
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
function setIn<T extends object>(obj: T, path: string, value: unknown): T {
  const next = clone(obj) as Record<string, unknown>;
  const keys = path.split('.');
  let cur = next;
  for (const k of keys.slice(0, -1)) cur = cur[k] as Record<string, unknown>;
  cur[keys[keys.length - 1]] = value;
  return next as T;
}

function NumField({ label, value, onChange, error }: { label: string; value: number; onChange: (n: number) => void; error?: string | null }) {
  return <Field label={label} value={String(value)} keyboardType="number-pad" onChangeText={t => onChange(Number(t.replace(/\D/g, '')) || 0)} error={error} />;
}
function Toggle({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 }}>
      <View style={{ flex: 1 }}><T>{label}</T>{hint ? <T size="xs" muted>{hint}</T> : null}</View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: c.accent, false: c.border }} thumbColor={c.text} />
    </View>
  );
}

export default function SetupScreen() {
  const c = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { S, dispatch, loaded } = useMatch();
  const [draft, setDraft] = useState<Setup | null>(null);
  const [register, setRegister] = useState<TeamWithRoster[]>([]);
  const [step, setStep] = useState(1);
  const [showErr, setShowErr] = useState<Record<number, boolean>>({});
  const editing = !!S.setup;

  // load: saved draft > existing setup > fixture + register
  useEffect(() => {
    if (!loaded) return;
    let live = true;
    (async () => {
      const teams = await teamService.list();
      if (!live) return;
      setRegister(teams);
      const saved = await storage.get<Setup>(`draft:${id}`);
      if (saved) return setDraft(saved);
      if (useMatch.getState().S.setup) return setDraft(clone(useMatch.getState().S.setup!));
      const s = defaultSetup();
      try {
        const m = (await matchService.get(id)).data;
        const f = m.fixture;
        Object.assign(s, { tournament: m.tournament, category: m.category as Setup['category'], ageGroup: m.ageGroup, stage: f.stage, matchNo: f.matchNo, venue: f.venue, court: f.court, date: f.date, time: f.time });
        const preset = PRESETS[m.ageGroup];
        if (preset) Object.assign(s.rules, { preset: m.ageGroup, halfMin: preset.halfMin, breakMin: preset.breakMin, toPerHalf: preset.toPerHalf });
        s.rules.extraTime = f.stage !== 'League / Pool';
        const a = teams.find(t => t.id === f.teamAId), b = teams.find(t => t.id === f.teamBId);
        if (a) s.teams.A = teamFromRegister(a);
        if (b) s.teams.B = teamFromRegister(b);
      } catch { /* offline and never opened: start from a blank form */ }
      if (live) setDraft(s);
    })();
    return () => { live = false; };
  }, [id, loaded]);

  const errors = useMemo(() => (draft ? validateSetup(draft) : []), [draft]);
  if (!draft) return <ActivityIndicator style={{ marginTop: 40 }} color={c.primary} />;

  const update = (path: string, value: unknown) => {
    const next = setIn(draft, path, value);
    setDraft(next);
    void storage.set(`draft:${id}`, next);
  };
  const replace = (next: Setup) => { setDraft(next); void storage.set(`draft:${id}`, next); };
  const err = (field: string) => { const e = errors.find(x => x.field === field); return e && showErr[e.step] ? e.msg : null; };
  const stepErrors = (n: number) => errors.filter(e => e.step === n).length;

  const applyPreset = (k: string) => {
    const p = PRESETS[k];
    replace({ ...draft, ageGroup: k === 'Custom' ? draft.ageGroup : k, rules: { ...draft.rules, preset: k, halfMin: p.halfMin, breakMin: p.breakMin, toPerHalf: p.toPerHalf } });
  };
  const pickTeam = (t: TeamId, r: TeamWithRoster) => replace({ ...draft, teams: { ...draft.teams, [t]: teamFromRegister(r) } });

  const start = async () => {
    if (errors.length) { setShowErr({ 1: true, 2: true, 3: true, 4: true }); setStep(errors[0].step); return; }
    const s = clone(draft);
    for (const t of ['A', 'B'] as TeamId[]) {
      s.teams[t].players = s.teams[t].players.filter(p => String(p.jersey).trim() && p.name.trim()).map(p => ({ ...p, jersey: String(p.jersey).trim(), name: p.name.trim() }));
      s.teams[t].code = (s.teams[t].code || s.teams[t].name.slice(0, 3)).toUpperCase();
    }
    const first = !editing;
    dispatch({ type: 'SETUP', setup: s });
    await storage.remove(`draft:${id}`);
    useMatch.getState().notify(first ? 'Match created and synced to all screens' : 'Setup changes saved');
    router.replace(`/match/${id}/${first ? 'timekeeper' : 'scorer'}`);
  };

  const teamCard = (t: TeamId) => {
    const tm = draft.teams[t];
    return (
      <Card key={t} style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}><TeamDot color={tm.color} size={12} /><T size="md" weight="800">Team {t}{tm.name ? ` · ${tm.name}` : ''}</T></View>
        <T size="xs" muted>Choose a registered team to fill in the roster.</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {register.map(r => <Chip key={r.id} small testID={`team-${t}-${r.id}`} label={r.name} selected={tm.regId === r.id} color={r.color} onPress={() => pickTeam(t, r)} />)}
        </ScrollView>
        {err(`teams.${t}.name`) ? <T size="xs" color={c.danger}>{err(`teams.${t}.name`)}</T> : null}
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
          {KIT_COLOURS.map(k => <Chip key={k} small label={tm.color.toLowerCase() === k.toLowerCase() ? '✓' : ' '} selected={tm.color.toLowerCase() === k.toLowerCase()} color={k} onPress={() => update(`teams.${t}.color`, k)} />)}
        </View>
        {err(`teams.${t === 'A' ? 'B' : 'B'}.color`) && t === 'B' ? <T size="xs" color={c.danger}>{err('teams.B.color')}</T> : null}
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}><Field label="Coach" value={tm.coach} onChangeText={v => update(`teams.${t}.coach`, v)} /></View>
          <View style={{ flex: 1 }}><Field label="Manager" value={tm.manager} onChangeText={v => update(`teams.${t}.manager`, v)} /></View>
        </View>
        <SectionLabel>Roster (S = starts, GK = goalkeeper, C = captain)</SectionLabel>
        {tm.players.map((p, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 64 }}><Field value={p.jersey} onChangeText={v => update(`teams.${t}.players.${i}.jersey`, v.replace(/\D/g, '').slice(0, 3))} placeholder="#" keyboardType="number-pad" /></View>
            <View style={{ flex: 1 }}><Field value={p.name} onChangeText={v => update(`teams.${t}.players.${i}.name`, v)} placeholder="Player name" /></View>
            <Chip small label="S" selected={p.starter} onPress={() => update(`teams.${t}.players.${i}.starter`, !p.starter)} />
            <Chip small label="GK" selected={p.gk} onPress={() => replace({ ...draft, teams: { ...draft.teams, [t]: { ...tm, players: tm.players.map((q, j) => ({ ...q, gk: j === i ? !q.gk : false })) } } })} />
            <Chip small label="C" selected={p.captain} onPress={() => replace({ ...draft, teams: { ...draft.teams, [t]: { ...tm, players: tm.players.map((q, j) => ({ ...q, captain: j === i ? !q.captain : false })) } } })} />
          </View>
        ))}
        {errors.filter(e => e.field === `teams.${t}.players`).map((e, i) => showErr[3] ? <T key={i} size="xs" color={c.danger}>{e.msg}</T> : null)}
      </Card>
    );
  };

  return (
    <View style={{ flex: 1 }} testID="setup-screen">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, minHeight: 52 }} contentContainerStyle={{ paddingHorizontal: space.md, gap: space.sm, paddingBottom: space.sm, alignItems: 'flex-start' }}>
        {STEPS.map((s, i) => <Chip key={s} small testID={`step-${i + 1}`} label={`${i + 1} · ${s}${showErr[i + 1] && stepErrors(i + 1) ? ` (${stepErrors(i + 1)})` : ''}`} selected={step === i + 1} color={showErr[i + 1] && stepErrors(i + 1) ? c.danger : undefined} onPress={() => setStep(i + 1)} />)}
      </ScrollView>
      <ScrollView contentContainerStyle={{ padding: space.md, gap: space.md, paddingBottom: 120, maxWidth: 820, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        {editing ? <Notice tone="info" icon="information-circle-outline" text="A match is in progress. Names, officials and rules apply immediately." /> : null}

        {step === 1 ? (
          <Card style={{ gap: space.md }}>
            <Field label="Championship *" value={draft.tournament} onChangeText={v => update('tournament', v)} error={err('tournament')} testID="f-tournament" />
            <Segmented value={draft.category} onChange={v => update('category', v)} options={[{ value: 'Men', label: 'Men' }, { value: 'Women', label: 'Women' }]} />
            <T size="xs" muted>Age group (applies the rule-book timing preset)</T>
            <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
              {Object.keys(PRESETS).map(k => <Chip key={k} small label={k} selected={draft.ageGroup === k} onPress={() => applyPreset(k)} />)}
            </View>
            <T size="xs" muted>Match stage (knockout stages enable extra time)</T>
            <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
              {STAGES.map(k => <Chip key={k} small label={k} selected={draft.stage === k} onPress={() => replace({ ...draft, stage: k, rules: { ...draft.rules, extraTime: k !== 'League / Pool' } })} />)}
            </View>
            <Field label="Match no. *" value={draft.matchNo} onChangeText={v => update('matchNo', v)} error={err('matchNo')} />
            <Field label="Venue *" value={draft.venue} onChangeText={v => update('venue', v)} error={err('venue')} />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <View style={{ flex: 1 }}><Field label="Court" value={draft.court} onChangeText={v => update('court', v)} /></View>
              <View style={{ flex: 2 }}><Field label="Date (YYYY-MM-DD)" value={draft.date} onChangeText={v => update('date', v)} /></View>
              <View style={{ flex: 1 }}><Field label="Start (HH:MM)" value={draft.time} onChangeText={v => update('time', v)} /></View>
            </View>
            <SectionLabel>Toss (rule 6.2)</SectionLabel>
            <Segmented value={draft.toss.team} onChange={v => update('toss.team', v)} options={[{ value: 'A', label: draft.teams.A.name || 'Team A' }, { value: 'B', label: draft.teams.B.name || 'Team B' }]} />
            <Segmented value={draft.toss.choice} onChange={v => update('toss.choice', v)} options={[{ value: 'Ball possession', label: 'Ball possession' }, { value: 'Side', label: 'Side' }]} />
          </Card>
        ) : null}

        {step === 2 ? (
          <Card style={{ gap: space.md }}>
            <T size="xs" muted>Rule-book preset</T>
            <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
              {Object.entries(PRESETS).map(([k, p]) => <Chip key={k} label={`${k} ${p.halfMin}-${p.breakMin}-${p.halfMin}`} selected={draft.rules.preset === k} onPress={() => applyPreset(k)} />)}
            </View>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <View style={{ flex: 1 }}><NumField label="Half (min)" value={draft.rules.halfMin} onChange={n => update('rules.halfMin', n)} error={err('rules.halfMin')} /></View>
              <View style={{ flex: 1 }}><NumField label="Break (min)" value={draft.rules.breakMin} onChange={n => update('rules.breakMin', n)} /></View>
              <View style={{ flex: 1 }}><NumField label="Time-outs / half" value={draft.rules.toPerHalf} onChange={n => update('rules.toPerHalf', n)} /></View>
              <View style={{ flex: 1 }}><NumField label="Time-out (s)" value={draft.rules.toSec} onChange={n => update('rules.toSec', n)} /></View>
            </View>
            <Toggle label="Extra time if tied" hint="2 × extra time, no break (rule 6.7)" value={draft.rules.extraTime} onChange={v => update('rules.extraTime', v)} />
            {draft.rules.extraTime ? <NumField label="Extra time period (min)" value={draft.rules.etMin} onChange={n => update('rules.etMin', n)} error={err('rules.etMin')} /> : null}
            <Toggle label="Grand Goal if still tied" hint="Next goal wins" value={draft.rules.grandGoal} onChange={v => update('rules.grandGoal', v)} />
            <Toggle label="Time-out allowed in extra time" value={draft.rules.toInET} onChange={v => update('rules.toInET', v)} />
            <SectionLabel>Discipline</SectionLabel>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <View style={{ flex: 1 }}><NumField label="Personal fouls to send off" value={draft.rules.pfLimit} onChange={n => update('rules.pfLimit', n)} /></View>
              <View style={{ flex: 1 }}><NumField label="Team fouls to penalty" value={draft.rules.teamFoulPenalty} onChange={n => update('rules.teamFoulPenalty', n)} /></View>
              <View style={{ flex: 1 }}><NumField label="Yellow suspension (min)" value={draft.rules.suspMin} onChange={n => update('rules.suspMin', n)} /></View>
            </View>
            <Toggle label="Second yellow becomes red" hint="Rule 7.8" value={draft.rules.secondYellowRed} onChange={v => update('rules.secondYellowRed', v)} />
          </Card>
        ) : null}

        {step === 3 ? <>{teamCard('A')}{teamCard('B')}</> : null}

        {step === 4 ? (
          <>
            <Card style={{ gap: space.md }}>
              <SectionLabel>On court</SectionLabel>
              <Field label="Referee 1 *" value={draft.officials.ref1} onChangeText={v => update('officials.ref1', v)} error={err('officials.ref1')} />
              <Field label="Referee 2 *" value={draft.officials.ref2} onChangeText={v => update('officials.ref2', v)} error={err('officials.ref2')} />
              <Field label="Line referee 1" value={draft.officials.line1} onChangeText={v => update('officials.line1', v)} />
              <Field label="Line referee 2" value={draft.officials.line2} onChangeText={v => update('officials.line2', v)} />
              <SectionLabel>Table officials</SectionLabel>
              <Field label="Scorer *" value={draft.officials.scorer} onChangeText={v => update('officials.scorer', v)} error={err('officials.scorer')} />
              <Field label="Timekeeper *" value={draft.officials.timekeeper} onChangeText={v => update('officials.timekeeper', v)} error={err('officials.timekeeper')} />
              <Field label="Match commissioner *" value={draft.officials.commissioner} onChangeText={v => update('officials.commissioner', v)} error={err('officials.commissioner')} />
            </Card>
            <Card style={{ gap: space.sm }}>
              <T weight="800" size="md">Review</T>
              <T>{draft.tournament || '—'} · {draft.stage} · Match {draft.matchNo || '—'}</T>
              <T muted>{draft.teams.A.name || 'Team A'} v {draft.teams.B.name || 'Team B'} · {draft.rules.halfMin}-{draft.rules.breakMin}-{draft.rules.halfMin}{draft.rules.extraTime ? ' + extra time' : ''}</T>
              {errors.length ? (
                <View style={{ gap: 6, marginTop: space.sm }}>
                  <Notice tone="warning" icon="alert-circle" text={`${errors.length} item${errors.length > 1 ? 's' : ''} to fix before the match can start.`} />
                  {errors.map((e, i) => <Button key={i} variant="ghost" label={`${e.msg} (step ${e.step})`} onPress={() => { setShowErr({ 1: true, 2: true, 3: true, 4: true }); setStep(e.step); }} />)}
                </View>
              ) : <Notice tone="success" icon="checkmark-circle" text="Everything checks out." />}
            </Card>
          </>
        ) : null}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: space.md, padding: space.md, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.surface, borderRadius: radius.sm }}>
        <Button label="Back" size="lg" disabled={step === 1} onPress={() => { setShowErr(s => ({ ...s, [step]: true })); setStep(step - 1); }} style={{ flex: 1 }} />
        {step < 4 ? <Button testID="step-next" label="Continue" variant="primary" size="lg" icon="arrow-forward" onPress={() => { setShowErr(s => ({ ...s, [step]: true })); setStep(step + 1); }} style={{ flex: 2 }} />
          : <Button testID="start-match" label={editing ? 'Save changes' : 'Start match'} variant="success" size="lg" icon="checkmark" onPress={start} style={{ flex: 2 }} />}
      </View>
    </View>
  );
}
