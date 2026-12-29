// Page 1: the association score sheet (rule book p.10), filled in from the match log.
import React from 'react';
import { Text, View } from 'react-native';
import { PSHORT, fmtMT, type Derived, type MatchState, type PeriodKey, type TeamId } from '../engine';
import { fmtDate, tcode, tname } from '../lib/matchHelpers';
import { family, paper } from '../ui/theme';
import { Cell, Entry, Ln, PageFoot, PaperPage, Print, SigLine } from './shared';

const sum = (D: Derived, t: TeamId, keys: PeriodKey[]) => keys.reduce((n, k) => n + (D.per[t][k] || 0), 0);
export const etPlayed = (S: MatchState, D: Derived) => (['ET1', 'ET2', 'GG'] as PeriodKey[]).some(k => S.bases[k] != null || S.period === k || D.per.A[k] || D.per.B[k]);

const COLS = { sr: 30, jersey: 46, g: 28, p: 32, time: 46, f: 28, card: 42 };

function Stamp({ S, code }: { S: MatchState; code: string }) {
  const v = !!S.verified;
  const col = v ? '#2E7041' : '#9A6A12';
  return (
    <View style={{ position: 'absolute', right: 34, top: 22, borderWidth: 2, borderColor: col, paddingHorizontal: 10, paddingVertical: 3, alignItems: 'center', transform: [{ rotate: '-5deg' }], opacity: 0.9 }}>
      <Text style={{ fontFamily: family('cond', '800'), fontSize: 20, letterSpacing: 3, color: col }}>{v ? 'VERIFIED' : 'DRAFT'}</Text>
      {v ? <Text style={{ fontFamily: family('mono', '500'), fontSize: 9, color: col }}>{code}</Text> : null}
    </View>
  );
}

const H = ({ children, red }: { children: string; red?: boolean }) => <Text style={{ fontFamily: family('body', '600'), fontSize: 9.5, color: red ? paper.red : paper.ink, textAlign: 'center', lineHeight: 11 }}>{children}</Text>;

function TeamTable({ S, D, t }: { S: MatchState; D: Derived; t: TeamId }) {
  const setup = S.setup!;
  const team = setup.teams[t];
  const goals = D.goals[t], fr = D.frows[t], tos = D.tos[t];
  return (
    <View style={{ marginTop: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginBottom: 6 }}>
        <Ln label={`Team, ${t} :-`} value={team.name} flex={1} valueSize={13.5} />
        <Print>Time Out :-</Print>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {[0, 1, 2, 3].map(k => (
            <View key={k} style={{ flexDirection: 'row', borderWidth: 1, borderColor: paper.rule, height: 22 }}>
              <View style={{ width: 16, alignItems: 'center', justifyContent: 'center', borderRightWidth: 1, borderRightColor: paper.rule }}><Print size={10.5}>{String(k + 1)}</Print></View>
              <View style={{ width: 48, alignItems: 'center', justifyContent: 'center' }}><Entry size={10}>{tos[k] ? `${PSHORT[tos[k].period]} ${fmtMT(tos[k].mt)}` : ''}</Entry></View>
            </View>
          ))}
        </View>
      </View>
      <View style={{ borderWidth: 1, borderColor: paper.rule }}>
        <View style={{ flexDirection: 'row', backgroundColor: paper.shade, borderBottomWidth: 1, borderBottomColor: paper.rule }}>
          <Cell head w={COLS.sr}><H>Sr. No</H></Cell>
          <Cell head flex={1}><H>Players Name</H></Cell>
          <Cell head w={COLS.jersey}><H>Jersey no</H></Cell>
          {[0, 1, 2].map(b => (
            <React.Fragment key={b}>
              <Cell head w={COLS.g}><H>G. No</H></Cell><Cell head w={COLS.p}><H>P. No</H></Cell><Cell head w={COLS.time}><H>Time</H></Cell>
            </React.Fragment>
          ))}
          <Cell head w={COLS.f}><H red>F. No</H></Cell><Cell head w={COLS.p}><H>P. No</H></Cell><Cell head w={COLS.card} last><H>Card Y/R</H></Cell>
        </View>
        {Array.from({ length: 14 }, (_, i) => {
          const p = i < 12 ? team.players[i] : null;
          const label = i < 12 ? String(i + 1) : i === 12 ? 'C' : 'M';
          const name = i < 12 ? (p ? p.name + (p.captain ? ' (C)' : '') + (p.gk ? ' (GK)' : '') : '') : i === 12 ? team.coach : team.manager;
          const f = fr[i];
          return (
            <View key={i} style={{ flexDirection: 'row', borderTopWidth: i ? 1 : 0, borderTopColor: paper.hair }}>
              <Cell w={COLS.sr}><Print size={11}>{label}</Print></Cell>
              <Cell flex={1} left><Entry size={12}>{name}</Entry></Cell>
              <Cell w={COLS.jersey}><Entry>{i < 12 && p ? p.jersey : ''}</Entry></Cell>
              {[0, 1, 2].map(b => {
                const n = i + 1 + 14 * b, g = goals[n - 1];
                return (
                  <React.Fragment key={b}>
                    <Cell w={COLS.g} bg={paper.shade}><Print size={10} color={paper.faint}>{String(n)}</Print></Cell>
                    <Cell w={COLS.p}><Entry>{g ? `${g.jersey}${g.how === 'penalty' || g.kind === 'penalty' ? 'p' : ''}` : ''}</Entry></Cell>
                    <Cell w={COLS.time}><Entry size={11}>{g ? fmtMT(g.mt) : ''}</Entry></Cell>
                  </React.Fragment>
                );
              })}
              <Cell w={COLS.f} bg={paper.shade}><Print size={10} color={paper.faint}>{String(i + 1)}</Print></Cell>
              <Cell w={COLS.p}><Entry>{f ? f.e.jersey ?? '' : ''}</Entry></Cell>
              <Cell w={COLS.card} last>
                {f && f.card ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <View style={{ width: 8, height: 12, backgroundColor: f.card === 'Y' ? paper.yellow : paper.red }} />
                    <Entry size={11} style={{ fontFamily: family('mono', '600') }}>{f.card}</Entry>
                  </View>
                ) : null}
              </Cell>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function Page1({ S, D, code, onSign, locked }: { S: MatchState; D: Derived; code: string; onSign: (role: string) => void; locked: boolean }) {
  const s = S.setup!;
  const et = etPlayed(S, D);
  const won = S.status === 'final' ? (D.winner === 'draw' ? 'Match drawn' : D.winner ? tname(s, D.winner) : '') : '';
  const box = (v: string | number) => <Ln label="" value={String(v)} width={44} align="center" style={{ marginLeft: 4 }} />;
  const ggTxt = D.gg ? `${tcode(s, D.gg.team)} #${D.gg.e.jersey} · ${fmtMT(D.gg.e.mt)}` : '';
  return (
    <PaperPage>
      <Stamp S={S} code={code} />
      <Text style={{ fontFamily: family('cond', '800'), fontSize: 30, color: paper.red, textAlign: 'center', letterSpacing: 3, textTransform: 'uppercase' }}>Roll Ball — Score Sheet</Text>
      <View style={{ height: 3, backgroundColor: paper.rule, marginTop: 4, marginBottom: 2 }} />
      <View style={{ height: 1, backgroundColor: paper.rule, marginBottom: 14 }} />

      <View style={{ gap: 9 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <Ln label="Name OF the Championship :" value={`${s.tournament}${s.ageGroup ? ', ' + s.ageGroup : ''}`} flex={1} />
          <Print>(<Print weight="700">{s.category}</Print>)</Print>
        </View>
        <Ln label="Venue :-" value={`${s.venue}${s.court ? ', Court ' + s.court : ''}`} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <Ln label="Date:" value={fmtDate(s.date)} width={150} />
          <Ln label="Time:-" value={s.time} width={92} />
          <Ln label="Match no :-" value={`${s.matchNo}${s.stage ? ' · ' + s.stage : ''}`} width={200} />
          <Ln label="Toss Won By:-" value={`${tname(s, s.toss.team)} (${s.toss.choice})`} flex={1} />
        </View>
      </View>

      <TeamTable S={S} D={D} t="A" />
      <TeamTable S={S} D={D} t="B" />

      <View style={{ marginTop: 18, gap: 11 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
            <Print weight="700" caps>Half time score :-</Print><Print>Team A</Print>{box(sum(D, 'A', ['H1']))}<Print>, Team B</Print>{box(sum(D, 'B', ['H1']))}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
            <Print weight="700" caps>Full time score :-</Print><Print>Team A</Print>{box(sum(D, 'A', ['H1', 'H2']))}<Print>, Team B</Print>{box(sum(D, 'B', ['H1', 'H2']))}
          </View>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
            <Print weight="700" caps>Extra time :-</Print><Print>(H.T) Team A</Print>{box(et ? sum(D, 'A', ['H1', 'H2', 'ET1']) : '')}<Print>, Team B</Print>{box(et ? sum(D, 'B', ['H1', 'H2', 'ET1']) : '')}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
            <Print>(F.T) Team A</Print>{box(et ? sum(D, 'A', ['H1', 'H2', 'ET1', 'ET2']) : '')}<Print>, Team B</Print>{box(et ? sum(D, 'B', ['H1', 'H2', 'ET1', 'ET2']) : '')}
          </View>
        </View>
      </View>

      <View style={{ marginTop: 16, gap: 4 }}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-end' }}>
          <Print weight="700" caps style={{ marginBottom: 6 }}>Captain signatures :-</Print>
          <SigLine S={S} role="capA" onSign={onSign} locked={locked} label="Team A" />
          <SigLine S={S} role="capB" onSign={onSign} locked={locked} label="Team B" />
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 16, marginTop: 10 }}>
        {([['TABLE OFFICIALS (Name & Sign)', 'table1', 'table2'], ['REFEREE (Name & Sign)', 'ref1', 'ref2'], ['Line Referee (Name & Sign)', 'line1', 'line2']] as const).map(([title, a, b]) => (
          <View key={title} style={{ flex: 1 }}>
            <Print weight="700" size={11.5}>{title}</Print>
            <SigLine S={S} role={a} onSign={onSign} locked={locked} label="1)" />
            <SigLine S={S} role={b} onSign={onSign} locked={locked} label="2)" />
          </View>
        ))}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 16, marginTop: 14 }}>
        <Ln label="MATCH WON BY :" value={won} flex={1} valueSize={13.5} />
        <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: paper.rule, height: 24, width: 300 }}>
          <View style={{ width: 28, alignItems: 'center', justifyContent: 'center', borderRightWidth: 1, borderRightColor: paper.rule }}>{D.gg ? <Entry size={14} style={{ fontFamily: family('mono', '600') }}>X</Entry> : null}</View>
          <View style={{ width: 82, justifyContent: 'center', paddingHorizontal: 6, borderRightWidth: 1, borderRightColor: paper.rule }}><Print>Grand Goal</Print></View>
          <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 6 }}><Entry size={11}>{ggTxt}</Entry></View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 8 }}>
        <Print>Remarks / Protest :-</Print>
        <View style={{ flex: 1, minHeight: 20, marginLeft: 5, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: paper.rule }}>
          <Text testID="sheet-remarks" numberOfLines={2} style={{ fontFamily: family('mono', '500'), fontSize: 10.5, color: paper.ink }}>{S.remarks}</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 16, marginTop: 4 }}>
        <SigLine S={S} role="remarks" onSign={onSign} locked={locked} label="Remarks signed :-" />
        <SigLine S={S} role="comm" onSign={onSign} locked={locked} label="Match Commissioner :-" />
      </View>

      <PageFoot left={`Digitally generated scoresheet · ${S.verified ? 'Verified ' + new Date(S.verified.ts).toLocaleString('en-GB') : 'Draft, not verified'}`} right={`Sheet ID ${code} · Page 1 of 2`} />
    </PaperPage>
  );
}
