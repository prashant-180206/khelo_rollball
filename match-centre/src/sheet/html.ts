// The scoresheet as a self-contained HTML document, for PDF export and print.
// Pure string building (no React Native), so it runs on web and native and is
// unit-tested. It mirrors Page1 / Page2: same fields, same columns, same order.
import {
  GOAL_HOW, OUTCOME_LABEL, PSHORT, SIGN_ROLES, fmtMT, newStats,
  type Derived, type MatchState, type PeriodKey, type ShotOutcome, type SignatureInk, type TeamId,
} from '../engine';
import { eventNote, eventTitle } from '../lib/feed';
import { fmtDate, pname, tcode, tname } from '../lib/matchHelpers';

const PAGE_PX = 794; // A4 at 96 dpi; the layout is drawn at this width and scaled to the target page

export const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string));

const sum = (D: Derived, t: TeamId, keys: PeriodKey[]) => keys.reduce((n, k) => n + (D.per[t][k] || 0), 0);

function signerName(S: MatchState, key: string): string {
  if (key === 'remarks') return S.sign.remarks?.name ?? '';
  const s = S.setup!, o = s.officials;
  const cap = (t: TeamId) => s.teams[t].players.find(p => p.captain)?.name ?? '';
  return ({ capA: cap('A'), capB: cap('B'), table1: o.scorer, table2: o.timekeeper, ref1: o.ref1, ref2: o.ref2, line1: o.line1, line2: o.line2, comm: o.commissioner } as Record<string, string>)[key] ?? '';
}

function ink(sig: SignatureInk | undefined, w = 96, h = 34): string {
  if (!sig) return '';
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${sig.w} ${sig.h}" preserveAspectRatio="xMidYMid meet"><path d="${esc(sig.d)}" fill="none" stroke="#17171A" stroke-width="${Math.max(2.2, sig.h / 50)}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
const sigLine = (S: MatchState, role: string, label = '') =>
  `<div class="sig">${label ? `<span class="p">${esc(label)}</span>` : ''}<span class="ink">${ink(S.sign[role]?.sig)}</span><span class="e s">${esc(signerName(S, role))}</span></div>`;
const ln = (label: string, value: unknown, style = '') => `<div class="ln" style="${style}"><span class="p">${esc(label)}</span><span class="v e">${esc(value)}</span></div>`;
const box = (v: unknown) => `<span class="bx e">${esc(v)}</span>`;

const CSS = `
*{box-sizing:border-box}
@page{size:A4;margin:0}
@page annex{size:A4;margin:12mm 0}
.annex{page:annex}
html,body{margin:0;padding:0;background:#fff}
body{font-family:"Barlow","Helvetica Neue",Arial,sans-serif;color:#1c1c1a;font-size:12.5px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.e{font-family:"IBM Plex Mono","Courier New",monospace;font-weight:500}
.p{font-weight:500}
.page{width:${PAGE_PX}px;min-height:1100px;padding:22px 34px 14px;position:relative;page-break-after:always;break-after:page;display:flex;flex-direction:column}
.page.annex{min-height:1010px} /* its 12mm page margins leave less room than page 1 */
.page:last-child{page-break-after:auto;break-after:auto}
h1{margin:0;text-align:center;color:#b3261e;font-family:"Barlow Condensed","Arial Narrow",Arial,sans-serif;font-weight:800;font-size:30px;letter-spacing:3px;text-transform:uppercase}
.rule{border-top:3px solid #2a2a27;border-bottom:1px solid #2a2a27;height:6px;margin:3px 0 8px}
.row{display:flex;align-items:flex-end;gap:8px}
.ln{display:flex;align-items:flex-end;flex:1;min-width:0}
.ln .v{flex:1;border-bottom:1px solid #2a2a27;min-height:20px;margin-left:5px;padding:0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stack{display:flex;flex-direction:column;gap:5px}
.stamp{position:absolute;right:34px;top:20px;border:2px solid var(--c);color:var(--c);padding:3px 10px;text-align:center;transform:rotate(-5deg);font-family:"Barlow Condensed","Arial Narrow",Arial,sans-serif;font-weight:800;font-size:20px;letter-spacing:3px}
.stamp small{display:block;font-family:"Courier New",monospace;font-size:9px;letter-spacing:0;font-weight:500}
table{border-collapse:collapse;width:100%}
table.g{border:1px solid #2a2a27;margin-top:6px}
table.g th{background:#efece1;border:1px solid #2a2a27;font-size:9.5px;font-weight:600;line-height:11px;padding:2px 3px}
table.g td{border:1px solid #b9b5a6;height:18px;padding:0 3px;text-align:center;font-size:11.5px;line-height:15px}
table.g td.l{text-align:left}
table.g td.n{background:#efece1;color:#7c7869;font-size:10px;font-family:Arial,sans-serif}
table.g th.red{color:#b3261e}
.card{display:inline-block;width:8px;height:12px;vertical-align:middle;margin-right:4px}
.to{display:flex;gap:6px}
.to span{display:flex;border:1px solid #2a2a27;height:22px;font-size:10px}
.to b{width:16px;text-align:center;line-height:20px;border-right:1px solid #2a2a27;font-weight:500;font-size:10.5px}
.to i{width:48px;text-align:center;line-height:20px;font-style:normal}
.bx{display:inline-block;width:44px;border-bottom:1px solid #2a2a27;text-align:center;margin-left:4px;min-height:20px;line-height:20px}
.scores{display:flex;justify-content:space-between;margin-top:7px}
.scores div{white-space:nowrap}
.sig{display:flex;align-items:flex-end;border-bottom:1px solid #2a2a27;min-height:34px;padding-bottom:2px;gap:6px;flex:1}
.sig .ink{display:inline-block;width:96px;height:30px}
.sig .s{font-size:11px;margin-bottom:2px}
.sig .p{margin-bottom:3px}
.cols{display:flex;gap:16px;margin-top:6px}
.cols>div{flex:1}
.cols b{font-size:11.5px}
.gg{display:flex;border:1px solid #2a2a27;height:24px;width:300px;line-height:22px}
.gg span{padding:0 6px}
.gg .x{width:28px;text-align:center;border-right:1px solid #2a2a27;padding:0;font-weight:600;font-size:14px}
.gg .t{width:82px;border-right:1px solid #2a2a27}
.foot{margin-top:auto;padding-top:8px}
.foot div{border-top:2px solid #2a2a27;margin-bottom:4px}
.foot p{display:flex;justify-content:space-between;margin:0;font-size:9.5px;color:#7c7869}
h2{display:flex;align-items:center;gap:10px;margin:18px 0 6px;color:#b3261e;font-family:"Barlow Condensed","Arial Narrow",Arial,sans-serif;font-weight:800;font-size:17px;letter-spacing:2px;text-transform:uppercase}
h2:after{content:"";flex:1;border-top:1px solid #2a2a27}
.sw{display:inline-block;width:10px;height:10px;border:1px solid #2a2a27;margin-right:8px}
table.s2 th{font-size:9.5px}
table.s2 tr{break-inside:avoid;page-break-inside:avoid}
table.s2 thead{display:table-header-group}
tr.tot td{background:#efece1;font-weight:600}
`;

function teamTable(S: MatchState, D: Derived, t: TeamId): string {
  const team = S.setup!.teams[t];
  const goals = D.goals[t], fr = D.frows[t], tos = D.tos[t];
  const rows = Array.from({ length: 14 }, (_, i) => {
    const p = i < 12 ? team.players[i] : null;
    const label = i < 12 ? String(i + 1) : i === 12 ? 'C' : 'M';
    const name = i < 12 ? (p ? p.name + (p.captain ? ' (C)' : '') + (p.gk ? ' (GK)' : '') : '') : i === 12 ? team.coach : team.manager;
    const f = fr[i];
    let cells = '';
    for (let b = 0; b < 3; b++) {
      const n = i + 1 + 14 * b, g = goals[n - 1];
      cells += `<td class="n">${n}</td><td class="e">${g ? esc(g.jersey) + (g.how === 'penalty' || g.kind === 'penalty' ? 'p' : '') : ''}</td><td class="e">${g ? fmtMT(g.mt) : ''}</td>`;
    }
    const card = f && f.card ? `<span class="card" style="background:${f.card === 'Y' ? '#c9970b' : '#b3261e'}"></span><span class="e">${esc(f.card)}</span>` : '';
    return `<tr><td>${label}</td><td class="l e">${esc(name)}</td><td class="e">${i < 12 && p ? esc(p.jersey) : ''}</td>${cells}<td class="n">${i + 1}</td><td class="e">${f ? esc(f.e.jersey ?? '') : ''}</td><td>${card}</td></tr>`;
  }).join('');
  const toBoxes = [0, 1, 2, 3].map(k => `<span><b>${k + 1}</b><i class="e">${tos[k] ? `${PSHORT[tos[k].period]} ${fmtMT(tos[k].mt)}` : ''}</i></span>`).join('');
  const widths = '<col style="width:30px"><col><col style="width:46px">' + '<col style="width:28px"><col style="width:32px"><col style="width:46px">'.repeat(3) + '<col style="width:28px"><col style="width:32px"><col style="width:42px">';
  return `<div style="margin-top:9px">
    <div class="row" style="gap:12px;margin-bottom:3px">${ln(`Team, ${t} :-`, team.name)}<span class="p">Time Out :-</span><div class="to">${toBoxes}</div></div>
    <table class="g"><colgroup>${widths}</colgroup>
      <tr><th>Sr. No</th><th>Players Name</th><th>Jersey no</th>${'<th>G. No</th><th>P. No</th><th>Time</th>'.repeat(3)}<th class="red">F. No</th><th>P. No</th><th>Card Y/R</th></tr>
      ${rows}</table></div>`;
}

function page1(S: MatchState, D: Derived, code: string): string {
  const s = S.setup!;
  const et = (['ET1', 'ET2', 'GG'] as PeriodKey[]).some(k => S.bases[k] != null || S.period === k || D.per.A[k] || D.per.B[k]);
  const won = S.status === 'final' ? (D.winner === 'draw' ? 'Match drawn' : D.winner ? tname(s, D.winner) : '') : '';
  const v = S.verified;
  const pair = (label: string, a: unknown, b: unknown) => `<div><b class="p" style="text-transform:uppercase;letter-spacing:.8px">${label}</b> <span class="p">Team A</span>${box(a)}<span class="p">, Team B</span>${box(b)}</div>`;
  const gg = D.gg ? `${tcode(s, D.gg.team)} #${D.gg.e.jersey} · ${fmtMT(D.gg.e.mt)}` : '';
  return `<section class="page">
    <div class="stamp" style="--c:${v ? '#2e7041' : '#9a6a12'}">${v ? 'VERIFIED' : 'DRAFT'}${v ? `<small>${esc(code)}</small>` : ''}</div>
    <h1>Roll Ball — Score Sheet</h1><div class="rule"></div>
    <div class="stack">
      <div class="row">${ln('Name OF the Championship :', `${s.tournament}${s.ageGroup ? ', ' + s.ageGroup : ''}`)}<span class="p">(<b>${esc(s.category)}</b>)</span></div>
      ${ln('Venue :-', `${s.venue}${s.court ? ', Court ' + s.court : ''}`)}
      <div class="row">${ln('Date:', fmtDate(s.date), 'flex:none;width:150px')}${ln('Time:-', s.time, 'flex:none;width:92px')}${ln('Match no :-', `${s.matchNo}${s.stage ? ' · ' + s.stage : ''}`, 'flex:none;width:200px')}${ln('Toss Won By:-', `${tname(s, s.toss.team)} (${s.toss.choice})`)}</div>
    </div>
    ${teamTable(S, D, 'A')}${teamTable(S, D, 'B')}
    <div class="scores">${pair('Half time score :-', sum(D, 'A', ['H1']), sum(D, 'B', ['H1']))}${pair('Full time score :-', sum(D, 'A', ['H1', 'H2']), sum(D, 'B', ['H1', 'H2']))}</div>
    <div class="scores">${pair('Extra time :- (H.T)', et ? sum(D, 'A', ['H1', 'H2', 'ET1']) : '', et ? sum(D, 'B', ['H1', 'H2', 'ET1']) : '')}${pair('(F.T)', et ? sum(D, 'A', ['H1', 'H2', 'ET1', 'ET2']) : '', et ? sum(D, 'B', ['H1', 'H2', 'ET1', 'ET2']) : '')}</div>
    <div class="row" style="margin-top:10px;gap:14px"><b class="p" style="text-transform:uppercase;letter-spacing:.8px;margin-bottom:6px">Captain signatures :-</b>${sigLine(S, 'capA', 'Team A')}${sigLine(S, 'capB', 'Team B')}</div>
    <div class="cols">${([['TABLE OFFICIALS (Name &amp; Sign)', 'table1', 'table2'], ['REFEREE (Name &amp; Sign)', 'ref1', 'ref2'], ['Line Referee (Name &amp; Sign)', 'line1', 'line2']] as const).map(([t, a, b]) => `<div><b>${t}</b>${sigLine(S, a, '1)')}${sigLine(S, b, '2)')}</div>`).join('')}</div>
    <div class="row" style="margin-top:8px;gap:16px">${ln('MATCH WON BY :', won)}<div class="gg"><span class="x e">${D.gg ? 'X' : ''}</span><span class="t">Grand Goal</span><span class="e" style="font-size:11px">${esc(gg)}</span></div></div>
    <div class="row" style="margin-top:6px"><span class="p">Remarks / Protest :-</span><span class="e" style="flex:1;border-bottom:1px solid #2a2a27;min-height:20px;margin-left:5px;padding:0 4px;font-size:10.5px;overflow-wrap:anywhere">${esc(S.remarks)}</span></div>
    <div class="row" style="margin-top:4px;gap:16px">${sigLine(S, 'remarks', 'Remarks signed :-')}${sigLine(S, 'comm', 'Match Commissioner :-')}</div>
    <div class="foot"><div></div><p><span>Digitally generated scoresheet · ${v ? 'Verified ' + esc(new Date(v.ts).toLocaleString('en-GB')) : 'Draft, not verified'}</span><span>Sheet ID ${esc(code)} · Page 1</span></p></div>
  </section>`;
}

function statsTable(S: MatchState, D: Derived, t: TeamId): string {
  const s = S.setup!;
  const rows = [...s.teams[t].players.map(p => p.jersey), 'C', 'M'].map(j => {
    const st = D.ps[t][j] ?? newStats();
    const v = [j, pname(s, t, j), st.g || '', st.a || '', st.sh || '', st.sot || '', st.pf || '', st.of || '', st.y || '', st.r || '', st.off ? `Sent off: ${st.off}` : ''];
    return `<tr>${v.map((x, i) => `<td class="e${i === 1 || i === 10 ? ' l' : ''}">${esc(x)}</td>`).join('')}</tr>`;
  }).join('');
  return `<p style="margin:10px 0 4px"><span class="sw" style="background:${esc(s.teams[t].color)}"></span><b>Team ${t}: ${esc(tname(s, t))}</b></p>
  <table class="g s2"><thead><tr>${['No.', 'Player', 'Goals', 'Assists', 'Shots', 'On target', 'Pers. fouls', 'Other', 'Y', 'R', 'Status'].map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows}
  <tr class="tot"><td></td><td class="l">Team total</td><td class="e">${D.score[t]}</td><td></td><td class="e">${D.shots[t].length}</td><td colspan="6" class="l">Team fouls ${D.tf[t]} · Time-outs ${D.tos[t].length}</td></tr></tbody></table>`;
}

function page2(S: MatchState, D: Derived, code: string): string {
  const s = S.setup!;
  const outs: ShotOutcome[] = ['goal', 'saved', 'pole', 'close', 'wide'];
  const cnt = (t: TeamId, o: ShotOutcome) => D.shots[t].filter(x => x.outcome === o).length;
  const how = (t: TeamId, h: string) => D.shots[t].filter(x => x.outcome === 'goal' && (x.how ?? 'direct') === h).length;
  const shotRows = (['A', 'B'] as TeamId[]).map(t => `<tr><td class="l e">${esc(tcode(s, t))}</td><td class="e">${D.shots[t].length}</td>${outs.map(o => `<td class="e">${cnt(t, o)}</td>`).join('')}${GOAL_HOW.map(h => `<td class="e">${how(t, h.key)}</td>`).join('')}</tr>`).join('');
  const evs = S.events.filter(e => !e.voided && e.type !== 'SYS');
  const evRows = evs.length ? evs.map((e, i) => {
    const title = eventTitle(s, e), note = eventNote(D, e);
    return `<tr><td class="e">${i + 1}</td><td class="e">${PSHORT[e.period]}</td><td class="e">${fmtMT(e.mt)}</td><td class="e">${e.team ? esc(tcode(s, e.team)) : ''}</td><td class="l e">${esc(title)}</td><td class="l e">${note && !title.includes(note) ? esc(note) : ''}</td></tr>`;
  }).join('') : '<tr><td colspan="6" class="l">No events recorded.</td></tr>';
  return `<section class="page annex">
    <h1 style="text-align:left;font-size:22px;letter-spacing:2.5px">Annexure</h1>
    <div style="font-size:11px;color:#7c7869;margin-bottom:2px">${esc(`${s.tournament} · Match ${s.matchNo} · ${tname(s, 'A')} v ${tname(s, 'B')} · Result ${D.score.A}–${D.score.B}`)}</div>
    <div style="border-top:2px solid #2a2a27"></div>
    <h2>Player statistics and discipline</h2>${statsTable(S, D, 'A')}${statsTable(S, D, 'B')}
    <h2>Shots and goal outcomes</h2>
    <table class="g s2"><thead><tr><th>Team</th><th>Shots</th>${outs.map(o => `<th>${esc(OUTCOME_LABEL[o])}</th>`).join('')}${GOAL_HOW.map(h => `<th>Goal: ${esc(h.label.replace(' & went in', ''))}</th>`).join('')}</tr></thead><tbody>${shotRows}</tbody></table>
    <h2>Event log</h2>
    <table class="g s2"><thead><tr><th>#</th><th>Period</th><th>Time</th><th>Team</th><th>Event</th><th>Note</th></tr></thead><tbody>${evRows}</tbody></table>
    <div class="foot"><div></div><p><span>Referees: ${esc(s.officials.ref1)}, ${esc(s.officials.ref2)} · Scorer: ${esc(s.officials.scorer)} · Timekeeper: ${esc(s.officials.timekeeper)}</span><span>Sheet ID ${esc(code)} · Annexure</span></p></div>
  </section>`;
}

/** Who still needs to sign: used to warn before exporting an unsigned sheet. */
export const unsignedRoles = (S: MatchState) => SIGN_ROLES.filter(([k]) => signerName(S, k) && !S.sign[k]).map(([, label]) => label);

/** File name without extension, e.g. RollBall_Match14_TN_vs_DEL. */
export function sheetFileName(S: MatchState): string {
  const s = S.setup!;
  return `RollBall_Match${String(s.matchNo).replace(/\W/g, '')}_${tcode(s, 'A')}_vs_${tcode(s, 'B')}`.replace(/[^\w-]/g, '_');
}

/**
 * Full HTML document. `pageWidth` is the target page width in CSS px: 794 for A4 on
 * web print, 595 for native (A4 at 72 ppi); the 794 px layout is zoomed to fit.
 */
export function sheetHtml(S: MatchState, D: Derived, code: string, pageWidth = PAGE_PX): string {
  const zoom = pageWidth / PAGE_PX;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(sheetFileName(S))}</title>
<style>${CSS}${zoom !== 1 ? `body{zoom:${zoom}}` : ''}</style></head><body>${page1(S, D, code)}${page2(S, D, code)}</body></html>`;
}
