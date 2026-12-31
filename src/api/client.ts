import Constants from 'expo-constants';
import { Platform } from 'react-native';

const ACCESS_TOKEN_KEY = 'rollball.access_token';
const REFRESH_TOKEN_KEY = 'rollball.refresh_token';

let legacyTokensCleared = false;

export type ApiError = Error & {
  status: number;
  detail: unknown;
};

export class ApiRequestError extends Error implements ApiError {
  status: number;
  detail: unknown;

  constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

function webStorage(): Storage | null {
  let storage: Storage | null = null;
  try {
    if (typeof globalThis.sessionStorage !== 'undefined') {
      storage = globalThis.sessionStorage;
    }
  } catch {
    return null;
  }

  if (!legacyTokensCleared) {
    legacyTokensCleared = true;
    try {
      const legacyStorage = globalThis.localStorage;
      const access = legacyStorage?.getItem(ACCESS_TOKEN_KEY);
      const refresh = legacyStorage?.getItem(REFRESH_TOKEN_KEY);
      if (storage && access && !storage.getItem(ACCESS_TOKEN_KEY)) {
        storage.setItem(ACCESS_TOKEN_KEY, access);
      }
      if (storage && refresh && !storage.getItem(REFRESH_TOKEN_KEY)) {
        storage.setItem(REFRESH_TOKEN_KEY, refresh);
      }
      legacyStorage?.removeItem(ACCESS_TOKEN_KEY);
      legacyStorage?.removeItem(REFRESH_TOKEN_KEY);
    } catch {
      // Storage may be unavailable in private browsing contexts.
    }
  }

  return storage;
}

let accessToken: string | null = null;
let refreshToken: string | null = null;

export function getAccessToken(): string | null {
  if (accessToken) return accessToken;
  const stored = webStorage()?.getItem(ACCESS_TOKEN_KEY) ?? null;
  if (stored) accessToken = stored;
  return accessToken;
}

export function getRefreshToken(): string | null {
  if (refreshToken) return refreshToken;
  const stored = webStorage()?.getItem(REFRESH_TOKEN_KEY) ?? null;
  if (stored) refreshToken = stored;
  return refreshToken;
}

export function setAuthTokens(access: string | null, refresh?: string | null): void {
  accessToken = access;
  if (refresh !== undefined) refreshToken = refresh;
  const storage = webStorage();
  if (!storage) return;
  try {
    if (access) storage.setItem(ACCESS_TOKEN_KEY, access);
    else storage.removeItem(ACCESS_TOKEN_KEY);
    if (refresh !== undefined) {
      if (refresh) storage.setItem(REFRESH_TOKEN_KEY, refresh);
      else storage.removeItem(REFRESH_TOKEN_KEY);
    }
  } catch {
    // ignore storage access failures
  }
}

export function clearAuthTokens(): void {
  accessToken = null;
  refreshToken = null;
  const storage = webStorage();
  if (!storage) return;
  try {
    storage.removeItem(ACCESS_TOKEN_KEY);
    storage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // ignore storage access failures
  }
}

export function getApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');

  if (Platform.OS === 'web') {
    if (typeof globalThis.location !== 'undefined') {
      const { protocol, hostname } = globalThis.location;
      return `${protocol}//${hostname}:8000`;
    }
    return 'http://127.0.0.1:8000';
  }

  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as unknown as { expoGoConfig?: { debuggerHost?: string } }).expoGoConfig
      ?.debuggerHost;
  const host = hostUri?.split(':')[0];
  return host ? `http://${host}:8000` : 'http://127.0.0.1:8000';
}

function extractMessage(body: unknown, fallback: string): string {
  if (!body) return fallback;
  if (typeof body === 'string') return body;
  if (typeof body === 'object') {
    const record = body as Record<string, unknown>;
    const detail = record.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
      const messages = detail
        .map((item) =>
          item && typeof item === 'object' && 'msg' in item
            ? String((item as { msg: unknown }).msg)
            : null,
        )
        .filter(Boolean);
      if (messages.length) return messages.join(', ');
    }
    if (typeof record.message === 'string') return record.message;
  }
  return fallback;
}

export type ApiRequestOptions = RequestInit & {
  skipAuth?: boolean;
};

export async function apiClient<T = unknown>(
  url: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { skipAuth, headers, ...init } = options;
  const token = skipAuth ? null : getAccessToken();
  const finalHeaders = new Headers(headers as HeadersInit | undefined);
  if (init.body && !finalHeaders.has('Content-Type')) {
    finalHeaders.set('Content-Type', 'application/json');
  }
  if (token) finalHeaders.set('Authorization', `Bearer ${token}`);
  finalHeaders.set('Accept', 'application/json');

  const normalizedUrl = /^https?:\/\//i.test(url)
    ? url
    : `${getApiBaseUrl()}${url.startsWith('/') ? url : `/${url}`}`;

  let response: Response;
  try {
    response = await fetch(normalizedUrl, { ...init, headers: finalHeaders });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Network request failed';
    throw new ApiRequestError(
      `Unable to reach the Match Centre API. ${message}`,
      0,
      undefined,
    );
  }

  const raw = [204, 205, 304].includes(response.status) ? '' : await response.text();
  let parsed: unknown = null;
  if (raw) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = raw;
    }
  }

  if (!response.ok) {
    const message = extractMessage(parsed, `Request failed with status ${response.status}`);
    throw new ApiRequestError(message, response.status, parsed);
  }

  return {
    data: parsed,
    status: response.status,
    headers: response.headers,
  } as T;
}

export function getErrorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  if (error instanceof ApiRequestError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string') return error;
  return fallback;
}

export default apiClient;
