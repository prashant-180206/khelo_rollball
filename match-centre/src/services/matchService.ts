import { api } from '../api/client';
import { cached, invalidate, readCache, writeCache, type CacheResult } from '../lib/cache';
import { CONFIG } from '../config';
import type { ListParams, MatchDetail, MatchSummary, Page } from '../types/api';

const INDEX_KEY = 'index:matches';
const INDEX_MAX = 500;

/** Keep a local index of every match seen, so Search still works offline. */
async function remember(items: MatchSummary[]) {
  const idx = (await readCache<Record<string, MatchSummary>>(INDEX_KEY)) ?? {};
  for (const m of items) idx[m.id] = m;
  const ids = Object.keys(idx);
  if (ids.length > INDEX_MAX) for (const id of ids.slice(0, ids.length - INDEX_MAX)) delete idx[id];
  await writeCache(INDEX_KEY, idx);
}
export const matchIndex = async (): Promise<MatchSummary[]> => Object.values((await readCache<Record<string, MatchSummary>>(INDEX_KEY)) ?? {});

export const matchService = {
  async list(params: ListParams = {}, force = false): Promise<CacheResult<Page<MatchSummary>>> {
    const query = { page: params.page ?? 1, limit: params.limit ?? CONFIG.pageSize, q: params.q || undefined, status: params.status || undefined, tournamentId: params.tournamentId };
    const res = await cached(`matches:${JSON.stringify(query)}`, async () => (await api.get<Page<MatchSummary>>('/matches', { params: query })).data, { ttl: CONFIG.ttl.matches, force });
    void remember(res.data.data);
    return res;
  },

  async get(id: string, force = false): Promise<CacheResult<MatchDetail>> {
    return cached(`match:${id}`, async () => (await api.get<MatchDetail>(`/matches/${id}`)).data, { ttl: CONFIG.ttl.match, force });
  },

  async create(input: { tournamentId: string; teamAId: string; teamBId: string; matchNo?: string; stage?: string; venue?: string; court?: string; date?: string; time?: string }): Promise<MatchSummary> {
    const { data } = await api.post<MatchSummary>('/matches', input);
    await invalidate('matches:');
    return data;
  },

  /** Lists are stale once a match changes state. */
  invalidateLists: () => invalidate('matches:'),
};
