import { createLocalStorageAdapter } from './localStorageAdapter.ts';
import type { PersistenceAdapter } from './PersistenceAdapter.ts';

export function createMemoryAdapter(): PersistenceAdapter {
  const entries = new Map<string, string>();
  const adapter = createLocalStorageAdapter(() => ({
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value);
    },
    removeItem: (key) => {
      entries.delete(key);
    },
  }));
  return { ...adapter, mode: 'memory' };
}
