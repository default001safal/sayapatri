/**
 * The team's way in before launch: a preview code, checked by the server, remembered on this
 * device. Found by tapping the flower on the Opening soon (or pre-enrol) screen seven times.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/lib/storage';
import { supabase } from '@/lib/supabase';

type PreviewState = { code?: string; unlocked: boolean; set: (p: Partial<Pick<PreviewState, 'code' | 'unlocked'>>) => void };

export const usePreview = create<PreviewState>()(
  persist((set) => ({ code: undefined, unlocked: false, set: (p) => set(p) }), {
    name: 'sayapatri-preview',
    storage: createJSONStorage(kv),
    partialize: ({ code, unlocked }) => ({ code, unlocked }),
  }),
);

/** Checks a code with the server. Signed in, it also marks the account as a tester. */
export async function unlockPreview(code: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('unlock_preview', { p_code: code.trim() });
  const ok = !error && data === true;
  if (ok) usePreview.getState().set({ code: code.trim(), unlocked: true });
  return ok;
}

/** Signed in now: tell the server again, so this account can do what testers can. */
export async function rememberTester() {
  const { code, unlocked } = usePreview.getState();
  if (unlocked && code) await supabase.rpc('unlock_preview', { p_code: code });
}
