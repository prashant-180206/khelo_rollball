// Page 2: annexure. Player statistics and discipline, shot and goal outcomes
// (the new client feature), and the full event log.
import React from 'react';
import { Text, View } from 'react-native';
import { GOAL_HOW, OUTCOME_LABEL, PSHORT, fmtMT, newStats, type Derived, type MatchState, type ShotOutcome, type TeamId } from '../engine';
import { eventNote, eventTitle } from '../lib/feed';
import { pname, tcode, tname } from '../lib/matchHelpers';
import { family, paper } from '../ui/theme';
import { Cell, Entry, PageFoot, PaperPage, Print } from './shared';

const Head = ({ children, left }: { children: string; left?: boolean }) => <Text style={{ fontFamily: family('body', '600'), fontSize: 9.5, color: paper.ink, textAlign: left ? 'left' : 'center', lineHeight: 11 }}>{children}</Text>;

function H2({ children }: { children: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18, marginBottom: 6 }}>
      <Text style={{ fontFamily: family('cond', '800'), fontSize: 17, letterSpacing: 2, color: paper.red, textTransform: 'uppercase' }}>{children}</Text>
      <View style={{ flex: 1, height: 1, backgroundColor: paper.rule }} />
    </View>
  );
}

function StatsTable({ S, D, t }: { S: MatchState; D: Derived; t: TeamId }) {
  const setup = S.setup!;
  const W = [34, 0, 38, 44, 40, 48, 46, 38, 30, 30, 0];
  const rows = [...setup.teams[t].players.map(p => p.jersey), 'C', 'M'];
  return (
    <View style={{ marginBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <View style={{ width: 10, height: 10, backgroundColor: setup.teams[t].color, borderWidth: 1, borderColor: paper.rule }} />
        <Print weight="700" size={13}>{`Team ${t}: ${tname(setup, t)}`}</Print>
      </View>
      <View style={{ borderWidth: 1, borderColor: paper.rule }}>
        <View style={{ flexDirection: 'row', backgroundColor: paper.shade, borderBottomWidth: 1, borderBottomColor: paper.rule }}>
          {['No.', 'Player', 'Goals', 'Assists', 'Shots', 'On target', 'Pers. fouls', 'Other', 'Y', 'R', 'Status'].map((h, i) => (
            <Cell key={h} head w={W[i] || undefined} flex={W[i] ? undefined : i === 1 ? 2 : 1.2} left={i === 1 || i === 10} last={i === 10}><Head left={i === 1 || i === 10}>{h}</Head></Cell>
          ))}
        </View>
        {rows.map((j, r) => {
          const s = D.ps[t][j] ?? newStats();
          const v = [j, pname(setup, t, j), s.g || '', s.a || '', s.sh || '', s.sot || '', s.pf || '', s.of || '', s.y || '', s.r || '', s.off ? `Sent off: ${s.off}` : ''];
          return (
            <View key={j} style={{ flexDirection: 'row', borderTopWidth: r ? 1 : 0, borderTopColor: paper.hair }}>
              {v.map((x, i) => <Cell key={i} w={W[i] || undefined} flex={W[i] ? undefined : i === 1 ? 2 : 1.2} left={i === 1 || i === 10} last={i === 10}><Entry size={11}>{String(x)}</Entry></Cell>)}
            </View>
          );
        })}
        <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: paper.rule, backgroundColor: paper.shade }}>
          <Cell w={34}><Print size={10.5} weight="700">{''}</Print></Cell>
          <Cell flex={2} left><Print size={11} weight="700">Team total</Print></Cell>
          <Cell w={38}><Entry size={11.5} style={{ fontFamily: family('mono', '600') }}>{String(D.score[t])}</Entry></Cell>
          <Cell w={44}><Entry size={11}>{''}</Entry></Cell>
          <Cell w={40}><Entry size={11.5} style={{ fontFamily: family('mono', '600') }}>{String(D.shots[t].length)}</Entry></Cell>
          <Cell flex={3} left last><Print size={10.5}>{`Team fouls ${D.tf[t]} · Time-outs ${D.tos[t].length}`}</Print></Cell>
        </View>
      </View>
    </View>
  );
}

/** Shot and goal outcome summary: the two client features, on the record. */
function ShotSummary({ S, D }: { S: MatchState; D: Derived }) {
  const setup = S.setup!;
  const outs: ShotOutcome[] = ['goal', 'saved', 'pole', 'close', 'wide'];
  const count = (t: TeamId, o: ShotOutcome) => D.shots[t].filter(x => x.outcome === o).length;
  const how = (t: TeamId, h: string) => D.shots[t].filter(x => x.outcome === 'goal' && (x.how ?? 'direct') === h).length;
  const colW = 54;
  return (
    <View style={{ borderWidth: 1, borderColor: paper.rule }}>
      <View style={{ flexDirection: 'row', backgroundColor: paper.shade, borderBottomWidth: 1, borderBottomColor: paper.rule }}>
        <Cell head flex={1} left><Head left>Team</Head></Cell>
        <Cell head w={colW}><Head>Shots</Head></Cell>
        {outs.map(o => <Cell key={o} head w={colW + 10}><Head>{OUTCOME_LABEL[o]}</Head></Cell>)}
        {GOAL_HOW.map((h, i) => <Cell key={h.key} head w={colW + 14} last={i === GOAL_HOW.length - 1}><Head>{`Goal: ${h.label.replace(' & went in', '')}`}</Head></Cell>)}
      </View>
      {(['A', 'B'] as TeamId[]).map((t, r) => (
        <View key={t} style={{ flexDirection: 'row', borderTopWidth: r ? 1 : 0, borderTopColor: paper.hair }}>
          <Cell flex={1} left><Entry size={11}>{tcode(setup, t)}</Entry></Cell>
          <Cell w={colW}><Entry size={11}>{String(D.shots[t].length)}</Entry></Cell>
          {outs.map(o => <Cell key={o} w={colW + 10}><Entry size={11}>{String(count(t, o))}</Entry></Cell>)}
          {GOAL_HOW.map((h, i) => <Cell key={h.key} w={colW + 14} last={i === GOAL_HOW.length - 1}><Entry size={11}>{String(how(t, h.key))}</Entry></Cell>)}
        </View>
      ))}
    </View>
  );
}

export function Page2({ S, D, code }: { S: MatchState; D: Derived; code: string }) {
  const setup = S.setup!;
  const evs = S.events.filter(e => !e.voided && e.type !== 'SYS');
  const COLS = [30, 44, 56, 46];
  return (
    <PaperPage>
      <Text style={{ fontFamily: family('cond', '800'), fontSize: 22, letterSpacing: 2.5, color: paper.red, textTransform: 'uppercase' }}>Annexure</Text>
      <Print size={11} color={paper.faint} style={{ marginBottom: 2 }}>{`${setup.tournament} · Match ${setup.matchNo} · ${tname(setup, 'A')} v ${tname(setup, 'B')} · Result ${D.score.A}–${D.score.B}`}</Print>
      <View style={{ height: 2, backgroundColor: paper.rule }} />

      <H2>Player statistics and discipline</H2>
      <StatsTable S={S} D={D} t="A" />
      <StatsTable S={S} D={D} t="B" />

      <H2>Shots and goal outcomes</H2>
      <ShotSummary S={S} D={D} />

      <H2>Event log</H2>
      <View style={{ borderWidth: 1, borderColor: paper.rule }}>
        <View style={{ flexDirection: 'row', backgroundColor: paper.shade, borderBottomWidth: 1, borderBottomColor: paper.rule }}>
          <Cell head w={COLS[0]}><Head>#</Head></Cell><Cell head w={COLS[1]}><Head>Period</Head></Cell><Cell head w={COLS[2]}><Head>Time</Head></Cell><Cell head w={COLS[3]}><Head>Team</Head></Cell>
          <Cell head flex={1} left><Head left>Event</Head></Cell><Cell head flex={0.7} left last><Head left>Note</Head></Cell>
        </View>
        {evs.length === 0 ? <View style={{ padding: 10 }}><Print color={paper.faint}>No events recorded.</Print></View> : evs.map((e, i) => {
          const title = eventTitle(setup, e), note = eventNote(D, e);
          return (
          <View key={e.id} style={{ flexDirection: 'row', borderTopWidth: i ? 1 : 0, borderTopColor: paper.hair }}>
            <Cell w={COLS[0]}><Entry size={10.5}>{String(i + 1)}</Entry></Cell>
            <Cell w={COLS[1]}><Entry size={10.5}>{PSHORT[e.period]}</Entry></Cell>
            <Cell w={COLS[2]}><Entry size={10.5}>{fmtMT(e.mt)}</Entry></Cell>
            <Cell w={COLS[3]}><Entry size={10.5}>{e.team ? tcode(setup, e.team) : ''}</Entry></Cell>
            <Cell flex={1} left><Entry size={10.5}>{title}</Entry></Cell>
            <Cell flex={0.7} left last><Entry size={10}>{note && !title.includes(note) ? note : ''}</Entry></Cell>
          </View>
          );
        })}
      </View>

      <PageFoot left={`Referees: ${setup.officials.ref1}, ${setup.officials.ref2} · Scorer: ${setup.officials.scorer} · Timekeeper: ${setup.officials.timekeeper}`} right={`Sheet ID ${code} · Page 2 of 2`} />
    </PaperPage>
  );
}
