import { create } from 'zustand';
import { setAuthHandlers, toApiError } from '../api/client';
import { authService } from '../services/authService';
import type { User } from '../types/api';

interface AuthState {
  user: User | null;
  /** True until the stored session has been checked at app start. */
  booting: boolean;
  error: string | null;
  loading: boolean;
  boot: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  booting: true,
  error: null,
  loading: false,

  async boot() {
    const user = await authService.restore();
    set({ user, booting: false });
  },

  async login(email, password) {
    set({ loading: true, error: null });
    try {
      const user = await authService.login(email, password);
      set({ user, loading: false });
      return true;
    } catch (e) {
      const err = toApiError(e);
      set({
        loading: false,
        error: err.isNetwork ? 'Cannot reach the match server. Check the Wi-Fi and the server address.' : err.message,
      });
      return false;
    }
  },

  async logout() {
    await authService.logout();
    set({ user: null, error: null });
  },
}));

// When the refresh token is rejected, the Axios layer ends the session here.
setAuthHandlers({
  onSessionEnded: () => useAuth.setState({ user: null, error: 'Your session expired. Please sign in again.' }),
});
