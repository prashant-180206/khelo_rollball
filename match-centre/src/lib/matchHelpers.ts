// Small helpers that read team and player details from a match setup.
import type { Setup, TeamId } from '../engine';

export const tname = (s: Setup | null, t: TeamId) => s?.teams[t].name || 'Team ' + t;
export const tcode = (s: Setup | null, t: TeamId) => (s ? (s.teams[t].code || s.teams[t].name.slice(0, 3) || t) : t).toUpperCase();
export const tcol = (s: Setup | null, t: TeamId) => s?.teams[t].color || (t === 'A' ? '#2563EB' : '#DC2626');
export const jerseyLabel = (j: string) => (j === 'C' || j === 'M' ? j : '#' + j);

export function pname(s: Setup | null, t: TeamId, j: string, short = false): string {
  if (!s) return '';
  const team = s.teams[t];
  if (j === 'C') return short ? 'Coach' : 'Coach' + (team.coach ? ', ' + team.coach : '');
  if (j === 'M') return short ? 'Manager' : 'Manager' + (team.manager ? ', ' + team.manager : '');
  const p = team.players.find(x => String(x.jersey) === String(j));
  if (!p) return '';
  if (!short) return p.name;
  const parts = p.name.trim().split(/\s+/);
  return parts.length > 1 ? parts[0][0] + '. ' + parts.slice(1).join(' ') : p.name;
}

export const fmtDate = (d: string) => {
  if (!d) return '';
  const x = new Date(d + 'T00:00');
  return isNaN(x.getTime()) ? d : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};
