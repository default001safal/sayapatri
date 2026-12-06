/**
 * Keeps the app in step with the database: watches the session, loads the couple's world after
 * sign-in, and listens for anything that changes it (a vendor replying, a hold, a quote, a
 * booking) — re-reading their requests each time, so the app can't drift from what's stored.
 * Demo mode has no session and nothing to sync.
 */
import type { RealtimeChannel, Session } from '@supabase/supabase-js';
import { router } from 'expo-router';
import { create } from 'zustand';

import * as api from '@/data/api';
import { toAsk, toFamilyMessage, toInvite, toMember, toVote } from '@/data/family';
import { groupRequests, toSavedMala, type Family } from '@/data/mappers';
import { setVendors } from '@/data/vendors';
import type { DateKey } from '@/lib/bs-calendar';
import { FX } from '@/data/world';
import { getEvent, type EventKind } from '@/data/events';
import { DEMO } from '@/lib/mode';
import { track } from '@/lib/track';
import { useRates } from '@/lib/rates';
import { registerForPush } from '@/lib/push';
import { supabase } from '@/lib/supabase';
import { newEventId, rememberDemoEvent, restorePlanner, snapshotPlanner, summaryOfPlanner, useEvents } from '@/store/events';
import { useFamily } from '@/store/family';
import { seedDemoActivity, usePlanner } from '@/store/planner';

type SessionState = { status: 'loading' | 'signedOut' | 'signedIn'; userId?: string; email?: string };

/** Whether anyone is signed in. Demo mode is always "signed in". */
export const useSession = create<SessionState>(() => ({ status: DEMO ? 'signedIn' : 'loading' }));

let channel: RealtimeChannel | undefined;
let loading: Promise<void> | undefined;
let refreshTimer: ReturnType<typeof setTimeout> | undefined;
let catalogTimer: ReturnType<typeof setTimeout> | undefined;
let familyTimer: ReturnType<typeof setTimeout> | undefined;
let waitChannel: RealtimeChannel | undefined;

const toast = (err: unknown) =>
  usePlanner.getState().showToast({ text: err instanceof Error ? err.message : 'Something went wrong.', icon: 'information-circle' });

/** Re-reads the couple's requests: threads, holds and bookings all follow from them. */
async function refreshRequests() {
  const { weddingId } = usePlanner.getState();
  const userId = useSession.getState().userId;
  if (!weddingId || !userId) return;
  try {
    const rows = await api.loadRequests(weddingId);
    usePlanner.getState().hydrate({ ...api.toThreads(rows, userId, familyNames()), requests: groupRequests(rows) });
  } catch (err) {
    toast(err);
  }
}
const refreshSoon = () => {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(refreshRequests, 300);
};

/** Who's who on the plan, by user id, so a vendor chat can say "Rohan" instead of "me". */
const familyNames = (): Family => Object.fromEntries(useFamily.getState().members.map((m) => [m.id, m.name]));

/**
 * Co-plan: the member list, invites and requests to join (the couple's to see), the family chat
 * and votes. Each part that fails (say, before the co-plan migration is in) leaves the app as it
 * was for a couple planning alone.
 */
async function refreshFamily(weddingId: string) {
  const members = await api.loadMembers(weddingId).then((rows) => rows.map(toMember)).catch(() => undefined);
  const family = useFamily.getState();
  if (members) family.hydrate({ members });
  const me = (members ?? family.members).find((m) => m.id === family.myId);
  const couple = !me || me.access === 'couple';
  const [invites, asks, messages, votes] = await Promise.all([
    couple ? api.loadInvites(weddingId).then((r) => r.map(toInvite)).catch(() => undefined) : Promise.resolve([]),
    couple ? api.loadJoinRequests(weddingId).then((r) => r.map(toAsk)).catch(() => undefined) : Promise.resolve([]),
    api.loadFamily(weddingId).then((r) => r.map(toFamilyMessage)).catch(() => undefined),
    api.loadVotes(weddingId).then((r) => r.map(toVote)).catch(() => undefined),
  ]);
  useFamily.getState().hydrate({
    ...(invites ? { invites } : {}),
    ...(asks ? { asks } : {}),
    ...(messages ? { messages } : {}),
    ...(votes ? { votes } : {}),
  });
}
const refreshFamilySoon = () => {
  const weddingId = usePlanner.getState().weddingId;
  if (!weddingId) return;
  clearTimeout(familyTimer);
  familyTimer = setTimeout(async () => {
    const before = useFamily.getState();
    const wasMember = before.members.some((m) => m.id === before.myId);
    await refreshFamily(weddingId);
    const after = useFamily.getState();
    // Removed from the plan (or left on another phone): back to the start, with a word.
    if (wasMember && after.members.length && !after.members.some((m) => m.id === after.myId)) {
      usePlanner.getState().showToast({ text: 'You’re no longer on this wedding plan.', icon: 'information-circle' });
      usePlanner.getState().signOut();
      useFamily.getState().reset();
      useFamily.getState().hydrate({ myId: useSession.getState().userId ?? '' });
      loadEverything();
      return;
    }
    // Someone's access changed (theirs or ours): the requests they can see may follow.
    refreshSoon();
  }, 300);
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
      // Messages show up in the thread itself, and the family chat in its own; everything else deserves a word.
      if (n.kind !== 'message' && n.kind !== 'family') usePlanner.getState().showToast({ text: n.title, icon: 'notification-01' });
    })
    // Co-plan: who's on the plan, who's asking, the family chat and its votes.
    .on('postgres_changes', { event: '*', schema: 'public', table: 'wedding_members', filter: `wedding_id=eq.${weddingId}` }, refreshFamilySoon)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'join_requests', filter: `wedding_id=eq.${weddingId}` }, refreshFamilySoon)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'family_messages', filter: `wedding_id=eq.${weddingId}` }, (payload) => {
      const m = toFamilyMessage(payload.new as Parameters<typeof toFamilyMessage>[0]);
      const f = useFamily.getState();
      // Our own messages are already on screen; a vote brings its ballot box with it.
      if (m.authorId === userId && m.kind !== 'vote') return;
      if (m.kind === 'vote') return refreshFamilySoon();
      if (!f.messages.some((x) => x.id === m.id)) f.hydrate({ messages: [...f.messages, m] });
      // A booking or a hold elsewhere in the family changes the vendor chats too.
      if (m.kind === 'activity') refreshSoon();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'family_ballots' }, (payload) => {
      const b = (payload.new ?? payload.old) as { vote_id?: string; user_id?: string };
      if (b.user_id === userId) return;
      if (useFamily.getState().votes.some((v) => v.id === b.vote_id)) refreshFamilySoon();
    })
    .subscribe();
}

/**
 * Signed in without a wedding of their own: are they waiting to be let into someone's? Then
 * listen for the couple's answer, and load everything the moment they're in.
 */
async function checkJoining(userId: string) {
  const mine = await api.myJoinRequest().catch(() => undefined);
  const f = useFamily.getState();
  if (mine && !mine.decided_at) {
    f.setJoining({ code: f.joining?.code ?? '', status: 'asked', name: mine.name, couple: f.joining?.couple });
    waitForAnswer(userId);
  } else if (mine?.approved === false && f.joining?.status === 'asked') {
    f.setJoining({ ...f.joining, status: 'declined' });
  }
}
function waitForAnswer(userId: string) {
  if (waitChannel) return;
  waitChannel = supabase
    .channel(`joining-${userId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, (payload) => {
      const n = payload.new as { kind: string };
      if (n.kind === 'joined') {
        stopWaiting();
        loadEverything();
      } else if (n.kind === 'join_declined') {
        const j = useFamily.getState().joining;
        useFamily.getState().setJoining({ code: j?.code ?? '', ...j, status: 'declined' });
        stopWaiting();
      }
    })
    .subscribe();
}
function stopWaiting() {
  waitChannel?.unsubscribe();
  waitChannel = undefined;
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
    if (useFamily.getState().myId !== userId) useFamily.getState().reset();
    useFamily.getState().hydrate({ myId: userId });
    // Every plan first, so Home knows what else is on the go and which one to open.
    const list = await api.loadEvents().catch(() => []);
    useEvents.getState().hydrate({ events: list });
    const wanted = useEvents.getState().activeId;
    const active = list.find((e) => e.id === wanted) ?? list[list.length - 1];
    const wedding = await api.loadWedding(active?.id);
    if (!wedding) {
      // Signed in, nothing saved yet: onboarding will create it, or they're joining someone else's.
      planner.hydrate({ weddingId: undefined, onboarded: false });
      await Promise.all([refreshCatalog(allDates(planner)), checkJoining(userId)]);
      return;
    }
    stopWaiting();
    const { id, ...fields } = wedding;
    useEvents.getState().hydrate({ activeId: id });
    // Family first: who's who names the vendor chats, and decides whether the budget shows.
    await refreshFamily(id);
    const budget = await api.loadBudget(id).catch(() => fields.budget);
    planner.hydrate({ ...fields, role: fields.role as typeof planner.role, budget: (budget ?? 'unsure') as typeof planner.budget, weddingId: id, onboarded: true });
    if (useFamily.getState().joining) useFamily.getState().setJoining(undefined);
    const [vendors, shortlist, requests, malas, rates] = await Promise.all([
      api.loadCatalog(allDates(fields)),
      api.loadShortlist(id),
      api.loadRequests(id),
      api.loadMalas(id),
      api.loadRates().catch(() => undefined),
    ]);
    setVendors(vendors);
    if (rates) useRates.setState({ rates: { ...FX, ...rates } });
    const threads = api.toThreads(requests, userId, familyNames());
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

/** The wedding's fields from onboarding, as the database wants them. */
const weddingFields = (): api.WeddingFields => {
  const { kind, subjectName, title, role, brideName, groomName, city, abroad, livesIn, livesCountry, livesCity, plan, celebrations, guests, budget, needs, laganDates } = usePlanner.getState();
  return { kind, subjectName, title, role, brideName, groomName, city, abroad, livesIn, livesCountry, livesCity, plan, celebrations, guests, budget, needs, laganDates };
};

/**
 * Saves the wedding without leaving onboarding, so an invite can go out from the last screen.
 * Finishing onboarding afterwards updates the same wedding.
 */
export async function saveWeddingNow(): Promise<boolean> {
  const planner = usePlanner.getState();
  if (DEMO || planner.weddingId) return true;
  try {
    const id = await api.saveWedding(weddingFields(), undefined, swapCelebrationIds);
    usePlanner.getState().hydrate({ weddingId: id });
    useEvents.getState().hydrate({ activeId: id });
    const userId = useSession.getState().userId;
    if (userId) useFamily.getState().hydrate({ myId: userId });
    await refreshFamily(id);
    return true;
  } catch (err) {
    toast(err);
    return false;
  }
}

/** The end of onboarding: save the wedding, then load everything around it. */
export async function completeOnboarding(): Promise<boolean> {
  const planner = usePlanner.getState();
  if (DEMO) {
    seedDemoActivity();
    planner.finishOnboarding();
    rememberDemoEvent();
    return true;
  }
  try {
    const { weddingId } = planner;
    const id = await api.saveWedding(weddingFields(), weddingId, swapCelebrationIds);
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
    useSession.setState({ status: 'signedOut', userId: undefined, email: undefined });
    // A session that ended (signed out elsewhere, or expired) takes this couple's data with it.
    if (usePlanner.getState().weddingId) usePlanner.getState().signOut();
    useFamily.getState().reset();
    useEvents.getState().reset();
    stopWaiting();
    // Browsing doesn't need an account: the published catalogue is public.
    void refreshCatalog(allDates());
    return;
  }
  useSession.setState({ status: 'signedIn', userId: session.user.id, email: session.user.email ?? undefined });
  if (before.userId !== session.user.id) loadEverything();
}

/** Start watching the session. Call once, from the root layout; returns the way to stop. */
export function startSession(): () => void {
  if (DEMO) return () => {};
  supabase.auth.getSession().then(({ data }) => onSession(data.session));
  const { data } = supabase.auth.onAuthStateChange((_event, session) => onSession(session));
  // New dates (lagan, or a celebration's) mean new availability to load.
  const unsubscribe = usePlanner.subscribe((s, prev) => {
    if ((s.laganDates !== prev.laganDates || s.celebrations !== prev.celebrations) && useSession.getState().status !== 'loading') {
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

/**
 * Open another of this person's plans. Everything on screen reads the planner, so swapping what
 * the planner holds is the whole of switching: Home, Discover, the mala and the chats follow.
 */
export async function openEvent(id: string) {
  const current = useEvents.getState().activeId;
  if (id === current) return;
  if (DEMO) {
    if (current) snapshotPlanner(current);
    if (restorePlanner(id)) {
      useEvents.getState().hydrate({ activeId: id });
      useFamily.getState().reset();
    }
    return;
  }
  useEvents.getState().hydrate({ activeId: id });
  await loadEverything();
}

/**
 * Begin a second ceremony. The planner is emptied for the new one and onboarding fills it in;
 * saving at the end writes a new row rather than touching the plan they already had.
 */
export function startAnother(kind: EventKind) {
  const { activeId: current, pendingFrom } = useEvents.getState();
  // Only snapshot a plan the planner still holds. Partway through choosing a second ceremony it
  // doesn't: beginAnother already put that plan away, and re-snapshotting would save it as
  // unfinished and strand them in onboarding when they back out.
  if (DEMO && current && !pendingFrom) snapshotPlanner(current);
  // Remember where to come back to, unless we're already partway through choosing.
  const back = pendingFrom ?? current;
  const spec = getEvent(kind);
  usePlanner.getState().startEvent(kind, spec.needs, spec.guests);
  if (DEMO) {
    const id = newEventId();
    useEvents.setState((s) => ({ events: [...s.events, summaryOfPlanner(id)], activeId: id, pendingFrom: back }));
  } else {
    useEvents.getState().hydrate({ activeId: undefined, pendingFrom: back });
  }
  useFamily.getState().reset();
}

/**
 * "Start another", before a ceremony is chosen. The app's own screens are only mounted once a
 * plan is finished, so the planner has to step out of the app before the picker can open at all.
 */
export function beginAnother() {
  const current = useEvents.getState().activeId;
  if (DEMO && current) snapshotPlanner(current);
  useEvents.getState().hydrate({ pendingFrom: current });
  usePlanner.setState({ onboarded: false, pickedKind: undefined });
  // Leaving the app remounts the onboarding stack at Welcome, so the move to the picker waits a
  // frame. Welcome sends a pending plan on anyway, in case this lands first.
  setTimeout(() => router.replace('/onboarding/what'), 0);
}

/**
 * Backing out of a second ceremony before it's saved. Without this, starting one and changing
 * your mind leaves you in onboarding with no way back to the plan you already had, because the
 * app's screens are only mounted once a plan is finished.
 */
export function cancelNewEvent(): boolean {
  // Only ever drops a plan that hasn't been finished.
  if (usePlanner.getState().onboarded) return false;
  const { activeId, pendingFrom, events } = useEvents.getState();
  if (!pendingFrom || !events.some((e) => e.id === pendingFrom)) return false;
  // A row was made for the ceremony they were setting up; it goes with it.
  const drop = activeId && activeId !== pendingFrom ? activeId : undefined;
  useEvents.setState((s) => ({
    events: drop ? s.events.filter((e) => e.id !== drop) : s.events,
    snapshots: drop ? Object.fromEntries(Object.entries(s.snapshots).filter(([id]) => id !== drop)) : s.snapshots,
    activeId: pendingFrom,
    pendingFrom: undefined,
  }));
  if (DEMO) return restorePlanner(pendingFrom) && (useFamily.getState().reset(), true);
  void loadEverything();
  return true;
}

/** After asking to join someone's plan: listen for their answer (see checkJoining). */
export function waitToBeLetIn() {
  const userId = useSession.getState().userId;
  if (!DEMO && userId) waitForAnswer(userId);
}
