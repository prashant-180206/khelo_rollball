import { api, toApiError } from '../api/client';
import { cached } from '../lib/cache';
import { CONFIG } from '../config';
import { REGISTERED_TEAMS } from '../data/teams';
import { matchIndex } from './matchService';
import { tournamentIndex } from './tournamentService';
import type { SearchResults } from '../types/api';

export const MIN_QUERY = 2;
const empty: SearchResults = { matches: [], tournaments: [], teams: [], players: [] };
const has = (s: string, q: string) => s.toLowerCase().includes(q);

/** Search over what this device already has. Used when the API cannot be reached. */
async function searchLocal(q: string): Promise<SearchResults> {
  const [matches, tournaments] = await Promise.all([matchIndex(), tournamentIndex()]);
  return {
    matches: matches.filter(m => [m.teamA.name, m.teamB.name, m.tournament, m.venue, 'match ' + m.matchNo].some(x => has(x, q))).slice(0, 8),
    tournaments: tournaments.filter(t => has(t.name, q) || has(t.city, q)).slice(0, 5),
    teams: REGISTERED_TEAMS.filter(t => has(t.name, q) || has(t.code, q)).map(({ players, ...t }) => t).slice(0, 5),
    players: REGISTERED_TEAMS.flatMap(t => t.players.filter(p => has(p.name, q)).map(p => ({ teamId: t.id, teamName: t.name, jersey: p.jersey, name: p.name }))).slice(0, 8),
  };
}

export interface SearchOutcome { results: SearchResults; offline: boolean }

export const searchService = {
  async search(raw: string, signal?: AbortSignal): Promise<SearchOutcome> {
    const q = raw.trim().toLowerCase();
    if (q.length < MIN_QUERY) return { results: empty, offline: false };
    try {
      const res = await cached(`search:${q}`, async () => (await api.get<SearchResults>('/search', { params: { q }, signal })).data, { ttl: CONFIG.ttl.search });
      return { results: res.data, offline: res.stale };
    } catch (e) {
      const err = toApiError(e);
      if (err.isNetwork) return { results: await searchLocal(q), offline: true };
      throw err;
    }
  },
};
