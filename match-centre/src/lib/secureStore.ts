// Token storage. On iOS and Android this is expo-secure-store (Keychain /
// Keystore). expo-secure-store has no web implementation, so in the browser
// (development and demos only) it falls back to sessionStorage, which is
// cleared when the tab closes. Never ship tokens in localStorage.
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY_ACCESS = 'rb_access_token';
const KEY_REFRESH = 'rb_refresh_token';

const isWeb = Platform.OS === 'web';
const webStore = () => (typeof sessionStorage !== 'undefined' ? sessionStorage : null);

async function get(key: string): Promise<string | null> {
  try {
    if (isWeb) return webStore()?.getItem(key) ?? null;
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}
async function set(key: string, value: string): Promise<void> {
  if (isWeb) { webStore()?.setItem(key, value); return; }
  await SecureStore.setItemAsync(key, value);
}
async function del(key: string): Promise<void> {
  try {
    if (isWeb) { webStore()?.removeItem(key); return; }
    await SecureStore.deleteItemAsync(key);
  } catch { /* ignore */ }
}

export interface TokenPair { accessToken: string; refreshToken: string }

// The access token is also held in memory so every request does not hit the
// keychain. The refresh token is read from secure storage only when needed.
let memoryAccess: string | null = null;

export const tokens = {
  async load(): Promise<TokenPair | null> {
    const [a, r] = await Promise.all([get(KEY_ACCESS), get(KEY_REFRESH)]);
    memoryAccess = a;
    return a && r ? { accessToken: a, refreshToken: r } : null;
  },
  async save(p: TokenPair): Promise<void> {
    memoryAccess = p.accessToken;
    await Promise.all([set(KEY_ACCESS, p.accessToken), set(KEY_REFRESH, p.refreshToken)]);
  },
  async clear(): Promise<void> {
    memoryAccess = null;
    await Promise.all([del(KEY_ACCESS), del(KEY_REFRESH)]);
  },
  getAccess: () => memoryAccess,
  getRefresh: () => get(KEY_REFRESH),
};
