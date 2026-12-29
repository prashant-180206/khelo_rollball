// One-line descriptions of events for the match feed.
import { PSHORT, describeShot, fmtMT, type Derived, type MatchEvent, type Setup } from '../engine';
import { jerseyLabel, pname, tcode } from './matchHelpers';

export function eventTitle(setup: Setup, e: MatchEvent): string {
  const t = e.team;
  const who = t && e.jersey ? `${tcode(setup, t)} ${jerseyLabel(e.jersey)} ${pname(setup, t, e.jersey, true)}`.trim() : t ? tcode(setup, t) : '';
  switch (e.type) {
    case 'SYS': return e.text ?? '';
    case 'GOAL': case 'SHOT': return `${describeShot(e)} · ${who}${e.assist && t ? ` (assist ${jerseyLabel(e.assist)})` : ''}`;
    case 'FOUL': return `Foul (${e.kind}) · ${who}`;
    case 'CARD': return `${e.color === 'Y' ? 'Yellow' : 'Red'} card · ${who}`;
    case 'SUB': return `Substitution · ${t ? tcode(setup, t) : ''} #${e.in} on, #${e.out} off`;
    case 'SUSPENSION': return `Suspension · ${who}`;
    case 'TIMEOUT': return `Time-out · ${t ? tcode(setup, t) : ''}`;
    case 'OFFICIAL_TO': return 'Official time-out';
    default: return e.type;
  }
}

export const eventTime = (e: MatchEvent) => `${PSHORT[e.period]} ${fmtMT(e.mt)}`;

export const eventNote = (D: Derived, e: MatchEvent) => D.note[e.id] ?? '';
export const isShotEvent = (e: MatchEvent) => e.type === 'GOAL' || e.type === 'SHOT';
