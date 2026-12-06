// Browsing is open to everyone; a plan is what you sign in for. This is where the app tells the two
// apart, and where a tap that needs a plan (save, ask for a date, message) waits while one is made.
import { router } from 'expo-router';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { useSession } from '@/data/sync';
import { DEMO } from '@/lib/mode';
import { kv } from '@/lib/storage';
import { track } from '@/lib/track';
import { usePlanner } from '@/store/planner';

/** Something someone tapped before they had a plan, done for them once they have one. */
export type Intent =
  | { do: 'save'; vendorId: string; name?: string }
  | { do: 'ask'; vendorId: string; name?: string; pkg?: string }
  | { do: 'message'; vendorId: string; name?: string }
  | { do: 'invite'; vendorId: string; name?: string }
  | { do: 'dates' }
  | { do: 'plan' };

type IntentState = { intent?: Intent; set: (intent?: Intent) => void };

/**
 * Kept on the device, because on the web signing in with Google leaves the page and comes back to
 * a fresh one: the tap has to survive that.
 */
export const useIntent = create<IntentState>()(
  persist((set) => ({ intent: undefined, set: (intent) => set({ intent }) }), {
    name: 'sayapatri-intent',
    storage: createJSONStorage(kv),
    partialize: ({ intent }) => ({ intent }),
  }),
);

const planning = (onboarded: boolean, status: string) => onboarded && (DEMO || status === 'signedIn');

/** True once someone has a plan and is signed in to it (in a demo build, once they've made one). */
export function usePlanning(): boolean {
  const onboarded = usePlanner((s) => s.onboarded);
  const status = useSession((s) => s.status);
  return planning(onboarded, status);
}
export const isPlanning = () => planning(usePlanner.getState().onboarded, useSession.getState().status);

/** Why we're asking, in the words of the tap. */
export function intentLine(i?: Intent): string | undefined {
  if (!i) return undefined;
  const who = 'name' in i && i.name ? i.name : 'them';
  switch (i.do) {
    case 'save':
      return `Start your plan to save ${who}. It takes a minute, and we’ve filled in what we could.`;
    case 'ask':
      return `Start your plan to ask ${who} for your date. It takes a minute.`;
    case 'message':
      return `Start your plan to message ${who}. They’ll see your date and guests, so you don’t have to explain.`;
    case 'invite':
      return `Start your plan and we’ll ask ${who} to join, with your date.`;
    case 'dates':
      return 'Add your date by starting a plan. We’ll show who’s free on it.';
    default:
      return undefined;
  }
}

/**
 * Call before anything that needs a plan. With one, it says go ahead. Without, it remembers what
 * was tapped, opens setup, and says stop; the tap is done for them when setup ends.
 */
export function needPlan(intent: Intent): boolean {
  if (isPlanning()) return true;
  useIntent.getState().set(intent);
  track('plan_gate', { do: intent.do });
  router.push('/onboarding/what');
  return false;
}

/** Start a plan with nothing waiting: the Home card, the Profile button. */
export function startPlan() {
  useIntent.getState().set({ do: 'plan' });
  router.push('/onboarding/what');
}

/**
 * Do whatever was waiting, now there's a plan. Called once setup is saved, or a returning
 * planner has signed in. Saving happens here; asking and messaging open the vendor so they can
 * pick the package and date themselves rather than have it sent behind their back.
 */
export function runIntent() {
  const intent = useIntent.getState().intent;
  useIntent.getState().set(undefined);
  if (!intent) return;
  const p = usePlanner.getState();
  switch (intent.do) {
    case 'save':
      if (!p.shortlist.includes(intent.vendorId)) p.addToShortlist([intent.vendorId]);
      p.showToast({ text: intent.name ? `Saved ${intent.name}` : 'Saved to your shortlist', icon: 'favourite' });
      return;
    case 'ask':
      router.push({ pathname: '/vendor/[id]', params: intent.pkg ? { id: intent.vendorId, pkg: intent.pkg, ask: '1' } : { id: intent.vendorId, ask: '1' } });
      return;
    case 'message':
    case 'invite':
      router.push({ pathname: '/vendor/[id]', params: { id: intent.vendorId } });
      return;
    default:
      return;
  }
}
