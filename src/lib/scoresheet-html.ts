import {
  getHalfGoals,
  getPlayerTotalGoals,
  getTeamTotals,
  homeScoresheetTeam,
  awayScoresheetTeam,
  scoresheetAnnexureSubtitle,
  scoresheetEvents,
  scoresheetFooterTitle,
  scoresheetMeta,
  scoresheetSignOffs,
  type ScoresheetPlayer,
  type ScoresheetTeam,
} from '@/lib/scoresheet-data';

export type ScoresheetPdfOptions = {
  signedIds?: string[];
  locked?: boolean;
};

const escapeHtml = (value: string | number) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function getDefaultSignedIds() {
  return scoresheetSignOffs.filter((item) => item.initiallySigned).map((item) => item.id);
}

function renderTags(player: ScoresheetPlayer) {
  if (player.tags.length === 0) return '';
  return ` <span class="tag">(${escapeHtml(player.tags.join(', '))})</span>`;
}

function renderTeamTable(team: ScoresheetTeam) {
  const totals = getTeamTotals(team);
  const rows = team.players
    .map((player) => {
      const [firstHalf, secondHalf] = getHalfGoals(player);
      const [p1, p2, p3, p4] = player.goalsByPeriod;
      return `
        <tr>
          <td>${escapeHtml(player.no)}</td>
          <td class="left">${escapeHtml(player.name)}${renderTags(player)}</td>
          <td>${p1}</td>
          <td>${p2}</td>
          <td>${p3}</td>
          <td>${p4}</td>
          <td>${firstHalf}</td>
          <td>${secondHalf}</td>
          <td>${player.redCards}</td>
          <td>${player.personalFouls}</td>
          <td>${player.otherFouls}</td>
          <td>${player.yellowCards}</td>
          <td class="strong">${getPlayerTotalGoals(player)}</td>
        </tr>`;
    })
    .join('');

  return `
    <div class="team-block">
      <div class="team-bar">
        <div class="team-name">
          <span class="team-dot" style="background:${escapeHtml(team.color)}"></span>
          ${escapeHtml(team.label)} · ${escapeHtml(team.name)}
        </div>
        <div class="team-note">Time-out ${team.timeoutsUsed}/${team.timeoutsTotal} · Score ${totals.goals}</div>
      </div>
      <table class="team-table">
        <colgroup>
          <col style="width:6mm" />
          <col />
          <col style="width:5.5mm" />
          <col style="width:5.5mm" />
          <col style="width:5.5mm" />
          <col style="width:5.5mm" />
          <col style="width:9mm" />
          <col style="width:9mm" />
          <col style="width:5.5mm" />
          <col style="width:5.5mm" />
          <col style="width:5.5mm" />
          <col style="width:5.5mm" />
          <col style="width:7.5mm" />
        </colgroup>
        <thead>
          <tr>
            <th>No.</th>
            <th class="left">Player Name</th>
            <th>1</th>
            <th>2</th>
            <th>3</th>
            <th>4</th>
            <th>1st Half</th>
            <th>2nd Half</th>
            <th>R1</th>
            <th>P1</th>
            <th>P2</th>
            <th>P3</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
        <tfoot>
          <tr class="total">
            <td colspan="2" class="left">${escapeHtml(team.label)} total</td>
            <td>${totals.periods[0]}</td>
            <td>${totals.periods[1]}</td>
            <td>${totals.periods[2]}</td>
            <td>${totals.periods[3]}</td>
            <td>${totals.firstHalf}</td>
            <td>${totals.secondHalf}</td>
            <td>${totals.redCards}</td>
            <td>${totals.personalFouls}</td>
            <td>${totals.otherFouls}</td>
            <td>${totals.yellowCards}</td>
            <td class="strong">${totals.goals}</td>
          </tr>
        </tfoot>
      </table>
    </div>`;
}

function renderSignatureSlot(label: string, name: string, signed: boolean) {
  return `
    <div class="sig-slot">
      <div class="sig-label">${escapeHtml(label)}</div>
      <div class="sig-line">
        ${signed ? `<span class="sig-script">${escapeHtml(name)}</span>` : ''}
      </div>
      <div class="sig-name">${escapeHtml(name)}</div>
    </div>`;
}

function renderStatsTable(team: ScoresheetTeam) {
  const totals = getTeamTotals(team);
  const rows = team.players
    .map(
      (player) => `
        <tr>
          <td>${escapeHtml(player.no)}</td>
          <td class="left">${escapeHtml(player.name)}${renderTags(player)}</td>
          <td class="strong">${getPlayerTotalGoals(player)}</td>
          <td>${player.assists}</td>
          <td>${player.personalFouls}</td>
          <td>${player.otherFouls}</td>
          <td>${player.yellowCards}</td>
          <td>${player.redCards}</td>
          <td>${escapeHtml(player.status ?? '—')}</td>
        </tr>`,
    )
    .join('');

  return `
    <div class="stat-block">
      <div class="stat-team">
        <span class="team-dot" style="background:${escapeHtml(team.color)}"></span>
        ${escapeHtml(team.label)} · ${escapeHtml(team.name)}
      </div>
      <table class="stats-table">
        <colgroup>
          <col style="width:6mm" />
          <col />
          <col style="width:10mm" />
          <col style="width:10mm" />
          <col style="width:15mm" />
          <col style="width:13mm" />
          <col style="width:10mm" />
          <col style="width:10mm" />
          <col style="width:17mm" />
        </colgroup>
        <thead>
          <tr>
            <th>No.</th>
            <th class="left">Player</th>
            <th>Goals</th>
            <th>Assists</th>
            <th>Personal fouls</th>
            <th>Other fouls</th>
            <th>Yellow</th>
            <th>Red</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
        <tfoot>
          <tr class="total">
            <td colspan="2" class="left">Team total</td>
            <td>${totals.goals}</td>
            <td>${totals.assists}</td>
            <td>${totals.personalFouls}</td>
            <td>${totals.otherFouls}</td>
            <td>${totals.yellowCards}</td>
            <td>${totals.redCards}</td>
            <td>—</td>
          </tr>
        </tfoot>
      </table>
    </div>`;
}

function renderEventLog() {
  const rows = scoresheetEvents
    .map(
      (event, index) => `
        <tr>
          <td>${index + 1}</td>
          <td>${escapeHtml(event.period)}</td>
          <td>${escapeHtml(event.time)}</td>
          <td>${escapeHtml(event.team)}</td>
          <td class="left">${escapeHtml(event.event)}</td>
          <td class="strong">${escapeHtml(event.result)}</td>
        </tr>`,
    )
    .join('');

  return `
    <div class="event-block">
      <div class="event-title">Event log</div>
      <table class="events-table">
        <colgroup>
          <col style="width:6mm" />
          <col style="width:13mm" />
          <col style="width:12mm" />
          <col style="width:11mm" />
          <col />
          <col style="width:24mm" />
        </colgroup>
        <thead>
          <tr>
            <th>#</th>
            <th>Period</th>
            <th>Time</th>
            <th>Team</th>
            <th class="left">Event</th>
            <th>Result</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

export function buildScoresheetHtml(options: ScoresheetPdfOptions = {}): string {
  const signedIds = options.signedIds ?? getDefaultSignedIds();
  const signedSet = new Set(signedIds);
  const locked = Boolean(options.locked);
  const signedCount = scoresheetSignOffs.filter((item) => signedSet.has(item.id)).length;
  const homeTotals = getTeamTotals(homeScoresheetTeam);
  const awayTotals = getTeamTotals(awayScoresheetTeam);
  const signatureSlot = (id: string) => {
    const item = scoresheetSignOffs.find((entry) => entry.id === id);
    return item ? { item, signed: signedSet.has(id) } : null;
  };
  const refereeSlots = ['referee1', 'referee2', 'line1', 'line2']
    .map(signatureSlot)
    .filter((slot): slot is NonNullable<typeof slot> => Boolean(slot));
  const tableSlots = ['table1', 'table2']
    .map(signatureSlot)
    .filter((slot): slot is NonNullable<typeof slot> => Boolean(slot));
  const commissionerSlot = signatureSlot('commissioner');
  const captainASlot = signatureSlot('captainA');
  const captainBSlot = signatureSlot('captainB');
  const statusText = locked
    ? 'Verified & locked'
    : `${signedCount} of ${scoresheetSignOffs.length} signatures · Awaiting sign-off`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(scoresheetMeta.matchCode)} — Roll Ball Score Sheet</title>
<style>
  @page { size: A4 portrait; margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #0f172a;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    font-variant-numeric: tabular-nums;
  }
  .page {
    width: 210mm;
    height: 296.5mm;
    padding: 8mm 9mm 6mm;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    background: #ffffff;
    break-after: page;
    page-break-after: always;
  }
  .page:last-child { break-after: auto; page-break-after: auto; }
  .sheet-header { position: relative; text-align: center; margin-bottom: 2.4mm; }
  .sheet-title { color: #b91c1c; font-size: 16pt; font-weight: 800; letter-spacing: -0.2pt; }
  .organizer {
    position: absolute;
    right: 0;
    top: 0;
    border: 0.6pt solid #fb923c;
    color: #c2410c;
    font-size: 5.2pt;
    font-weight: 700;
    letter-spacing: 0.3pt;
    padding: 1px 4px;
    border-radius: 2px;
    background: #fff7ed;
  }
  .meta-row { display: flex; gap: 4px; font-size: 7.2pt; line-height: 1.4; }
  .meta-row .label { color: #475569; }
  .meta-row .value { color: #0f172a; font-weight: 700; }
  .meta-cols {
    display: flex;
    flex-wrap: wrap;
    gap: 2mm 6mm;
    font-size: 7pt;
    line-height: 1.35;
    margin-top: 1mm;
    padding-bottom: 1.4mm;
    border-bottom: 0.6pt solid #cbd5e1;
  }
  .meta-cols .label { color: #475569; margin-right: 2px; }
  .meta-cols .value { color: #0f172a; font-weight: 700; }
  .team-block { margin-top: 2.2mm; }
  .team-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border: 0.6pt solid #94a3b8;
    border-bottom: none;
    background: #f1f5f9;
    padding: 1mm 1.6mm;
  }
  .team-name { display: flex; align-items: center; gap: 4px; font-size: 8pt; font-weight: 800; color: #0f172a; }
  .team-dot { display: inline-block; width: 2.2mm; height: 2.2mm; border-radius: 50%; flex: none; }
  .team-note { font-size: 6.4pt; color: #475569; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th, td {
    border: 0.5pt solid #94a3b8;
    padding: 0.78mm 0.5mm;
    font-size: 6.8pt;
    line-height: 1.15;
    text-align: center;
    color: #0f172a;
  }
  th { background: #f8fafc; font-weight: 700; font-size: 6pt; color: #334155; padding: 0.85mm 0.4mm; }
  td.left, th.left { text-align: left; padding-left: 1.3mm; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tag { color: #64748b; font-weight: 500; font-size: 5.6pt; }
  .strong { font-weight: 700; }
  tfoot .total td { background: #f1f5f9; font-weight: 700; }
  .score-grid { margin-top: 2.4mm; border-top: 0.6pt solid #cbd5e1; padding-top: 1.2mm; }
  .score-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding: 0.75mm 0;
    font-size: 6.9pt;
    font-weight: 600;
    color: #334155;
  }
  .score-pairs { display: flex; gap: 3.5mm; }
  .score-pair { display: flex; align-items: center; gap: 3px; }
  .score-box {
    min-width: 10mm;
    border: 0.5pt solid #94a3b8;
    border-radius: 1px;
    background: #ffffff;
    padding: 0.6mm 1.6mm;
    text-align: center;
    font-size: 7.4pt;
    font-weight: 800;
    color: #0f172a;
  }
  .sign-block { margin-top: 2.4mm; }
  .captain-row { display: flex; gap: 5mm; border-bottom: 0.5pt solid #cbd5e1; padding-bottom: 1.5mm; }
  .captain-row .sig-slot { flex: 1; }
  .signature-grid { display: flex; gap: 4mm; margin-top: 1.6mm; }
  .signature-grid .sig-slot { flex: 1; }
  .sig-slot { min-width: 0; }
  .sig-label { font-size: 6.1pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.2pt; color: #475569; }
  .sig-line {
    height: 6mm;
    border-bottom: 0.6pt solid #64748b;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding-bottom: 1px;
  }
  .sig-script {
    font-family: "Segoe Script", "Bradley Hand", "Noto Sans", cursive;
    font-style: italic;
    font-size: 9.5pt;
    color: #1e293b;
    transform: rotate(-3deg);
    display: inline-block;
    line-height: 1;
  }
  .sig-name { font-size: 6.2pt; color: #334155; font-weight: 600; margin-top: 0.5mm; }
  .bottom-row { display: flex; gap: 4mm; margin-top: 1.8mm; align-items: stretch; }
  .bottom-row .sig-slot { flex: 1; }
  .winner-box {
    border: 0.6pt solid #cbd5e1;
    border-radius: 1px;
    padding: 0.9mm 1.6mm;
    flex: 1.2;
  }
  .winner-box .label { font-size: 6.2pt; font-weight: 700; color: #475569; text-transform: uppercase; }
  .winner-box .value { font-size: 8pt; font-weight: 800; color: #0f172a; margin-top: 0.6mm; }
  .grand-goal { display: flex; align-items: center; gap: 2mm; flex: 0.8; }
  .grand-goal .label { font-size: 6.2pt; font-weight: 700; color: #475569; text-transform: uppercase; }
  .grand-goal .box { width: 18mm; height: 6mm; border: 0.6pt solid #94a3b8; }
  .sheet-footer {
    margin-top: auto;
    padding-top: 1.8mm;
    border-top: 0.5pt solid #cbd5e1;
    display: flex;
    justify-content: space-between;
    gap: 4mm;
    font-size: 5.9pt;
    color: #64748b;
  }
  .sheet-footer .status { font-weight: 600; color: #475569; }
  .annex-title { color: #b91c1c; font-size: 12.5pt; font-weight: 800; letter-spacing: -0.1pt; }
  .annex-sub { font-size: 7.2pt; color: #475569; margin-top: 1mm; padding-bottom: 1.6mm; border-bottom: 0.6pt solid #cbd5e1; }
  .stat-block { margin-top: 3mm; }
  .stat-team { display: flex; align-items: center; gap: 4px; font-size: 8.2pt; font-weight: 800; color: #0f172a; margin-bottom: 1.1mm; }
  .stats-table th, .stats-table td { padding: 0.9mm 0.5mm; font-size: 6.9pt; }
  .event-block { margin-top: 4mm; }
  .event-title { color: #b91c1c; font-size: 10.5pt; font-weight: 800; margin-bottom: 1.3mm; }
  .events-table th, .events-table td { padding: 0.95mm 0.6mm; font-size: 6.9pt; }
</style>
</head>
<body>
  <section class="page">
    <div class="sheet-header">
      <div class="sheet-title">Roll Ball - Score Sheet</div>
      <div class="organizer">ORGANIZER</div>
    </div>

    <div class="meta-row">
      <span class="label">Name of the Championship:</span>
      <span class="value">${escapeHtml(scoresheetMeta.competitionLabel)}</span>
    </div>
    <div class="meta-row">
      <span class="label">Venue:</span>
      <span class="value">${escapeHtml(scoresheetMeta.venue)}</span>
    </div>
    <div class="meta-cols">
      <div><span class="label">Match No.:</span><span class="value">${escapeHtml(scoresheetMeta.matchCode)}</span></div>
      <div><span class="label">Date:</span><span class="value">${escapeHtml(scoresheetMeta.dateLabel)}</span></div>
      <div><span class="label">Time:</span><span class="value">${escapeHtml(scoresheetMeta.startTime)}</span></div>
      <div><span class="label">Age Group:</span><span class="value">${escapeHtml(scoresheetMeta.ageGroup)}</span></div>
      <div><span class="label">Toss won by:</span><span class="value">${escapeHtml(scoresheetMeta.toss)}</span></div>
    </div>

    ${renderTeamTable(homeScoresheetTeam)}
    ${renderTeamTable(awayScoresheetTeam)}

    <div class="score-grid">
      <div class="score-row">
        <span>HALF TIME SCORE:-</span>
        <div class="score-pairs">
          <div class="score-pair"><span>Team A</span><span class="score-box">${homeTotals.firstHalf}</span></div>
          <div class="score-pair"><span>Team B</span><span class="score-box">${awayTotals.firstHalf}</span></div>
        </div>
      </div>
      <div class="score-row">
        <span>FULL TIME SCORE:-</span>
        <div class="score-pairs">
          <div class="score-pair"><span>Team A</span><span class="score-box">${homeTotals.goals}</span></div>
          <div class="score-pair"><span>Team B</span><span class="score-box">${awayTotals.goals}</span></div>
        </div>
      </div>
      <div class="score-row">
        <span>EXTRA TIME (if tied):-</span>
        <div class="score-pairs">
          <div class="score-pair"><span>Team A</span><span class="score-box">&nbsp;</span></div>
          <div class="score-pair"><span>Team B</span><span class="score-box">&nbsp;</span></div>
        </div>
      </div>
      <div class="score-row">
        <span>2ND EXTRA TIME:-</span>
        <div class="score-pairs">
          <div class="score-pair"><span>Team A</span><span class="score-box">&nbsp;</span></div>
          <div class="score-pair"><span>Team B</span><span class="score-box">&nbsp;</span></div>
        </div>
      </div>
    </div>

    <div class="sign-block">
      <div class="captain-row">
        ${captainASlot ? renderSignatureSlot(`Captain signatures — Team A`, captainASlot.item.name, captainASlot.signed) : ''}
        ${captainBSlot ? renderSignatureSlot(`Captain signatures — Team B`, captainBSlot.item.name, captainBSlot.signed) : ''}
        <div class="sig-slot">
          <div class="sig-label">Remarks (Name &amp; Sign)</div>
          <div class="sig-line"></div>
          <div class="sig-name">No protests recorded</div>
        </div>
      </div>

      <div class="signature-grid">
        ${refereeSlots
          .map(
            (slot, index) =>
              renderSignatureSlot(`${index + 1}. ${slot.item.role}`, slot.item.name, slot.signed),
          )
          .join('')}
      </div>

      <div class="bottom-row">
        ${tableSlots
          .map((slot) => renderSignatureSlot(slot.item.role, slot.item.name, slot.signed))
          .join('')}
        <div class="winner-box">
          <div class="label">Match won by</div>
          <div class="value">${escapeHtml(scoresheetMeta.winner)}</div>
        </div>
        <div class="grand-goal">
          <span class="label">Grand goal</span>
          <span class="box"></span>
        </div>
      </div>

      <div class="bottom-row">
        ${commissionerSlot ? renderSignatureSlot(commissionerSlot.item.role, commissionerSlot.item.name, commissionerSlot.signed) : ''}
      </div>
    </div>

    <div class="sheet-footer">
      <span>${escapeHtml(scoresheetFooterTitle)}</span>
      <span class="status">${escapeHtml(statusText)}</span>
      <span>Page 1 of 2</span>
    </div>
  </section>

  <section class="page">
    <div class="annex-title">Annexure: player statistics and disciplinary record</div>
    <div class="annex-sub">${escapeHtml(scoresheetAnnexureSubtitle)}</div>

    ${renderStatsTable(homeScoresheetTeam)}
    ${renderStatsTable(awayScoresheetTeam)}
    ${renderEventLog()}

    <div class="sheet-footer">
      <span>${escapeHtml(scoresheetFooterTitle)}</span>
      <span>Page 2 of 2</span>
    </div>
  </section>
</body>
</html>`;
}
