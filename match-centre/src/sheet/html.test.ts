import { describe, expect, it } from 'vitest';
import { derive, replay } from '../engine';
import { demoSetup } from '../engine/setup';
import { esc, sheetFileName, sheetHtml, unsignedRoles } from './html';

const log = [
  { type: 'SETUP', id: 's0', ts: 1, setup: demoSetup() },
  { type: 'SIGN', id: 'g1', ts: 2, role: 'capA', name: 'Cap <A>', sig: { d: 'M1 1L9 9', w: 10, h: 10 } },
];
const S = replay(log);
const D = derive(S);

describe('scoresheet HTML', () => {
  it('escapes markup in user-entered text', () => {
    expect(esc('<b>"x" & \'y\'</b>')).toBe('&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/b&gt;');
    const s2 = replay([{ type: 'SETUP', id: 's0', ts: 1, setup: { ...demoSetup(), venue: '<script>alert(1)</script>' } }]);
    expect(sheetHtml(s2, derive(s2), 'RB-1-X')).not.toContain('<script>alert');
  });

  it('has both pages, the title, a DRAFT stamp and the sheet id', () => {
    const html = sheetHtml(S, D, 'RB-9-ABC');
    expect(html.match(/<section class="page[ "]/g)).toHaveLength(2);
    expect(html).toContain('Roll Ball — Score Sheet');
    expect(html).toContain('DRAFT');
    expect(html).toContain('RB-9-ABC');
    expect(html).toContain('Annexure');
  });

  it('draws a signature as vector ink and lists who is still to sign', () => {
    const html = sheetHtml(S, D, 'x');
    expect(html).toContain('<path d="M1 1L9 9"');
    expect(unsignedRoles(S)).not.toContain('Captain, Team A');
    expect(unsignedRoles(S)).toContain('Referee 1');
  });

  it('zooms the layout for the narrower native page', () => {
    expect(sheetHtml(S, D, 'x', 595)).toContain('body{zoom:0.74937');
    expect(sheetHtml(S, D, 'x', 794)).not.toContain('body{zoom');
  });

  it('prints remarks, escaped, with the name of whoever signed them', () => {
    const s2 = replay([...log, { type: 'REMARKS', id: 'r1', ts: 3, text: 'Protest <b>' }, { type: 'SIGN', id: 'g2', ts: 4, role: 'remarks', name: 'Coach Raghavan', sig: { d: 'M2 2L8 8', w: 10, h: 10 } }]);
    const html = sheetHtml(s2, derive(s2), 'x');
    expect(html).toContain('Protest &lt;b&gt;');
    expect(html).toContain('Coach Raghavan');
    expect(unsignedRoles(S)).not.toContain('Remarks / protest');
  });

  it('builds a safe file name', () => {
    expect(sheetFileName(S)).toMatch(/^RollBall_Match[\w-]*_\w+_vs_\w+$/);
  });
});
