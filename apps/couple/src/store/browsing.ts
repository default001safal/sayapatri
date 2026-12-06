// What someone has looked at before they have a plan, kept only on their device. It's what the
// "Start your plan" card guesses from, and what setup fills itself in with. Nothing here is sent
// anywhere; it's cleared once a plan is made.
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { EVENTS, getEvent, type EventKind } from '@/data/events';
import type { CategoryId } from '@/data/vendors';
import { isPlanning } from '@/lib/gate';
import { guess, NO_SIGNALS, noteCat, noteKind, noteStory, type Guess, type Signals } from '@/lib/guess';
import { kv } from '@/lib/storage';
import { usePlanner } from '@/store/planner';

type BrowsingState = Signals & {
  /** The card was waved away: don't show the same guess again. */
  dismissed?: EventKind;
  dismiss: (k: EventKind) => void;
  clear: () => void;
};

export const useBrowsing = create<BrowsingState>()(
  persist(
    (set) => ({
      ...NO_SIGNALS,
      dismissed: undefined,
      dismiss: (k) => set({ dismissed: k }),
      clear: () => set({ ...NO_SIGNALS, picked: undefined, dismissed: undefined }),
    }),
    { name: 'sayapatri-browsing', storage: createJSONStorage(kv), partialize: ({ picked, kinds, cats, stories, dismissed }) => ({ picked, kinds, cats, stories, dismissed }) },
  ),
);

const signals = (): Signals => {
  const { picked, kinds, cats, stories } = useBrowsing.getState();
  return { picked, kinds, cats, stories };
};
const record = (next: Signals) => {
  if (!isPlanning()) useBrowsing.setState(next);
};

export const sawKind = (k: EventKind) => record(noteKind(signals(), k));
export const sawCategory = (c: CategoryId) => record(noteCat(signals(), c));
export const sawStory = (k: EventKind) => record(noteStory(signals(), k));

/**
 * Someone just looking picks a ceremony to look at: Discover, Home and the vendor lists follow it.
 * The planner holds it, as it would for a plan, but nothing is saved until they start one.
 */
export function lookAt(k: EventKind) {
  useBrowsing.setState({ picked: k });
  if (isPlanning()) return;
  const p = usePlanner.getState();
  if (p.kind !== k || p.pickedKind !== k) {
    const spec = getEvent(k);
    p.startEvent(k, spec.needs, spec.guests);
  }
}

const label = (k: EventKind) => getEvent(k).label;

/** The ceremony we'd suggest, unless they've waved it away. */
export function useGuess(): Guess | undefined {
  const s = useBrowsing();
  const g = guess(s, label);
  return g && g.kind !== s.dismissed ? g : undefined;
}

/** The ceremonies someone can look at, in the order Explore shows them. */
export const LOOKABLE = EVENTS.filter((e) => e.kind !== 'other');
