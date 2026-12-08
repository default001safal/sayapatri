/** What this person searched lately, newest first, kept on the device (five at most). */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/lib/storage';

type RecentState = { items: string[]; add: (q: string) => void; clear: () => void };

export const useRecent = create<RecentState>()(
  persist(
    (set, get) => ({
      items: [],
      add: (q) => {
        const t = q.trim();
        if (t.length < 2) return;
        set({ items: [t, ...get().items.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 5) });
      },
      clear: () => set({ items: [] }),
    }),
    { name: 'sayapatri-recent', storage: createJSONStorage(kv) },
  ),
);
