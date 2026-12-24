// Thin JSON wrapper over AsyncStorage. Every key is namespaced so a future
// logout or "clear cache" can remove app data without touching anything else.
import AsyncStorage from '@react-native-async-storage/async-storage';

const NS = 'rb:';

export const storage = {
  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = await AsyncStorage.getItem(NS + key);
      return raw == null ? null : (JSON.parse(raw) as T);
    } catch {
      return null;
    }
  },
  async set(key: string, value: unknown): Promise<boolean> {
    try {
      await AsyncStorage.setItem(NS + key, JSON.stringify(value));
      return true;
    } catch {
      return false; // storage full or unavailable: callers carry on in memory
    }
  },
  async remove(key: string): Promise<void> {
    try { await AsyncStorage.removeItem(NS + key); } catch { /* ignore */ }
  },
  /** Remove every key that starts with `prefix` (inside the app namespace). */
  async removeByPrefix(prefix: string): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const mine = keys.filter(k => k.startsWith(NS + prefix));
      if (mine.length) await AsyncStorage.multiRemove(mine);
    } catch { /* ignore */ }
  },
};
