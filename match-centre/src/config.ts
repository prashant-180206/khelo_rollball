// App configuration. Set EXPO_PUBLIC_API_URL (including /api/v1) for a deployed backend.
import Constants from 'expo-constants';
import { Platform } from 'react-native';

function devApiUrl(): string {
  if (Platform.OS === 'web') return 'http://localhost:8000/api/v1';
  // On a phone or tablet running Expo Go, the dev machine is the host that
  // served the bundle, so reuse its address for the backend (match-centre-backend).
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return host ? `http://${host}:8000/api/v1` : 'http://10.0.2.2:8000/api/v1';
}

export const API_URL: string = process.env.EXPO_PUBLIC_API_URL || devApiUrl();

export const CONFIG = {
  /** Request timeout in ms. Rink-side Wi-Fi can be slow, so keep it generous. */
  timeoutMs: 12_000,
  /** How often a match console pulls new actions when live updates are down. */
  pullIntervalMs: 1_500,
  /** Safety pull while the live (WebSocket) connection is up. */
  livePullIntervalMs: 15_000,
  /** Default page size for paginated lists. */
  pageSize: 10,
  /** Cache lifetimes in ms. Stale data is still served when offline. */
  ttl: {
    matches: 60_000,
    tournaments: 5 * 60_000,
    teams: 24 * 60 * 60_000,
    search: 60_000,
    match: 30_000,
  },
};
