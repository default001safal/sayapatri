/**
 * Keeps the vendor app in step with the database: watches the session, loads the business and its
 * requests after sign-in, and listens for anything that changes them (a new request, a couple's
 * message, a booking, the review's answer) — re-reading each time, so the app can't drift from
 * what's stored. Demo mode has no session and nothing to sync.
 */
import type { RealtimeChannel, Session } from '@supabase/supabase-js';
import { create } from 'zustand';

import * as api from '@/data/api';
import { rememberTester } from '@/lib/preview';
import { DEMO } from '@/lib/mode';
import { track } from '@/lib/track';
import { registerForPush } from '@/lib/push';
import { supabase } from '@/lib/supabase';
import { useBusiness } from '@/store/business';

type SessionState = { status: 'loading' | 'signedOut' | 'signedIn'; userId?: string; role?: string; email?: string };

/** Whether anyone is signed in. Demo mode is always "signed in". */
export const useSession = create<SessionState>(() => ({ status: DEMO ? 'signedIn' : 'loading' }));

let channel: RealtimeChannel | undefined;
let loading: Promise<void> | undefined;
let refreshTimer: ReturnType<typeof setTimeout> | undefined;

const toast = (err: unknown) =>
  useBusiness.getState().showToast({ text: err instanceof Error ? err.message : 'Something went wrong.', icon: 'information-circle' });

/** Re-reads the business: requests, the calendar they shape, and where verification stands. */
async function refresh() {
  const userId = useSession.getState().userId;
  if (!userId) return;
  try {
    const [requests, { vendor }, asks] = await Promise.all([api.loadRequests(userId), api.loadBusiness(userId), api.loadAsks().catch(() => [])]);
    if (!vendor) return;
    const b = api.toBusiness(vendor, requests);
    // Only what others can change: the vendor's own edits are already here.
    useBusiness.getState().hydrate({ requests, asks, calendar: b.calendar, verification: b.verification });
  } catch (err) {
    toast(err);
  }
}
const refreshSoon = () => {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(refresh, 300);
};

function listen(vendorId: string, userId: string) {
  channel?.unsubscribe();
  channel = supabase
    .channel(`vendor-${vendorId}`)
    // Row level security decides what reaches us: only this vendor's requests and messages.
    .on('postgres_changes', { event: '*', schema: 'public', table: 'requests', filter: `vendor_id=eq.${vendorId}` }, refreshSoon)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
      if ((payload.new as { sender_id?: string }).sender_id !== userId) refreshSoon();
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, (payload) => {
      const n = payload.new as { title: string; kind: string };
      if (n.kind !== 'message') useBusiness.getState().showToast({ text: n.title, icon: 'notification-01' });
      if (n.kind === 'verification') refreshSoon();
    })
    .subscribe();
}

/**
 * Everything for a signed-in vendor. A returning vendor gets their business back; a new one
 * (nothing saved yet) carries on with onboarding. Safe to call twice; the second waits.
 */
export function loadEverything(): Promise<void> {
  if (DEMO) return Promise.resolve();
  loading ??= (async () => {
    const userId = useSession.getState().userId;
    if (!userId) return;
    const { profile, vendor } = await api.loadBusiness(userId);
    const b = useBusiness.getState();
    const notify = profile ? { requests: profile.notify_replies, reminders: profile.notify_saait } : b.notify;
    const owner = profile?.full_name || b.owner;
    if (!vendor) {
      b.hydrate({ vendorId: undefined, onboarded: false, owner, notify });
      return;
    }
    const requests = await api.loadRequests(userId);
    // Families who asked for them before they were here. An older database has no asks yet.
    const asks = await api.loadAsks().catch(() => []);
    const { vendorId, ...rest } = api.toBusiness(vendor, requests);
    b.hydrate({ ...rest, vendorId, requests, asks, owner, notify, onboarded: true });
    listen(vendorId, userId);
    registerForPush().catch(() => undefined);
  })()
    .catch(toast)
    .finally(() => {
      loading = undefined;
    });
  return loading;
}

/**
 * The end of onboarding: make the business from what the vendor told us, save their work for
 * review, and load everything around it. If they've already made one, it's theirs again.
 */
export async function completeOnboarding(submit: boolean): Promise<boolean> {
  if (DEMO) {
    useBusiness.getState().finishOnboarding();
    return true;
  }
  try {
    // Signing in already started a load; wait for it, so we know whether they have a business.
    await loadEverything();
    if (useBusiness.getState().vendorId) return true;
    const b = useBusiness.getState();
    // Before Magh 1, only testers can list: tell the server this account has the preview code.
    await rememberTester().catch(() => undefined);
    const vendorId = await api.saveBusiness(b);
    if (b.owner.trim()) await api.saveOwner(b.owner);
    // Pre-enrolled on the website? Their ceremonies, capacity and other trades come across.
    await api.applyBlueprint(vendorId, b).catch(() => undefined);
    // What they gathered before signing in: packages, prices, photos, verification.
    await Promise.all(b.packages.map((p, i) => api.savePackage(vendorId, p, i)));
    await Promise.all(b.prices.map((p, i) => api.savePrice(vendorId, p, i)));
    for (const [i, uri] of b.photos.entries()) await api.uploadPhoto(vendorId, uri, i).catch(() => undefined);
    await api.saveVerification(vendorId, b.verification, submit);
    track('business_saved', { category: b.category, abroad: b.country !== 'NP' });
    if (submit) track('verification_sent');
    await loadEverything();
    return Boolean(useBusiness.getState().vendorId);
  } catch (err) {
    toast(err);
    return false;
  }
}

/**
 * Claims a listing Sayapatri added, with the code they were sent, and loads it. 'nomatch' when the
 * code doesn't fit any listing; anything else the database refuses is said in a toast.
 */
export async function claimListing(code: string): Promise<'ok' | 'nomatch' | 'error'> {
  if (DEMO) {
    useBusiness.getState().finishOnboarding();
    useBusiness.getState().showToast({ text: 'Your listing is yours. Check it, add photos, then send it for review.', icon: 'checkmark-badge-01' });
    return 'ok';
  }
  try {
    await loadEverything();   // the load that signing in started, so this one isn't skipped
    // Six letters: a teammate's code from the owner. Eight: a listing we added.
    const team = code.replace(/[^A-Za-z0-9]/g, '').length === 6;
    const id = team ? await api.joinTeam(code.replace(/[^A-Za-z0-9]/g, '')) : await api.claimVendor(code);
    if (!id) return 'nomatch';
    await loadEverything();
    const b = useBusiness.getState();
    if (!b.vendorId) return 'error';
    track(team ? 'team_joined' : 'listing_claimed');
    b.showToast({
      text: team ? `You’re on the team at ${b.name}. Requests come to you too.` : `${b.name} is yours. Check it, add photos, then send it for review.`,
      icon: 'checkmark-badge-01',
    });
    return 'ok';
  } catch (err) {
    toast(err);
    return 'error';
  }
}

/** For "I already have an account": whether this number has a business to come back to. */
export async function hasBusiness(): Promise<boolean> {
  if (DEMO) return true;
  await loadEverything();
  return Boolean(useBusiness.getState().vendorId);
}

function onSession(session: Session | null) {
  const before = useSession.getState();
  if (!session) {
    channel?.unsubscribe();
    channel = undefined;
    useSession.setState({ status: 'signedOut', userId: undefined, role: undefined, email: undefined });
    // A session that ended (signed out elsewhere, or expired) takes this business with it.
    if (useBusiness.getState().vendorId) useBusiness.getState().signOut();
    return;
  }
  if (before.userId === session.user.id) {
    useSession.setState({ status: 'signedIn' });
    return;
  }
  // The role decides whether the review screen is offered; wait for it before showing the app.
  api.myRole(session.user.id)
    .catch(() => undefined)
    .then((role) => {
      useSession.setState({ status: 'signedIn', userId: session.user.id, role: role ?? undefined, email: session.user.email ?? undefined });
      loadEverything();
    });
}

/** Start watching the session. Call once, from the root layout; returns the way to stop. */
export function startSession(): () => void {
  if (DEMO) return () => {};
  supabase.auth.getSession().then(({ data }) => onSession(data.session));
  const { data } = supabase.auth.onAuthStateChange((_event, session) => onSession(session));
  return () => {
    data.subscription.unsubscribe();
    channel?.unsubscribe();
  };
}
