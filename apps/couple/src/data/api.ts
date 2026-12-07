/**
 * Every call the couple app makes to the database, typed from the migrations. Screens don't call
 * this directly: data/sync.ts loads it into the stores after sign-in and the store's actions write
 * through it. Each function throws on failure, with a message a couple can read.
 */
import { toCelebrations, toThreads, toVendor, type CelebrationRow, type RequestRow, type VendorRow } from '@/data/mappers';
import type { EventKind } from '@/data/events';
import type { CategoryId, Vendor } from '@/data/vendors';
import { fromKey, toAD, type DateKey } from '@/lib/bs-calendar';
import type { Celebration, Plan } from '@/store/planner';
import { fetch as streamingFetch } from 'expo/fetch';

import { supabase, SUPABASE_KEY, SUPABASE_URL } from '@/lib/supabase';
import type { Database, Json } from '@/lib/database.types';

/** Turns a Supabase error into something worth showing, and stops the caller. */
function check<T>(result: { data: T; error: { message: string; code?: string } | null }): T {
  if (result.error) {
    const m = result.error.message;
    // The database's own refusals are written for people already (see the integrity migration).
    if (/^(That|This|Only|Ask|A quote|The vendor|Slow down|Nothing|Say |Sign in|Approve|You|Admins|Someone|Who is|Nobody|Not |They|The couple|A vote|Write|Which|Pick|Cancel)/.test(m)) throw new Error(m);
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
  'country, currency, reach, ships_abroad, languages, rating, review_count, claimed, asks, ' +
  'vendor_packages(id, name, price, unit, includes, popular, sort), ' +
  'vendor_prices(label, amount, unit, sort), ' +
  'vendor_photos(storage_path, sort), ' +
  'vendor_availability(date_bs, status), ' +
  'vendor_categories(category), vendor_branches(area, place), vendor_spaces(name, capacity, space_availability(date_bs, status)), ' +
  'calendar_updated_at, vendor_partners!vendor_partners_vendor_id_fkey(partner_id)';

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
    q = dates.length
      ? q.in('vendor_availability.date_bs', dates).in('vendor_spaces.space_availability.date_bs', dates)
      : q.limit(0, { foreignTable: 'vendor_availability' }).limit(0, { foreignTable: 'vendor_spaces.space_availability' });
    const page = check(await q) as unknown as VendorRow[];
    rows.push(...page);
    if (page.length < PAGE) break;
  }
  return rows.map((row) => toVendor(row, photoUrl));
}

/** One vendor, e.g. opened from a link before the catalog has loaded. */
export async function loadVendor(id: string, dates: DateKey[]): Promise<Vendor | undefined> {
  let q = supabase.from('vendors').select(VENDOR_COLUMNS).eq('id', id);
  if (dates.length) q = q.in('vendor_availability.date_bs', dates).in('vendor_spaces.space_availability.date_bs', dates);
  const row = check(await q.maybeSingle()) as unknown as VendorRow | null;
  return row ? toVendor(row, photoUrl) : undefined;
}

// ============================================================================================
// The wedding
// ============================================================================================

export type WeddingFields = {
  /** Which ceremony this plan is for. Weddings have lagan dates; the rest have a saait. */
  kind: EventKind;
  /** Whose it is, when it isn't a wedding: the boy, the baby, the family, the departed. */
  subjectName: string;
  /** What the family calls it, if they renamed it. */
  title: string;
  role: string; brideName: string; groomName: string; city: string; abroad: boolean; livesIn: string;
  livesCountry: string; livesCity: string; plan: Plan; celebrations: Celebration[];
  guests: number; budget: string; needs: CategoryId[]; laganDates: DateKey[];
};

/** Enough of every plan to list them in the switcher without loading each one whole. */
export type EventSummary = {
  id: string;
  kind: EventKind;
  title: string;
  subjectName: string;
  brideName: string;
  groomName: string;
  role: string;
  city: string;
  dates: DateKey[];
  needs: CategoryId[];
  booked: number;
  createdAt: string;
};

type EventRow = {
  id: string; kind: string | null; title: string | null; subject_name: string | null; bride_name: string | null;
  groom_name: string | null; planner_role: string | null; city: string; needs: string[] | null; created_at: string;
  lagan_dates: { date_bs: string }[] | null; requests: { status: string }[] | null;
};

export const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
const isoDate = (k: DateKey) => {
  const d = toAD(fromKey(k));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Every plan this person can see — their own and any they were let into — oldest first, so the
 * switcher and Home can show them all without loading each one whole.
 */
export async function loadEvents(): Promise<EventSummary[]> {
  const rows = check(await supabase
    .from('weddings')
    .select('id, kind, title, subject_name, bride_name, groom_name, planner_role, city, needs, created_at, lagan_dates(date_bs), requests(status)')
    .order('created_at')) as unknown as EventRow[] | null;
  return (rows ?? []).map((w) => ({
    id: w.id,
    kind: (w.kind ?? 'wedding') as EventKind,
    title: w.title ?? '',
    subjectName: w.subject_name ?? '',
    brideName: w.bride_name ?? '',
    groomName: w.groom_name ?? '',
    role: w.planner_role ?? '',
    city: w.city,
    dates: (w.lagan_dates ?? []).map((d) => d.date_bs).sort(),
    needs: (w.needs ?? []) as CategoryId[],
    booked: (w.requests ?? []).filter((r) => r.status === 'booked').length,
    createdAt: w.created_at,
  }));
}

/** One plan, whole. Without an id: the one they started first, which is all a single-plan user has. */
export async function loadWedding(weddingId?: string): Promise<(WeddingFields & { id: string }) | undefined> {
  const q = supabase.from('weddings').select('*, lagan_dates(date_bs), celebrations(id, kind, country, city, date_bs, guests, sort)');
  const w = check(await (weddingId ? q.eq('id', weddingId).maybeSingle() : q.order('created_at').limit(1).maybeSingle()));
  if (!w) return undefined;
  const celebrations = toCelebrations((w.celebrations ?? []) as CelebrationRow[]);
  return {
    id: w.id,
    kind: ((w as { kind?: string }).kind ?? 'wedding') as EventKind,
    subjectName: (w as { subject_name?: string | null }).subject_name ?? '',
    title: (w as { title?: string | null }).title ?? '',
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
    owner_id: owner, kind: fields.kind, subject_name: fields.subjectName || null, title: fields.title || null,
    planner_role: fields.role, bride_name: fields.brideName || null, groom_name: fields.groomName || null,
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

/**
 * "Ask them to join", for a business we listed that hasn't signed up. Not a request: there is
 * nobody to answer one. Returns how many families have now asked, which is the line we take to
 * the business. Asking twice is still one ask.
 */
export const askVendor = async (vendorId: string, weddingId: string, dateKey?: DateKey, guests?: number, note?: string) =>
  check(await supabase.rpc('ask_vendor', {
    p_vendor: vendorId, p_wedding: weddingId,
    p_date: dateKey ?? (null as unknown as string), p_guests: guests ?? (null as unknown as number), p_note: note ?? (null as unknown as string),
  })) as number;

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

// ============================================================================================
// Co-plan: members, invites, joining, the family chat and votes (migration 20261124)
// ============================================================================================

export type Access = 'couple' | 'book' | 'plan' | 'look';
export type Notify = 'all' | 'mine' | 'evening';
export type MemberRow = {
  user_id: string; name: string | null; relation: string | null; side: 'bride' | 'groom' | null; access: Access;
  sees_money: boolean; jobs: CategoryId[]; notify: Notify; joined_at: string;
};
export type InviteRow = {
  id: string; code: string; name: string; relation: string | null; side: 'bride' | 'groom' | null; access: Access; sees_money: boolean;
  phone: string | null; created_at: string; expires_at: string; used_at: string | null; cancelled_at: string | null; created_by: string | null;
};
export type JoinRequestRow = {
  id: string; name: string; phone: string | null; created_at: string; decided_at: string | null; approved: boolean | null; user_id: string;
  /** The invite they used: who it was for and what it lets them do. Only the couple reads it. */
  invite?: { relation: string | null; side: 'bride' | 'groom' | null; access: Access; sees_money: boolean; phone: string | null } | null;
};
export type InvitePreview = {
  result: 'ok' | 'wrong' | 'used' | 'expired' | 'member';
  bride_name: string | null; groom_name: string | null; city: string | null; dates: string[] | null;
  invite_name: string | null; relation: string | null; side: 'bride' | 'groom' | null; access: Access | null; sees_money: boolean | null;
  /** Sent to the number they signed in with: joining is instant. */
  for_me: boolean | null;
};
export type FamilyMessageRow = {
  id: string; author_id: string | null; author_name: string | null; kind: 'text' | 'vendor' | 'vote' | 'activity';
  body: string | null; vendor_id: string | null; vote_id: string | null; created_at: string;
};
export type VoteRow = { id: string; question: string; vendor_id: string | null; ends_at: string; created_by: string | null; created_at: string; family_ballots: { user_id: string; choice: 'yes' | 'unsure' | 'no' }[] };

// The co-plan tables arrive with the migration; until the generated types know them, they're read through this.
const db = supabase as unknown as { from: (t: string) => ReturnType<typeof supabase.from>; rpc: (f: string, a?: object) => ReturnType<typeof supabase.rpc> };

export const loadMembers = async (weddingId: string) =>
  check(await db.from('wedding_members').select('user_id, name, relation, side, access, sees_money, jobs, notify, joined_at').eq('wedding_id', weddingId).order('joined_at')) as unknown as MemberRow[];
export const loadInvites = async (weddingId: string) =>
  check(await db.from('wedding_invites').select('*').eq('wedding_id', weddingId).is('used_at', null).is('cancelled_at', null).order('created_at', { ascending: false })) as unknown as InviteRow[];
export const loadJoinRequests = async (weddingId: string) =>
  check(await db.from('join_requests').select('id, name, phone, created_at, decided_at, approved, user_id, invite:wedding_invites(relation, side, access, sees_money, phone)').eq('wedding_id', weddingId).is('decided_at', null).order('created_at')) as unknown as JoinRequestRow[];
/** The asker's own request, if they're waiting to be let in. */
export const myJoinRequest = async () =>
  (check(await db.from('join_requests').select('id, name, phone, created_at, decided_at, approved, user_id').order('created_at', { ascending: false }).limit(1)) as unknown as JoinRequestRow[])[0];
export const loadFamily = async (weddingId: string) =>
  check(await db.from('family_messages').select('*').eq('wedding_id', weddingId).order('created_at').limit(400)) as unknown as FamilyMessageRow[];
export const loadVotes = async (weddingId: string) =>
  check(await db.from('family_votes').select('*, family_ballots(user_id, choice)').eq('wedding_id', weddingId)) as unknown as VoteRow[];
export const loadBudget = async (weddingId: string) => check(await db.rpc('wedding_budget', { w: weddingId })) as unknown as string | null;

export const createInvite = async (weddingId: string, i: { name: string; relation?: string; side?: string; access: Access; seesMoney: boolean; phone?: string }) =>
  must(await db.rpc('create_invite', {
    p_wedding: weddingId, p_name: i.name, p_relation: i.relation ?? null, p_side: i.side ?? null,
    p_access: i.access, p_sees_money: i.seesMoney, p_phone: i.phone ?? null,
  })) as unknown as InviteRow;
export const resendInvite = async (id: string) => must(await db.rpc('resend_invite', { p_invite: id })) as unknown as InviteRow;
export const cancelInvite = async (id: string) => check(await db.rpc('cancel_invite', { p_invite: id }));
/** What a code opens, without using it. */
export async function previewInvite(code: string): Promise<InvitePreview> {
  const rows = must(await db.rpc('preview_invite', { p_code: code })) as unknown as InvitePreview[];
  return rows[0] ?? ({ result: 'wrong' } as InvitePreview);
}
export async function redeemInvite(code: string): Promise<{ result: 'joined' | 'asked' | 'member' | 'wrong'; wedding: string | null; invite_name: string | null }> {
  const rows = must(await db.rpc('redeem_invite', { p_code: code })) as unknown as { result: 'joined' | 'asked' | 'member' | 'wrong'; wedding: string | null; invite_name: string | null }[];
  return rows[0] ?? { result: 'wrong', wedding: null, invite_name: null };
}
export const decideJoin = async (id: string, approve: boolean) => check(await db.rpc('decide_join', { p_request: id, p_approve: approve }));
export const updateMember = async (weddingId: string, userId: string, p: { access?: Access; seesMoney?: boolean; side?: string; name?: string; jobs?: CategoryId[] }) =>
  check(await db.rpc('update_member', {
    p_wedding: weddingId, p_user: userId, p_access: p.access ?? null, p_sees_money: p.seesMoney ?? null,
    p_side: p.side ?? null, p_name: p.name ?? null, p_jobs: p.jobs ?? null,
  }));
export const removeMember = async (weddingId: string, userId: string) => check(await db.rpc('remove_member', { p_wedding: weddingId, p_user: userId }));
export const leaveWedding = async (weddingId: string) => check(await db.rpc('leave_wedding', { p_wedding: weddingId }));
export const setMyNotify = async (weddingId: string, notify: Notify) => check(await db.rpc('set_my_notify', { p_wedding: weddingId, p_notify: notify }));
export async function sendFamily(weddingId: string, m: { text?: string; vendorId?: string }) {
  const myId = await me();
  if (!myId) throw new Error('Sign in first.');
  return must(await db.from('family_messages').insert({
    wedding_id: weddingId, author_id: myId, kind: m.vendorId ? 'vendor' : 'text', body: m.text ?? null, vendor_id: m.vendorId ?? null,
  }).select('*').single()) as unknown as FamilyMessageRow;
}
export const startVote = async (weddingId: string, question: string, vendorId: string | undefined, hours: number) =>
  must(await db.rpc('start_vote', { p_wedding: weddingId, p_question: question, p_vendor: vendorId ?? null, p_hours: hours }));
export const castVote = async (voteId: string, choice: 'yes' | 'unsure' | 'no') => check(await db.rpc('cast_vote', { p_vote: voteId, p_choice: choice }));

// ============================================================================================
// The gameplan: invitations, replacements, reports, reminders
// ============================================================================================

export type Invitation = {
  slug?: string; title: string; hosts: string; dateKey?: DateKey; dateAd?: string; time: string; venue: string; mapUrl: string;
  schedule: { time: string; what: string }[]; message: string; credits: boolean; published: boolean;
};
export async function loadInvitation(weddingId: string): Promise<Invitation | null> {
  const r = check(await supabase.from('invitations').select('*').eq('wedding_id', weddingId).maybeSingle());
  if (!r) return null;
  return {
    slug: r.slug, title: r.title, hosts: r.hosts ?? '', dateKey: r.date_bs ?? undefined, dateAd: r.date_ad ?? undefined, time: r.time_text ?? '', venue: r.venue ?? '',
    mapUrl: r.map_url ?? '', schedule: Array.isArray(r.schedule) ? (r.schedule as { time: string; what: string }[]) : [], message: r.message ?? '', credits: r.credits, published: r.published,
  };
}
export async function saveInvitation(weddingId: string, i: Invitation): Promise<string> {
  const row = {
    title: i.title.trim() || 'Our ceremony', hosts: i.hosts.trim() || null, date_bs: i.dateKey ?? null, date_ad: i.dateAd ?? null, time_text: i.time.trim() || null,
    venue: i.venue.trim() || null, map_url: /^https:\/\//.test(i.mapUrl.trim()) ? i.mapUrl.trim() : null, schedule: i.schedule.filter((s) => s.what.trim()) as unknown as Json,
    message: i.message.trim() || null, credits: i.credits, published: i.published,
  };
  const existing = check(await supabase.from('invitations').select('id').eq('wedding_id', weddingId).maybeSingle());
  const saved = existing
    ? must(await supabase.from('invitations').update(row).eq('wedding_id', weddingId).select('slug').single())
    : must(await supabase.from('invitations').insert({ wedding_id: weddingId, ...row }).select('slug').single());
  return saved.slug;
}
export type Rsvp = { name: string; guests: number; coming: boolean; note?: string };
export async function loadRsvps(): Promise<Rsvp[]> {
  return (check(await supabase.from('rsvps').select('name, guests, coming, note').order('created_at', { ascending: false })) ?? []).map((r) => ({ name: r.name, guests: r.guests, coming: r.coming, note: r.note ?? undefined }));
}

export type Replacement = { id: string; name: string; category: string; area: string; rating?: number; reviewCount: number; verifiedIn?: string };
export async function replacements(requestId: string): Promise<Replacement[]> {
  return (check(await supabase.rpc('replacements', { p_request: requestId })) ?? []).map((r) => ({
    id: r.id ?? '', name: r.name ?? '', category: r.category ?? '', area: r.area ?? '', rating: r.rating ?? undefined, reviewCount: r.review_count ?? 0, verifiedIn: r.verified_in ?? undefined,
  }));
}
/** "Our vendor dropped out": closes the booking, puts it on record, and returns how many are free instead. */
export async function vendorDroppedOut(requestId: string, note?: string): Promise<number> {
  return must(await supabase.rpc('vendor_dropped_out', { p_request: requestId, p_note: note ?? undefined }));
}
export async function reportVendor(vendorId: string, reason: string, note?: string) {
  check(await supabase.rpc('report_vendor', { p_vendor: vendorId, p_reason: reason, p_note: note ?? undefined }));
}

export type Reminder = { id: string; kind: 'shraddha' | 'birthday' | 'anniversary'; name: string; month: number; day: number };
export async function loadReminders(): Promise<Reminder[]> {
  return (check(await supabase.from('reminders').select('id, kind, name, bs_month, bs_day').order('bs_month')) ?? []).map((r) => ({
    id: r.id, kind: r.kind as Reminder['kind'], name: r.name, month: r.bs_month, day: r.bs_day,
  }));
}
export async function addReminder(r: Omit<Reminder, 'id'>, dates: string[]): Promise<string> {
  return must(await supabase.from('reminders').insert({ kind: r.kind, name: r.name.trim(), bs_month: r.month, bs_day: r.day, dates }).select('id').single()).id;
}
export async function removeReminder(id: string) {
  check(await supabase.from('reminders').delete().eq('id', id));
}

/** Join the opening-day list, saying the city, ceremony and month. Already on it counts. */
export async function joinWaitlist(contact: string, city?: string, ceremony?: string, month?: string): Promise<void> {
  const { error } = await supabase.from('launch_list').insert({
    contact: contact.trim().toLowerCase(), city: city ?? null, app: 'couple',
    ceremony: (ceremony ?? null) as Database['public']['Enums']['event_kind'] | null, month: month ?? null,
  });
  if (error && error.code !== '23505') throw new Error('That didn’t go through. Try again.');
}
