/**
 * The device's key-value store, or a stand-in while there isn't one.
 *
 * On a phone, `expo-sqlite/localStorage/install` puts a real `localStorage` in place. A static
 * web export renders every screen in Node first, where there is none and touching it throws; the
 * stand-in lets that pass, and the browser re-runs the bundle against the real one a moment
 * later, so nothing a person types is ever kept here.
 */
const memory = new Map<string, string>();

const standIn = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memory.set(key, value);
  },
  removeItem: (key: string) => {
    memory.delete(key);
  },
};

type Store = typeof standIn;

/** Read it at the moment it's needed, never at import time: the real one arrives later. */
export const kv = (): Store => (typeof localStorage === 'undefined' ? standIn : localStorage);
