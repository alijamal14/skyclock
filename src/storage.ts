export interface StorageAdapter {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export interface StorageKeyMap {
  theme: string;
  daylight: string;
  tab: string;
  clockFormat: string;
  location: string;
  worldClocks: string;
}

export function resolveStorageKeys(
  prefix: string | null | undefined = 'skyclock',
  themeStorageKeyOverride?: string,
): StorageKeyMap | null {
  if (prefix === null && !themeStorageKeyOverride) return null;
  const p = prefix ?? 'skyclock';
  return {
    theme: themeStorageKeyOverride || `${p}:theme`,
    daylight: `${p}:daylight`,
    tab: `${p}:tab`,
    clockFormat: `${p}:clock-fmt`,
    location: `${p}:loc`,
    worldClocks: `${p}:world-clocks`,
  };
}

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function') {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined' && typeof localStorage?.getItem === 'function') {
      return localStorage;
    }
  } catch {
    /* ignore restricted storage access */
  }
  return null;
}

export function createStorage(
  prefix: string | null | undefined = 'skyclock',
  themeStorageKeyOverride?: string,
): { keys: StorageKeyMap | null; adapter: StorageAdapter } {
  const keys = resolveStorageKeys(prefix, themeStorageKeyOverride);
  const memory = new Map<string, string>();
  const storage = keys !== null ? getSafeLocalStorage() : null;

  const adapter: StorageAdapter = {
    get(key) {
      if (!storage) return memory.get(key) ?? null;
      try {
        return storage.getItem(key);
      } catch {
        return memory.get(key) ?? null;
      }
    },
    set(key, value) {
      memory.set(key, value);
      if (!storage) return;
      try {
        storage.setItem(key, value);
      } catch {
        /* ignore storage quota / private mode errors */
      }
    },
    remove(key) {
      memory.delete(key);
      if (!storage) return;
      try {
        storage.removeItem(key);
      } catch {
        /* ignore */
      }
    },
  };

  return { keys, adapter };
}
