import { api } from '../api/client';
import { cached, readCache, writeCache, type CacheResult } from '../lib/cache';
import { CONFIG } from '../config';
import type { ListParams, Page, Tournament } from '../types/api';

const INDEX_KEY = 'index:tournaments';

async function remember(items: Tournament[]) {
  const idx = (await readCache<Record<string, Tournament>>(INDEX_KEY)) ?? {};
  for (const t of items) idx[t.id] = t;
  await writeCache(INDEX_KEY, idx);
}
export const tournamentIndex = async (): Promise<Tournament[]> => Object.values((await readCache<Record<string, Tournament>>(INDEX_KEY)) ?? {});

export const tournamentService = {
  async list(params: ListParams = {}, force = false): Promise<CacheResult<Page<Tournament>>> {
    const query = { page: params.page ?? 1, limit: params.limit ?? CONFIG.pageSize, q: params.q || undefined };
    const res = await cached(`tournaments:${JSON.stringify(query)}`, async () => (await api.get<Page<Tournament>>('/tournaments', { params: query })).data, { ttl: CONFIG.ttl.tournaments, force });
    void remember(res.data.data);
    return res;
  },
};
