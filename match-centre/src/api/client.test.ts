import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// The client imports React Native modules; replace them with in-memory fakes.
const store = vi.hoisted(() => ({ access: null as string | null, refresh: null as string | null, apiOk: true as boolean }));
vi.mock('../config', () => ({ API_URL: 'http://test', CONFIG: { timeoutMs: 1000 } }));
vi.mock('../lib/network', () => ({ markApi: (ok: boolean) => { store.apiOk = ok; } }));
vi.mock('../lib/secureStore', () => ({
  tokens: {
    getAccess: () => store.access,
    getRefresh: async () => store.refresh,
    save: async (p: { accessToken: string; refreshToken: string }) => { store.access = p.accessToken; store.refresh = p.refreshToken; },
    clear: async () => { store.access = null; store.refresh = null; },
  },
}));

type Handler = (c: InternalAxiosRequestConfig) => { status: number; data?: unknown } | 'network';
let handler: Handler;
const calls: string[] = [];

const adapter: AxiosAdapter = async config => {
  const key = `${config.method?.toUpperCase()} ${config.url} ${config.headers.get('Authorization') ?? ''}`.trim();
  calls.push(key);
  const r = handler(config);
  if (r === 'network') throw Object.assign(new Error('Network Error'), { isAxiosError: true, config, code: 'ERR_NETWORK', toJSON: () => ({}) });
  const res = { data: r.data ?? {}, status: r.status, statusText: '', headers: {}, config, request: {} };
  if (r.status >= 400) throw Object.assign(new Error('fail'), { isAxiosError: true, config, response: res, toJSON: () => ({}) });
  return res;
};

async function load() {
  vi.resetModules();
  axios.defaults.adapter = adapter; // both instances created by client.ts inherit this
  return import('./client');
}

beforeEach(() => {
  calls.length = 0;
  store.access = 'old-access'; store.refresh = 'old-refresh'; store.apiOk = true;
});

describe('axios client interceptors', () => {
  it('adds the bearer token, and skips it when skipAuth is set', async () => {
    handler = () => ({ status: 200 });
    const { api } = await load();
    await api.get('/matches');
    await api.post('/auth/login', {}, { skipAuth: true });
    expect(calls[0]).toBe('GET /matches Bearer old-access');
    expect(calls[1]).toBe('POST /auth/login');
  });

  it('refreshes once on 401 and retries the request with the new token', async () => {
    handler = c => {
      if (c.url === '/auth/refresh') return { status: 200, data: { accessToken: 'new-access', refreshToken: 'new-refresh' } };
      return c.headers.get('Authorization') === 'Bearer new-access' ? { status: 200, data: { ok: true } } : { status: 401 };
    };
    const { api } = await load();
    const res = await api.get('/matches');
    expect(res.data).toEqual({ ok: true });
    expect(store.access).toBe('new-access');
    expect(store.refresh).toBe('new-refresh');
    expect(calls.filter(c => c.includes('/auth/refresh'))).toHaveLength(1);
  });

  it('shares ONE refresh between simultaneous 401s (single-flight)', async () => {
    handler = c => {
      if (c.url === '/auth/refresh') return { status: 200, data: { accessToken: 'new-access', refreshToken: 'new-refresh' } };
      return c.headers.get('Authorization') === 'Bearer new-access' ? { status: 200 } : { status: 401 };
    };
    const { api } = await load();
    const results = await Promise.all(['/a', '/b', '/c', '/d', '/e'].map(u => api.get(u)));
    expect(results.every(r => r.status === 200)).toBe(true);
    expect(calls.filter(c => c.includes('/auth/refresh'))).toHaveLength(1);
  });

  it('ends the session when the refresh token is rejected', async () => {
    handler = c => (c.url === '/auth/refresh' ? { status: 401, data: { message: 'expired' } } : { status: 401 });
    const { api, setAuthHandlers } = await load();
    const ended = vi.fn();
    setAuthHandlers({ onSessionEnded: ended });
    await expect(api.get('/matches')).rejects.toMatchObject({ kind: 'auth' });
    expect(ended).toHaveBeenCalledTimes(1);
    expect(store.access).toBeNull();
    expect(store.refresh).toBeNull();
  });

  it('keeps the session when the refresh fails only because the network is down', async () => {
    handler = c => (c.url === '/auth/refresh' ? 'network' : { status: 401 });
    const { api, setAuthHandlers } = await load();
    const ended = vi.fn();
    setAuthHandlers({ onSessionEnded: ended });
    await expect(api.get('/matches')).rejects.toMatchObject({ kind: 'network' });
    expect(ended).not.toHaveBeenCalled();
    expect(store.refresh).toBe('old-refresh');
    expect(store.apiOk).toBe(false);
  });

  it('does not try to refresh a failed login', async () => {
    handler = () => ({ status: 401, data: { message: 'Wrong email or password.' } });
    const { api } = await load();
    await expect(api.post('/auth/login', {}, { skipAuth: true })).rejects.toMatchObject({ kind: 'auth', message: 'Wrong email or password.' });
    expect(calls.some(c => c.includes('/auth/refresh'))).toBe(false);
  });

  it('turns a dropped connection into a network ApiError and marks the API down', async () => {
    handler = () => 'network';
    const { api } = await load();
    const err = await api.get('/matches').catch(e => e);
    expect(err.isNetwork).toBe(true);
    expect(store.apiOk).toBe(false);
  });

  it('retries a 401 only once, so a persistent 401 cannot loop', async () => {
    handler = c => (c.url === '/auth/refresh' ? { status: 200, data: { accessToken: 'new', refreshToken: 'r2' } } : { status: 401 });
    const { api } = await load();
    await expect(api.get('/matches')).rejects.toMatchObject({ kind: 'auth', status: 401 });
    expect(calls.filter(c => c.startsWith('GET /matches'))).toHaveLength(2);
    expect(calls.filter(c => c.includes('/auth/refresh'))).toHaveLength(1);
  });
});
