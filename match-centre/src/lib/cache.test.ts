import { beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory stand-in for AsyncStorage.
const disk = vi.hoisted(() => new Map<string, unknown>());
vi.mock('./storage', () => ({
  storage: {
    get: async (k: string) => (disk.has(k) ? JSON.parse(JSON.stringify(disk.get(k))) : null),
    set: async (k: string, v: unknown) => { disk.set(k, JSON.parse(JSON.stringify(v))); return true; },
    remove: async (k: string) => { disk.delete(k); },
    removeByPrefix: async (p: string) => { for (const k of [...disk.keys()]) if (k.startsWith(p)) disk.delete(k); },
  },
}));

async function load() { vi.resetModules(); return import('./cache'); }

beforeEach(() => { disk.clear(); vi.useRealTimers(); });

describe('cache (stale-while-revalidate)', () => {
  it('fetches on a miss and stores the result', async () => {
    const { cached } = await load();
    const fetcher = vi.fn().mockResolvedValue({ n: 1 });
    const r = await cached('k', fetcher, { ttl: 1000 });
    expect(r).toMatchObject({ data: { n: 1 }, stale: false, fromCache: false });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('returns a fresh entry without calling the API', async () => {
    const { cached } = await load();
    const fetcher = vi.fn().mockResolvedValue({ n: 1 });
    await cached('k', fetcher, { ttl: 60_000 });
    const r = await cached('k', fetcher, { ttl: 60_000 });
    expect(r).toMatchObject({ data: { n: 1 }, fromCache: true, stale: false });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('refetches once the entry is older than the ttl', async () => {
    vi.useFakeTimers();
    const { cached } = await load();
    const fetcher = vi.fn().mockResolvedValueOnce({ n: 1 }).mockResolvedValueOnce({ n: 2 });
    await cached('k', fetcher, { ttl: 1000 });
    vi.advanceTimersByTime(1500);
    const r = await cached('k', fetcher, { ttl: 1000 });
    expect(r.data).toEqual({ n: 2 });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('force bypasses the ttl (pull to refresh)', async () => {
    const { cached } = await load();
    const fetcher = vi.fn().mockResolvedValueOnce({ n: 1 }).mockResolvedValueOnce({ n: 2 });
    await cached('k', fetcher, { ttl: 60_000 });
    const r = await cached('k', fetcher, { ttl: 60_000, force: true });
    expect(r.data).toEqual({ n: 2 });
  });

  it('serves the old entry, flagged stale, when the API fails', async () => {
    vi.useFakeTimers();
    const { cached } = await load();
    await cached('k', vi.fn().mockResolvedValue({ n: 1 }), { ttl: 1000 });
    vi.advanceTimersByTime(5000);
    const r = await cached('k', vi.fn().mockRejectedValue(new Error('offline')), { ttl: 1000 });
    expect(r).toMatchObject({ data: { n: 1 }, stale: true, fromCache: true });
  });

  it('throws when the API fails and nothing is saved', async () => {
    const { cached } = await load();
    await expect(cached('nope', vi.fn().mockRejectedValue(new Error('offline')), { ttl: 1000 })).rejects.toThrow('offline');
  });

  it('survives an app restart: a new module instance reads the saved entry', async () => {
    const first = await load();
    await first.cached('k', vi.fn().mockResolvedValue({ n: 7 }), { ttl: 60_000 });
    const second = await load(); // empty memory, same "disk"
    const fetcher = vi.fn();
    const r = await second.cached('k', fetcher, { ttl: 60_000 });
    expect(r.data).toEqual({ n: 7 });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('invalidate drops entries by prefix and leaves others', async () => {
    const { cached, invalidate } = await load();
    await cached('matches:1', vi.fn().mockResolvedValue(1), { ttl: 60_000 });
    await cached('teams', vi.fn().mockResolvedValue(2), { ttl: 60_000 });
    await invalidate('matches:');
    const f1 = vi.fn().mockResolvedValue(10), f2 = vi.fn().mockResolvedValue(20);
    expect((await cached('matches:1', f1, { ttl: 60_000 })).data).toBe(10);
    expect((await cached('teams', f2, { ttl: 60_000 })).data).toBe(2);
    expect(f2).not.toHaveBeenCalled();
  });
});
