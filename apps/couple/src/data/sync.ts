/**
 * Keeps the app in step with the database: watches the session, loads the couple's world after
 * sign-in, and listens for anything that changes it (a vendor replying, a hold, a quote, a
 * booking) — re-reading their requests each time, so the app can't drift from what's stored.
 * Demo mode has no session and nothing to sync.
 */
import type { RealtimeChannel, Session } from '@supabase/supabase-js';
import { create } from 'zustand';

import * as api from '@/data/api';
import { groupRequests, toSavedMala } from '@/data/mappers';
import { setVendors, useCatalog } from '@/data/vendors';
import type { DateKey } from '@/lib/bs-calendar';
import { FX } from '@/data/world';
import { DEMO } from '@/lib/mode';
import { track } from '@/lib/track';
import { useRates } from '@/lib/rates';
import { registerForPush } from '@/lib/push';
import { supabase } from '@/lib/supabase';
import { usePlanner } from '@/store/planner';

type SessionState = { status: 'loading' | 'signedOut' | 'signedIn'; userId?: string };

/** Whether anyone is signed in. Demo mode is always "signed in". */
export const useSession = create<SessionState>(() => ({ status: DEMO ? 'signedIn' : 'loading' }));

let channel: RealtimeChannel | undefined;
let loading: Promise<void> | undefined;
let refreshTimer: ReturnType<typeof setTimeout> | undefined;
let catalogTimer: ReturnType<typeof setTimeout> | undefined;

const toast = (err: unknown) =>
  usePlanner.getState().showToast({ text: err instanceof Error ? err.message : 'Something went wrong.', icon: 'information-circle' });

/** Re-reads the couple's requests: threads, holds and bookings all follow from them. */
async function refreshRequests() {
  const { weddingId } = usePlanner.getState();
  const userId = useSession.getState().userId;
  if (!weddingId || !userId) return;
  try {
    const rows = await api.loadRequests(weddingId);
    usePlanner.getState().hydrate({ ...api.toThreads(rows, userId), requests: groupRequests(rows) });
  } catch (err) {
    toast(err);
  }
}
const refreshSoon = () => {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(refreshRequests, 300);
};

/** Every date the couple has: the lagan dates and each celebration's own. */
export const allDates = (s: { laganDates: DateKey[]; celebrations: { dateKey?: DateKey }[] } = usePlanner.getState()) =>
  [...new Set([...s.laganDates, ...s.celebrations.flatMap((c) => (c.dateKey ? [c.dateKey] : []))])].sort();

/** The catalog, with what vendors have said about these dates, and today's rates. */
export async function refreshCatalog(dates: DateKey[] = allDates()) {
  try {
    const [vendors, rates] = await Promise.all([api.loadCatalog(dates), api.loadRates().catch(() => undefined)]);
    setVendors(vendors);
    if (rates) useRates.setState({ rates: { ...FX, ...rates } });
  } catch (err) {
    toast(err);
  }
}

function listen(weddingId: string, userId: string) {
  channel?.unsubscribe();
  channel = supabase
    .channel(`couple-${weddingId}`)
    // Row level security decides what reaches us: only this couple's requests and messages.
    .on('postgres_changes', { event: '*', schema: 'public', table: 'requests', filter: `wedding_id=eq.${weddingId}` }, refreshSoon)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
      if ((payload.new as { sender_id?: string }).sender_id !== userId) refreshSoon();
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, (payload) => {
      const n = payload.new as { title: string; kind: string };
      // Messages show up in the thread itself; everything else deserves a word.
      if (n.kind !== 'message') usePlanner.getState().showToast({ text: n.title, icon: 'notification-01' });
    })
    .subscribe();
}

/**
 * Everything for a signed-in couple: their wedding (if they've made one), the vendors, their
 * shortlist, requests and malas, and then live updates. Safe to call twice; the second waits.
 */
export function loadEverything(): Promise<void> {
  if (DEMO) return Promise.resolve();
  loading ??= (async () => {
    const userId = useSession.getState().userId;
    if (!userId) return;
    await api.ensureProfile();
    const planner = usePlanner.getState();
    const wedding = await api.loadWedding();
    if (!wedding) {
      // Signed in, nothing saved yet: onboarding will create it. Load vendors for its last screen.
      planner.hydrate({ weddingId: undefined, onboarded: false });
      await refreshCatalog(allDates(planner));
      return;
    }
    const { id, ...fields } = wedding;
    planner.hydrate({ ...fields, role: fields.role as typeof planner.role, budget: fields.budget as typeof planner.budget, weddingId: id, onboarded: true });
    const [vendors, shortlist, requests, malas, rates] = await Promise.all([
      api.loadCatalog(allDates(fields)),
      api.loadShortlist(id),
      api.loadRequests(id),
      api.loadMalas(id),
      api.loadRates().catch(() => undefined),
    ]);
    setVendors(vendors);
    if (rates) useRates.setState({ rates: { ...FX, ...rates } });
    const threads = api.toThreads(requests, userId);
    // Which bookings they've already reviewed, so the app stops asking.
    const bookedRequests = Object.keys(threads.booked).map((v) => threads.requestIds[v]).filter(Boolean);
    const mine = await api.loadMyReviews(bookedRequests).catch((): Record<string, number> => ({}));
    usePlanner.getState().hydrate({
      shortlist,
      ...threads,
      reviewed: Object.fromEntries(Object.entries(threads.requestIds).filter(([, r]) => mine[r]).map(([v, r]) => [v, mine[r]])),
      requests: groupRequests(requests),
      malas: (malas ?? []).map(toSavedMala),
    });
    listen(id, userId);
    // Now there's a reason to ask: vendors will be replying.
    registerForPush().catch(() => undefined);
  })()
    .catch(toast)
    .finally(() => {
      loading = undefined;
    });
  return loading;
}

/** Celebrations made on the phone get their database ids once saved. */
export function swapCelebrationIds(ids: Record<string, string>) {
  const s = usePlanner.getState();
  s.hydrate({
    celebrations: s.celebrations.map((c) => (ids[c.id] ? { ...c, id: ids[c.id] } : c)),
    activeCelebration: s.activeCelebration && ids[s.activeCelebration] ? ids[s.activeCelebration] : s.activeCelebration,
  });
}

/** The end of onboarding: save the wedding, then load everything around it. */
export async function completeOnboarding(): Promise<boolean> {
  const planner = usePlanner.getState();
  if (DEMO) {
    planner.finishOnboarding();
    return true;
  }
  try {
    const { role, brideName, groomName, city, abroad, livesIn, livesCountry, livesCity, plan, celebrations, guests, budget, needs, laganDates, weddingId } = planner;
    const id = await api.saveWedding(
      { role, brideName, groomName, city, abroad, livesIn, livesCountry, livesCity, plan, celebrations, guests, budget, needs, laganDates },
      weddingId,
      swapCelebrationIds,
    );
    planner.hydrate({ weddingId: id, onboarded: true });
    track('onboarding_done', { abroad: planner.abroad, celebrations: planner.celebrations.length });
    loadEverything();
    return true;
  } catch (err) {
    toast(err);
    return false;
  }
}

function onSession(session: Session | null) {
  const before = useSession.getState();
  if (!session) {
    channel?.unsubscribe();
    channel = undefined;
    useSession.setState({ status: 'signedOut', userId: undefined });
    // A session that ended (signed out elsewhere, or expired) takes this couple's data with it.
    if (usePlanner.getState().weddingId) usePlanner.getState().signOut();
    if (useCatalog.getState().loaded) setVendors([]);
    return;
  }
  useSession.setState({ status: 'signedIn', userId: session.user.id });
  if (before.userId !== session.user.id) loadEverything();
}

/** Start watching the session. Call once, from the root layout; returns the way to stop. */
export function startSession(): () => void {
  if (DEMO) return () => {};
  supabase.auth.getSession().then(({ data }) => onSession(data.session));
  const { data } = supabase.auth.onAuthStateChange((_event, session) => onSession(session));
  // New dates (lagan, or a celebration's) mean new availability to load.
  const unsubscribe = usePlanner.subscribe((s, prev) => {
    if ((s.laganDates !== prev.laganDates || s.celebrations !== prev.celebrations) && useSession.getState().status === 'signedIn') {
      const dates = allDates(s);
      if (dates.join() === allDates(prev).join()) return;
      clearTimeout(catalogTimer);
      catalogTimer = setTimeout(() => refreshCatalog(dates), 600);
    }
  });
  return () => {
    data.subscription.unsubscribe();
    unsubscribe();
    channel?.unsubscribe();
  };
}
