/**
 * Every call the couple app makes to the database, typed from the migrations. Screens don't call
 * this directly: data/sync.ts loads it into the stores after sign-in and the store's actions write
 * through it. Each function throws on failure, with a message a couple can read.
 */
import { toCelebrations, toThreads, toVendor, type CelebrationRow, type RequestRow, type VendorRow } from '@/data/mappers';
import type { CategoryId, Vendor } from '@/data/vendors';
import { fromKey, toAD, type DateKey } from '@/lib/bs-calendar';
import type { Celebration, Plan } from '@/store/planner';
import { fetch as streamingFetch } from 'expo/fetch';

import { supabase, SUPABASE_KEY, SUPABASE_URL } from '@/lib/supabase';

/** Turns a Supabase error into something worth showing, and stops the caller. */
function check<T>(result: { data: T; error: { message: string; code?: string } | null }): T {
  if (result.error) {
    const m = result.error.message;
    // The database's own refusals are written for people already (see the integrity migration).
    if (/^(That|This|Only|Ask|A quote|The vendor|Slow down|Nothing|Say |Sign in|Approve|You|Admins)/.test(m)) throw new Error(m);
    if (/network|fetch|Failed to/i.test(m)) throw new Error('No connection. Check your internet and try again.');
    if (/JWT|session|auth/i.test(m)) throw new Error('You’ve been signed out. Sign in again to carry on.');
    throw new Error('Something went wrong. Please try again.');
  }
  return result.data;
}

/** check(), for queries that must return something (single(), or a list). */
function must<T>(result: { data: T; error: { message: string; code?: string } | null }): NonNullable<T> {
  const data = check(result);
  if (data === null || data === undefined) throw new Error('Something went wrong. Please try again.');
  return data as NonNullable<T>;
}

export const me = async () => (await supabase.auth.getUser()).data.user?.id;

// ============================================================================================
// Vendors
// ============================================================================================

const VENDOR_COLUMNS =
  'id, slug, name, category, area, place, kind, capacity, about, film, verified_in, reply_minutes, ' +
  'country, currency, reach, ships_abroad, languages, rating, review_count, ' +
  'vendor_packages(id, name, price, unit, includes, popular, sort), ' +
  'vendor_prices(label, amount, unit, sort), ' +
  'vendor_photos(storage_path, sort), ' +
  'vendor_availability(date_bs, status)';

export const photoUrl = (path: string) => supabase.storage.from('vendor-photos').getPublicUrl(path).data.publicUrl;

/** Rupees per unit of each currency, as the team last set them. */
export async function loadRates(): Promise<Record<string, number>> {
  const rows = check(await supabase.from('fx_rates').select('currency, npr'));
  return Object.fromEntries((rows ?? []).map((r) => [r.currency, Number(r.npr)]));
}

/** Every published vendor, with what they've said about the couple's dates (lagan and celebrations). */
/** Every published vendor, a page at a time: the server hands back 1,000 rows at most per request. */
export async function loadCatalog(dates: DateKey[]): Promise<Vendor[]> {
  const PAGE = 1000;
  const rows: VendorRow[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from('vendors').select(VENDOR_COLUMNS).eq('published', true).order('id').range(from, from + PAGE - 1);
    q = dates.length ? q.in('vendor_availability.date_bs', dates) : q.limit(0, { foreignTable: 'vendor_availability' });
    const page = check(await q) as unknown as VendorRow[];
    rows.push(...page);
    if (page.length < PAGE) break;
  }
  return rows.map((row) => toVendor(row, photoUrl));
}

/** One vendor, e.g. opened from a link before the catalog has loaded. */
export async function loadVendor(id: string, dates: DateKey[]): Promise<Vendor | undefined> {
  let q = supabase.from('vendors').select(VENDOR_COLUMNS).eq('id', id);
  if (dates.length) q = q.in('vendor_availability.date_bs', dates);
  const row = check(await q.maybeSingle()) as unknown as VendorRow | null;
  return row ? toVendor(row, photoUrl) : undefined;
}

// ============================================================================================
// The wedding
// ============================================================================================

export type WeddingFields = {
  role: string; brideName: string; groomName: string; city: string; abroad: boolean; livesIn: string;
  livesCountry: string; livesCity: string; plan: Plan; celebrations: Celebration[];
  guests: number; budget: string; needs: CategoryId[]; laganDates: DateKey[];
};

export const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
const isoDate = (k: DateKey) => {
  const d = toAD(fromKey(k));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** The couple's wedding (theirs, or one they were added to), or undefined if they haven't made one. */
export async function loadWedding(): Promise<(WeddingFields & { id: string }) | undefined> {
  const w = check(await supabase.from('weddings').select('*, lagan_dates(date_bs), celebrations(id, kind, country, city, date_bs, guests, sort)').order('created_at').limit(1).maybeSingle());
  if (!w) return undefined;
  const celebrations = toCelebrations((w.celebrations ?? []) as CelebrationRow[]);
  return {
    id: w.id,
    role: w.planner_role,
    brideName: w.bride_name ?? '',
    groomName: w.groom_name ?? '',
    city: w.city,
    abroad: w.abroad,
    livesIn: w.lives_in ?? '',
    livesCountry: w.lives_country ?? (w.abroad ? 'US' : 'NP'),
    livesCity: w.lives_city ?? '',
    plan: (w.plan ?? 'nepal') as Plan,
    // A wedding saved before celebrations existed is one wedding at home.
    celebrations: celebrations.length ? celebrations : [{ id: `home-${w.id}`, kind: 'wedding', country: 'NP', city: w.city }],
    guests: w.guests,
    budget: w.budget,
    needs: w.needs as CategoryId[],
    laganDates: (w.lagan_dates ?? []).map((d: { date_bs: string }) => d.date_bs).sort(),
  };
}

/**
 * Creates the wedding the first time, updates it after; the lagan dates are replaced wholesale.
 * New celebrations get their database ids, handed to `onIds` (app id → database id).
 */
export async function saveWedding(fields: WeddingFields, weddingId?: string, onIds?: (ids: Record<string, string>) => void): Promise<string> {
  const owner = await me();
  if (!owner) throw new Error('Sign in first.');
  const row = {
    owner_id: owner, planner_role: fields.role, bride_name: fields.brideName || null, groom_name: fields.groomName || null,
    city: fields.city, abroad: fields.abroad, lives_in: fields.livesIn || null, guests: fields.guests, budget: fields.budget,
    needs: fields.needs, plan: fields.plan, lives_country: fields.livesCountry || null, lives_city: fields.livesCity || null,
  };
  const id = weddingId
    ? must(await supabase.from('weddings').update(row).eq('id', weddingId).select('id').single()).id
    : must(await supabase.from('weddings').insert(row).select('id').single()).id;
  await saveLaganDates(id, fields.laganDates);
  const ids = await saveCelebrations(id, fields.celebrations);
  if (Object.keys(ids).length) onIds?.(ids);
  return id;
}

/** Celebrations are kept by id (requests point at them); ones the couple removed are deleted. */
export async function saveCelebrations(weddingId: string, list: Celebration[]): Promise<Record<string, string>> {
  const keep = list.map((c) => c.id).filter(isUuid);
  let del = supabase.from('celebrations').delete().eq('wedding_id', weddingId);
  if (keep.length) del = del.not('id', 'in', `(${keep.join(',')})`);
  check(await del);
  const ids: Record<string, string> = {};
  for (const [sort, c] of list.entries()) {
    const row = {
      wedding_id: weddingId, kind: c.kind, country: c.country, city: c.city,
      date_bs: c.dateKey ?? null, date_ad: c.dateKey ? isoDate(c.dateKey) : null, guests: c.guests ?? null, sort,
    };
    if (isUuid(c.id)) check(await supabase.from('celebrations').update(row).eq('id', c.id));
    else ids[c.id] = must(await supabase.from('celebrations').insert(row).select('id').single()).id;
  }
  return ids;
}

export async function saveLaganDates(weddingId: string, dates: DateKey[]) {
  const { toAD, fromKey } = await import('@/lib/bs-calendar');
  const iso = (k: DateKey) => {
    const d = toAD(fromKey(k));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  check(await supabase.from('lagan_dates').delete().eq('wedding_id', weddingId).not('date_bs', 'in', `(${dates.map((d) => `"${d}"`).join(',') || '""'})`));
  if (dates.length) {
    check(await supabase.from('lagan_dates').upsert(dates.map((d) => ({ wedding_id: weddingId, date_bs: d, date_ad: iso(d) })), { onConflict: 'wedding_id,date_bs' }));
  }
}

// ============================================================================================
// Shortlist
// ============================================================================================

export async function loadShortlist(weddingId: string): Promise<string[]> {
  const rows = must(await supabase.from('shortlist').select('vendor_id').eq('wedding_id', weddingId).order('created_at'));
  return rows.map((r) => r.vendor_id);
}
export async function setShortlisted(weddingId: string, vendorId: string, on: boolean) {
  if (on) check(await supabase.from('shortlist').upsert({ wedding_id: weddingId, vendor_id: vendorId }, { onConflict: 'wedding_id,vendor_id' }));
  else check(await supabase.from('shortlist').delete().eq('wedding_id', weddingId).eq('vendor_id', vendorId));
}

// ============================================================================================
// Requests, chats, holds, bookings
// ============================================================================================

export { toThreads };

export async function loadRequests(weddingId: string): Promise<RequestRow[]> {
  return check(await supabase.from('requests').select('*, messages(id, sender_id, body, created_at, read_at)').eq('wedding_id', weddingId)) as RequestRow[];
}

/** One request per vendor, each opening with the couple's message. Returns vendor id → request id. */
export async function sendRequests(args: {
  weddingId: string; dateKey: DateKey; vendorIds: string[]; guests: number; source: string; message: string; packageId?: string; malaId?: string;
}): Promise<Record<string, string>> {
  const myId = await me();
  if (!myId) throw new Error('Sign in first.');
  const out: Record<string, string> = {};
  for (const vendorId of args.vendorIds) {
    // Asking the same vendor about the same date again reopens that conversation.
    const existing = check(await supabase.from('requests').select('id').eq('wedding_id', args.weddingId).eq('vendor_id', vendorId).eq('date_bs', args.dateKey).maybeSingle());
    const id = existing?.id ?? must(await supabase.from('requests').insert({
      wedding_id: args.weddingId, vendor_id: vendorId, date_bs: args.dateKey, guests: args.guests, source: args.source,
      package_id: args.packageId ?? null, mala_id: args.malaId ?? null,
    }).select('id').single()).id;
    check(await supabase.from('messages').insert({ request_id: id, sender_id: myId, body: args.message }));
    out[vendorId] = id;
  }
  return out;
}

export async function sendMessage(requestId: string, text: string) {
  const myId = await me();
  if (!myId) throw new Error('Sign in first.');
  check(await supabase.from('messages').insert({ request_id: requestId, sender_id: myId, body: text }));
}

/** Everything the vendor sent in this conversation, read now. */
export async function markRead(requestId: string) {
  const myId = await me();
  if (!myId) return;
  check(await supabase.from('messages').update({ read_at: new Date().toISOString() }).eq('request_id', requestId).neq('sender_id', myId).is('read_at', null));
}

export const confirmBooking = async (requestId: string) => check(await supabase.rpc('confirm_booking', { p_request: requestId }));
export const cancelRequest = async (requestId: string) => check(await supabase.rpc('cancel_request', { p_request: requestId }));
export const setVisit = async (requestId: string, at: Date | null) =>
  check(await supabase.rpc('set_visit', { p_request: requestId, p_at: at ? at.toISOString() : (null as unknown as string) }));

// ============================================================================================
// Mala
// ============================================================================================

export type MalaItem = { category: CategoryId; vendor_id: string; vendor_name: string; package_id: string | null; package_name: string | null; amount: number; currency?: string; detail: string; why?: string };
export type MalaReply = {
  mala: { title: string; date_bs: string; items: MalaItem[]; total: number; currency?: string; reply: string; notes: string[]; follow_ups: string[]; source: 'model' | 'fallback' };
  mala_id: string | null;
};

/** What Mala lets the app know while she works: who's free, then her words as she writes them. */
export type MalaProgress = { vendors?: number; reply?: string };

const MALA_DOWN = 'Mala couldn’t answer just now. Try again in a moment.';

/**
 * Ask the Mala function. History is the last few turns, so "try Falgun 20 instead" makes sense.
 * With `onProgress` the answer streams: the app hears how many vendors are free, then her reply
 * as it's written, then the mala.
 */
export async function askMala(
  args: { weddingId: string; celebrationId?: string; prompt: string; dateKey?: DateKey; history: { role: 'user' | 'assistant'; content: string }[] },
  onProgress?: (p: MalaProgress) => void,
): Promise<MalaReply> {
  const body = { wedding_id: args.weddingId, celebration_id: isUuid(args.celebrationId ?? '') ? args.celebrationId : undefined, prompt: args.prompt, date_bs: args.dateKey, history: args.history };
  if (onProgress) return askMalaStreaming(body, onProgress);
  const { data, error } = await supabase.functions.invoke<MalaReply>('mala', { body });
  if (error || !data) {
    let message = MALA_DOWN;
    try {
      const reply = await (error as { context?: Response })?.context?.json?.();
      if (reply?.error) message = reply.error;
    } catch {}
    throw new Error(message);
  }
  return data;
}

async function askMalaStreaming(body: object, onProgress: (p: MalaProgress) => void): Promise<MalaReply> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('Sign in first');
  const res = await streamingFetch(`${SUPABASE_URL}/functions/v1/mala`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session.access_token}`, apikey: SUPABASE_KEY },
    body: JSON.stringify({ ...body, stream: true }),
  });
  if (!res.ok) {
    const reply = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(reply?.error ?? MALA_DOWN);
  }
  // A Mala function from before streaming answers in one piece.
  if (!(res.headers.get('content-type') ?? '').includes('ndjson') || !res.body) return (await res.json()) as MalaReply;

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (value) buffer += decoder.decode(value, { stream: !done });
    let end;
    while ((end = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, end).trim();
      buffer = buffer.slice(end + 1);
      if (!line) continue;
      const event = JSON.parse(line) as { type: string; vendors?: number; text?: string; error?: string } & MalaReply;
      if (event.type === 'found') onProgress({ vendors: event.vendors });
      else if (event.type === 'reply') onProgress({ reply: event.text });
      else if (event.type === 'done') return event;
      else if (event.type === 'error') throw new Error(event.error ?? MALA_DOWN);
    }
    if (done) break;
  }
  throw new Error(MALA_DOWN);
}

// ============================================================================================
// Paying the advance (the pay function talks to Khalti and eSewa)
// ============================================================================================

export type Wallet = 'khalti' | 'esewa';
export type AdvanceInfo = { advance: number; currency: string; paidAt: string | null; paidWith: string | null; payable: boolean };

async function functionError(error: unknown, fallback: string): Promise<string> {
  try {
    const body = await (error as { context?: Response })?.context?.json?.();
    if (body?.error) return body.error;
  } catch {}
  return fallback;
}

/** The booking's advance, and whether it's paid. Null when nothing is booked. */
export async function bookingPayment(requestId: string): Promise<AdvanceInfo | null> {
  const rows = check(await supabase.rpc('booking_payment', { p_request: requestId }));
  const r = rows?.[0];
  return r ? { advance: r.advance ?? 0, currency: r.currency ?? 'NPR', paidAt: r.paid_at, paidWith: r.paid_with, payable: Boolean(r.payable) } : null;
}

/** Which wallets are switched on, and whether it's test money. */
export async function paymentOptions(): Promise<{ mode: 'off' | 'test' | 'live'; providers: Wallet[] }> {
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/pay/options`, { headers: { apikey: SUPABASE_KEY } });
    if (res.ok) return (await res.json()) as { mode: 'off' | 'test' | 'live'; providers: Wallet[] };
  } catch {}
  return { mode: 'off', providers: [] };
}

/** Starts paying the advance: returns the wallet's page to open. */
export async function startPayment(requestId: string, provider: Wallet): Promise<{ payment_id: string; url: string; test: boolean }> {
  const { data, error } = await supabase.functions.invoke<{ payment_id: string; url: string; test: boolean }>('pay', { body: { request_id: requestId, provider } });
  if (error || !data) throw new Error(await functionError(error, 'Couldn’t reach the wallet. Try again in a moment.'));
  return data;
}

/** After the wallet's page closes: what the wallet itself says happened. */
export async function checkPayment(paymentId: string): Promise<'completed' | 'pending' | 'failed' | 'refunded' | 'initiated'> {
  const { data, error } = await supabase.functions.invoke<{ status: 'completed' | 'pending' | 'failed' | 'refunded' | 'initiated' }>('pay/check', { body: { payment_id: paymentId } });
  if (error || !data) throw new Error(await functionError(error, 'Couldn’t check the payment. It will show here once the wallet confirms.'));
  return data.status;
}

export async function loadMalas(weddingId: string) {
  return check(await supabase.from('malas').select('id, title, date_bs, vendor_ids, status, created_at, prompt, total, items').eq('wedding_id', weddingId).order('created_at', { ascending: false }).limit(50));
}
export const setMalaStatus = async (id: string, status: 'draft' | 'saved' | 'sent') => check(await supabase.from('malas').update({ status }).eq('id', id));
/** A mala changed on the phone (a vendor swapped, saved, sent), so it reads the same everywhere. */
export const saveMala = async (id: string, m: { title: string; date_bs: string; vendor_ids: string[]; status: 'draft' | 'saved' | 'sent'; total?: number }) =>
  check(await supabase.from('malas').update(m).eq('id', id));

// ============================================================================================
// Notifications, devices, the account
// ============================================================================================

export async function registerDevice(token: string, platform: 'ios' | 'android' | 'web') {
  const myId = await me();
  if (!myId) return;
  check(await supabase.from('devices').upsert({ token, user_id: myId, platform, app: 'couple', last_seen: new Date().toISOString() }, { onConflict: 'token' }));
}

export const loadNotifications = async () =>
  check(await supabase.from('notifications').select('id, kind, title, body, data, created_at, read_at').order('created_at', { ascending: false }).limit(50));
export const markNotificationRead = async (id: string) =>
  check(await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id));

/** Which notifications reach the lock screen. The database reads these when it writes one. */
export async function saveNotify(prefs: { replies: boolean; mala: boolean; saait: boolean }) {
  const myId = await me();
  if (!myId) return;
  check(await supabase.from('profiles').update({ notify_replies: prefs.replies, notify_mala: prefs.mala, notify_saait: prefs.saait }).eq('id', myId));
}

/** Deletes the account and everything in it, then signs out. */
export async function deleteAccount() {
  check(await supabase.rpc('delete_my_account'));
  await supabase.auth.signOut().catch(() => undefined);
}

export const signOut = () => supabase.auth.signOut();

// ============================================================================================
// Reviews: the couple on a booking, once the day has passed
// ============================================================================================

export type VendorReview = { id: string; authorName: string; weddingMonth: string | null; rating: number; body: string | null; reply: string | null };

/** What couples said about a vendor, newest first. */
export async function loadVendorReviews(vendorId: string, limit = 5): Promise<VendorReview[]> {
  const rows = check(await supabase.from('reviews')
    .select('id, author_name, wedding_month, rating, body, reply')
    .eq('vendor_id', vendorId).eq('hidden', false).order('created_at', { ascending: false }).limit(limit)) ?? [];
  return rows.map((r) => ({ id: r.id, authorName: r.author_name, weddingMonth: r.wedding_month, rating: r.rating, body: r.body, reply: r.reply }));
}

/** The couple's own reviews, by request: which bookings they've reviewed, and how. */
export async function loadMyReviews(requestIds: string[]): Promise<Record<string, number>> {
  if (!requestIds.length) return {};
  const rows = check(await supabase.from('reviews').select('request_id, rating').in('request_id', requestIds)) ?? [];
  return Object.fromEntries(rows.map((r) => [r.request_id, r.rating]));
}

export const leaveReview = async (requestId: string, rating: number, body: string) =>
  check(await supabase.rpc('leave_review', { p_request: requestId, p_rating: rating, p_body: body || undefined }));

/** The profile, made now if sign-up couldn't make it (G2). */
export const ensureProfile = async () => check(await supabase.rpc('ensure_my_profile'));

/** A note, a message or a call-back request, into the team's queue. */
export const sendFeedback = async (kind: 'note' | 'chat' | 'call', body?: string) =>
  check(await supabase.from('feedback').insert({ app: 'couple', kind, body: body || null }));
