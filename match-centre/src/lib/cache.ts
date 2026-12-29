// API response cache: stale-while-revalidate over AsyncStorage.
//
//  - A fresh entry (younger than `ttl`) is returned without calling the API.
//  - Otherwise the fetcher runs; on success the entry is refreshed.
//  - If the fetcher fails (offline, server down) and an older entry exists,
//    the stale entry is returned and flagged `stale: true`, so screens keep
//    working rink-side and can show an "offline, showing saved data" note.
import { storage } from './storage';

interface Entry<T> { v: T; t: number }
export interface CacheResult<T> { data: T; stale: boolean; fromCache: boolean; savedAt: number }

const memory = new Map<string, Entry<unknown>>();
const KEY = (k: string) => 'cache:' + k;

async function read<T>(key: string): Promise<Entry<T> | null> {
  const m = memory.get(key) as Entry<T> | undefined;
  if (m) return m;
  const e = await storage.get<Entry<T>>(KEY(key));
  if (e) memory.set(key, e);
  return e;
}

export async function writeCache<T>(key: string, value: T): Promise<void> {
  const e: Entry<T> = { v: value, t: Date.now() };
  memory.set(key, e);
  await storage.set(KEY(key), e);
}
export async function readCache<T>(key: string): Promise<T | null> {
  return (await read<T>(key))?.v ?? null;
}

export async function cached<T>(
  key: string,
  fetcher: () => Promise<T>,
  opts: { ttl: number; force?: boolean },
): Promise<CacheResult<T>> {
  const hit = await read<T>(key);
  if (hit && !opts.force && Date.now() - hit.t < opts.ttl) {
    return { data: hit.v, stale: false, fromCache: true, savedAt: hit.t };
  }
  try {
    const data = await fetcher();
    await writeCache(key, data);
    return { data, stale: false, fromCache: false, savedAt: Date.now() };
  } catch (err) {
    if (hit) return { data: hit.v, stale: true, fromCache: true, savedAt: hit.t };
    throw err;
  }
}

/** Drop cached responses, e.g. after creating a match so lists refetch. */
export async function invalidate(prefix: string): Promise<void> {
  for (const k of [...memory.keys()]) if (k.startsWith(prefix)) memory.delete(k);
  await storage.removeByPrefix(KEY(prefix));
}
export async function clearCache(): Promise<void> {
  memory.clear();
  await storage.removeByPrefix('cache:');
}
