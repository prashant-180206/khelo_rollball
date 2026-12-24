// The one Axios instance for the whole app, with centralised interceptors.
//
//  Request   : attaches `Authorization: Bearer <access token>`.
//  Response  : marks the API reachable / unreachable (drives the offline chip),
//              and on 401 refreshes the token ONCE (single-flight), then
//              retries every request that was waiting. If the refresh token is
//              rejected the session is ended; if the refresh fails only
//              because the network is down, the session is kept.
//  Errors    : every failure is normalised to ApiError.
import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios';
import { API_URL, CONFIG } from '../config';
import { markApi } from '../lib/network';
import { tokens, type TokenPair } from '../lib/secureStore';

declare module 'axios' {
  export interface AxiosRequestConfig {
    /** Do not attach a token and do not try to refresh on 401 (login, refresh). */
    skipAuth?: boolean;
    _retry?: boolean;
  }
}

export type ApiErrorKind = 'network' | 'timeout' | 'auth' | 'http';
export class ApiError extends Error {
  constructor(
    message: string,
    public kind: ApiErrorKind,
    public status?: number,
    public code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
  get isNetwork() { return this.kind === 'network' || this.kind === 'timeout'; }
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (axios.isAxiosError(err)) {
    const e = err as AxiosError<{ message?: string; code?: string }>;
    if (!e.response) {
      const timeout = e.code === 'ECONNABORTED' || e.code === 'ETIMEDOUT';
      return new ApiError(timeout ? 'The server took too long to answer.' : 'No connection to the match server.', timeout ? 'timeout' : 'network');
    }
    const { status, data } = e.response;
    return new ApiError(data?.message || `Request failed (${status})`, status === 401 || status === 403 ? 'auth' : 'http', status, data?.code);
  }
  return new ApiError(err instanceof Error ? err.message : 'Unexpected error', 'http');
}

// ---------- session hooks (set by the auth store, avoids a circular import) ----------
interface AuthHandlers { onSessionEnded: () => void; onTokens?: (t: TokenPair) => void }
let handlers: AuthHandlers = { onSessionEnded: () => {} };
export const setAuthHandlers = (h: AuthHandlers) => { handlers = h; };

export const api = axios.create({ baseURL: API_URL, timeout: CONFIG.timeoutMs, headers: { Accept: 'application/json' } });
/** Plain instance with no interceptors: used for the refresh call itself. */
const bare = axios.create({ baseURL: API_URL, timeout: CONFIG.timeoutMs });

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (!config.skipAuth) {
    const t = tokens.getAccess();
    if (t) config.headers.set('Authorization', `Bearer ${t}`);
  }
  return config;
});

let refreshing: Promise<string> | null = null;

/** Exchange the refresh token for a new pair. Concurrent callers share one request. */
export function refreshSession(): Promise<string> {
  if (!refreshing) {
    refreshing = (async () => {
      const refreshToken = await tokens.getRefresh();
      if (!refreshToken) throw new ApiError('Signed out.', 'auth', 401);
      try {
        const { data } = await bare.post<TokenPair>('/auth/refresh', { refreshToken });
        await tokens.save({ accessToken: data.accessToken, refreshToken: data.refreshToken || refreshToken });
        handlers.onTokens?.(data);
        markApi(true);
        return data.accessToken;
      } catch (e) {
        const err = toApiError(e);
        if (err.isNetwork) { markApi(false); throw err; } // keep the session, try again later
        await tokens.clear();
        handlers.onSessionEnded();
        throw new ApiError('Your session has expired. Please sign in again.', 'auth', 401);
      }
    })().finally(() => { refreshing = null; });
  }
  return refreshing;
}

api.interceptors.response.use(
  res => { markApi(true); return res; },
  async (error: AxiosError) => {
    const cfg = error.config as (AxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (!error.response) {
      markApi(false);
      throw toApiError(error);
    }
    markApi(true);
    if (error.response.status === 401 && cfg && !cfg._retry && !cfg.skipAuth) {
      cfg._retry = true;
      const token = await refreshSession(); // throws ApiError if it cannot refresh
      cfg.headers = { ...(cfg.headers as object), Authorization: `Bearer ${token}` } as AxiosRequestConfig['headers'];
      return api.request(cfg);
    }
    throw toApiError(error);
  },
);
