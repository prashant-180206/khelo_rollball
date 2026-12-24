import { api, refreshSession } from '../api/client';
import { tokens } from '../lib/secureStore';
import { clearCache } from '../lib/cache';
import { storage } from '../lib/storage';
import type { LoginResponse, User } from '../types/api';

const USER_KEY = 'user';

export const authService = {
  async login(email: string, password: string): Promise<User> {
    const { data } = await api.post<LoginResponse>('/auth/login', { email: email.trim().toLowerCase(), password }, { skipAuth: true });
    await tokens.save({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    await storage.set(USER_KEY, data.user);
    return data.user;
  },

  /**
   * Restore a previous session at app start. Works offline: the stored user is
   * returned from disk and the token is only refreshed when a request needs it.
   */
  async restore(): Promise<User | null> {
    const pair = await tokens.load();
    if (!pair) return null;
    return storage.get<User>(USER_KEY);
  },

  refresh: refreshSession,

  async logout(): Promise<void> {
    const refreshToken = await tokens.getRefresh();
    // Best effort: sign-out must work offline.
    if (refreshToken) api.post('/auth/logout', { refreshToken }, { skipAuth: true, timeout: 4000 }).catch(() => {});
    await tokens.clear();
    await storage.remove(USER_KEY);
    await clearCache();
  },
};
