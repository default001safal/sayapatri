/**
 * Every call the vendor app makes to the database, typed from the migrations. Screens don't call
 * this directly: data/sync.ts loads it into the store after sign-in and the store's actions write
 * through it. Each function throws on failure, with a message a vendor can read.
 */
import { quoteToJson, slugFor, toCalendar, toRequest, toVerification, type MessageRow, type MyRequestRow } from '@/data/mappers';
import { fromKey, toAD, type DateKey } from '@/lib/bs-calendar';
import type { Database, Json, TablesInsert } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';
import { planLimitMessage, type Plan } from '@/lib/launch';
import { defaultEvents, type EventKind } from '@/data/events';
import type { CategoryId } from '@/data/categories';
import { currencyFor, type Reach } from '@/data/world';
import type { CoupleRequest, DayState, PriceItem, PriceUnit, Quote, Verification, VendorPackage } from '@/store/business';

function check<T>(result: { data: T; error: { message: string; code?: string } | null }): T {
  if (result.error) {
    const m = result.error.message;
    // The database's own refusals are written for people already (see the integrity migration).
    if (/^(That|This|Only|Ask|A quote|The vendor|Slow down|Nothing|Say |Sign in|Approve|You|Admins)/.test(m)) throw new Error(m);
    const limit = planLimitMessage(m);
    if (limit) throw new Error(limit);
    if (/network|fetch|Failed to/i.test(m)) throw new Error('No connection. Check your internet and try again.');
    if (/JWT|session|auth/i.test(m)) throw new Error('You’ve been signed out. Sign in again to carry on.');
    if (result.error.code === '23505' && /slug/.test(m)) throw new Error('That business name is taken. Try adding your area.');
    throw new Error('Something went wrong. Please try again.');
  }
  return result.data;
}
function must<T>(result: { data: T; error: { message: string; code?: string } | null }): NonNullable<T> {
  const data = check(result);
  if (data === null || data === undefined) throw new Error('Something went wrong. Please try again.');
  return data as NonNullable<T>;
}

export const me = async () => (await supabase.auth.getUser()).data.user?.id;
const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

// ============================================================================================
// The business
// ============================================================================================

export type BusinessFields = {
  name: string; category: CategoryId; area: string; place: string; capacity: number; about: string;
  country: string; currency: string; reach: Reach; shipsAbroad: boolean; languages: string[];
  /** The ceremonies you work. Couples planning anything else won't see you. */
  events: EventKind[];
};

export const photoUrl = (path: string) => supabase.storage.from('vendor-photos').getPublicUrl(path).data.publicUrl;
/** The storage path behind a public photo URL. */
export const photoPath = (url: string) => decodeURIComponent(url.split('/vendor-photos/')[1] ?? '');

/** Everything about the signed-in vendor's business, or undefined if they haven't made one yet. */
export async function loadBusiness(userId: string) {
  // Made at sign-up; made here if sign-up couldn't (G2).
  let profile = check(await supabase.from('profiles').select('full_name, phone, notify_replies, notify_saait').eq('id', userId).maybeSingle());
  if (!profile) {
    const made = check(await supabase.rpc('ensure_my_profile'));
    profile = made ? { full_name: made.full_name, phone: made.phone, notify_replies: made.notify_replies, notify_saait: made.notify_saait } : null;
  }
  // Who owns a listing is private, even to its owner's queries; the database says which is theirs.
  const vendorId = check(await supabase.rpc('my_vendor_id'));
  if (!vendorId) return { profile, vendor: null };
  const vendor = check(
    await supabase
      .from('vendors')
      .select('id, name, category, area, place, capacity, about, verified_in, published, country, currency, reach, ships_abroad, languages, events, rating, review_count, plan, plan_until, founding_no, ' +
        'vendor_packages(id, name, price, unit, includes, popular, sort), vendor_prices(id, label, amount, unit, note, sort), ' +
        'vendor_photos(storage_path, sort), vendor_availability(date_bs, status), vendor_verifications(*)')
      .eq('id', vendorId)
      .maybeSingle(),
  ) as unknown as VendorWorld | null;
  return { profile, vendor };
}

/** Claims a listing Sayapatri added, with the code they sent. Returns its id, or null if the code doesn't match. */
export async function claimVendor(code: string): Promise<string | null> {
  return check(await supabase.rpc('claim_vendor', { p_code: code })) ?? null;
}

type VendorWorld = {
  id: string; name: string; category: CategoryId; area: string; place: string | null; capacity: number | null; about: string | null;
  verified_in: string | null; published: boolean; rating: number | null; review_count: number | null;
  country: string | null; currency: string | null; reach: string | null; ships_abroad: boolean | null; languages: string[] | null;
  events: string[] | null;
  plan: Plan; plan_until: string | null; founding_no: number | null;
  vendor_packages: { id: string; name: string; price: number; unit: string; includes: string[]; popular: boolean; sort: number }[];
  vendor_prices: { id: string; label: string; amount: number; unit: string | null; note: string | null; sort: number }[];
  vendor_photos: { storage_path: string; sort: number }[];
  vendor_availability: { date_bs: string; status: 'free' | 'booked' | 'pending' }[];
  vendor_verifications: Parameters<typeof toVerification>[0] | Parameters<typeof toVerification>[0][];
};

const toUnit = (unit: string | null): PriceUnit => (unit === 'plate' || unit === 'piece' ? unit : 'event');

/** The business as the store holds it. */
export function toBusiness(v: VendorWorld, requests: CoupleRequest[]) {
  const bySort = <T extends { sort: number }>(a: T, b: T) => a.sort - b.sort;
  const photos = [...v.vendor_photos].sort(bySort).map((p) => photoUrl(p.storage_path));
  const ver = Array.isArray(v.vendor_verifications) ? v.vendor_verifications[0] ?? null : v.vendor_verifications;
  return {
    vendorId: v.id,
    name: v.name, category: v.category, area: v.area, place: v.place ?? '', capacity: v.capacity ?? 0, about: v.about ?? '',
    country: v.country ?? 'NP',
    currency: v.currency ?? currencyFor(v.country),
    reach: (v.reach === 'country' || v.reach === 'abroad' ? v.reach : 'local') as Reach,
    shipsAbroad: Boolean(v.ships_abroad),
    languages: v.languages?.length ? v.languages : ['ne'],
    events: (v.events?.length ? v.events : defaultEvents(v.category)) as EventKind[],
    rating: v.rating === null ? null : Number(v.rating),
    reviewCount: v.review_count ?? 0,
    plan: v.plan ?? 'free',
    planUntil: v.plan_until ?? undefined,
    foundingNo: v.founding_no ?? undefined,
    photos,
    packages: [...v.vendor_packages].sort(bySort).map<VendorPackage>((p) => ({ id: p.id, name: p.name, price: p.price, unit: toUnit(p.unit), includes: p.includes, popular: p.popular || undefined })),
    prices: [...v.vendor_prices].sort(bySort).map<PriceItem>((p) => ({ id: p.id, label: p.label, amount: p.amount, unit: toUnit(p.unit), note: p.note ?? undefined })),
    calendar: toCalendar(v.vendor_availability, requests),
    verification: toVerification(ver, photos.length, v.verified_in),
    // A business that claimed a listing we had already put up is live from the first minute, with
    // no badge yet. Without this the app would tell them nobody can find them, which isn't true.
    live: v.published,
  };
}

/** Creates the business (unpublished until review) or saves changes to it. Returns its id. */
export async function saveBusiness(fields: BusinessFields, vendorId?: string): Promise<string> {
  const row = {
    name: fields.name.trim(), category: fields.category, area: fields.area, place: fields.place.trim() || null, capacity: fields.capacity || null, about: fields.about.trim() || null,
    country: fields.country, currency: fields.currency, reach: fields.reach, ships_abroad: fields.shipsAbroad, languages: fields.languages,
    events: fields.events,
  };
  if (vendorId) {
    check(await supabase.from('vendors').update(row).eq('id', vendorId));
    return vendorId;
  }
  const userId = must({ data: await me(), error: null });
  const tail = Math.random().toString(36).slice(2, 7);
  const made = must(await supabase.from('vendors').insert({ ...row, owner_id: userId, slug: slugFor(fields.name, tail) }).select('id').single());
  // A verification row from the start, so the review queue and the app agree on where things stand.
  check(await supabase.from('vendor_verifications').upsert({ vendor_id: made.id, status: 'draft' }, { onConflict: 'vendor_id', ignoreDuplicates: true }));
  return made.id;
}

export async function saveOwner(fullName: string) {
  const userId = await me();
  if (userId) check(await supabase.from('profiles').update({ full_name: fullName.trim() || null }).eq('id', userId));
}

export async function saveNotify(prefs: { requests: boolean; reminders: boolean }) {
  const userId = await me();
  if (userId) check(await supabase.from('profiles').update({ notify_replies: prefs.requests, notify_saait: prefs.reminders }).eq('id', userId));
}

// ============================================================================================
// Packages and prices. The app makes ids like "pkg-…" for new ones; the database gives a uuid,
// which the caller swaps in.
// ============================================================================================

export async function savePackage(vendorId: string, p: VendorPackage, sort: number): Promise<string> {
  const row = { vendor_id: vendorId, name: p.name, price: p.price, unit: p.unit, includes: p.includes, popular: Boolean(p.popular), sort };
  if (p.popular) check(await supabase.from('vendor_packages').update({ popular: false }).eq('vendor_id', vendorId).neq('id', isUuid(p.id) ? p.id : '00000000-0000-0000-0000-000000000000'));
  if (isUuid(p.id)) {
    check(await supabase.from('vendor_packages').update(row).eq('id', p.id));
    return p.id;
  }
  return must(await supabase.from('vendor_packages').insert(row).select('id').single()).id;
}
export const removePackage = async (id: string) => {
  if (isUuid(id)) check(await supabase.from('vendor_packages').delete().eq('id', id));
};

export async function savePrice(vendorId: string, p: PriceItem, sort: number): Promise<string> {
  const row = { vendor_id: vendorId, label: p.label, amount: p.amount, unit: p.unit, note: p.note ?? null, sort };
  if (isUuid(p.id)) {
    check(await supabase.from('vendor_prices').update(row).eq('id', p.id));
    return p.id;
  }
  return must(await supabase.from('vendor_prices').insert(row).select('id').single()).id;
}
export const removePrice = async (id: string) => {
  if (isUuid(id)) check(await supabase.from('vendor_prices').delete().eq('id', id));
};

// ============================================================================================
// Photos: files in the public 'vendor-photos' bucket under the vendor's id, rows in vendor_photos.
// ============================================================================================

/** Uploads a photo from the device and lists it. Returns its public URL. */
export async function uploadPhoto(vendorId: string, uri: string, sort: number): Promise<string> {
  const res = await fetch(uri);
  const body = await res.arrayBuffer();
  const type = res.headers.get('content-type') || 'image/jpeg';
  const ext = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : 'jpg';
  const path = `${vendorId}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const up = await supabase.storage.from('vendor-photos').upload(path, body, { contentType: type, upsert: false });
  if (up.error) throw new Error(/size|large/i.test(up.error.message) ? 'That photo is too big. Try one under 10 MB.' : 'That photo didn’t upload. Try again.');
  check(await supabase.from('vendor_photos').insert({ vendor_id: vendorId, storage_path: path, sort }));
  return photoUrl(path);
}

export async function removePhoto(vendorId: string, url: string) {
  const path = photoPath(url);
  if (!path) return;
  check(await supabase.from('vendor_photos').delete().eq('vendor_id', vendorId).eq('storage_path', path));
  await supabase.storage.from('vendor-photos').remove([path]);
}

/** Saves the order, cover first. */
export async function orderPhotos(vendorId: string, urls: string[]) {
  await Promise.all(
    urls.map(async (url, sort) => check(await supabase.from('vendor_photos').update({ sort }).eq('vendor_id', vendorId).eq('storage_path', photoPath(url)))),
  );
}

// ============================================================================================
// Calendar and verification
// ============================================================================================

/** A day the vendor marks themselves. Free means no row at all. */
export async function setDay(vendorId: string, key: DateKey, state: DayState) {
  if (state === 'free') {
    check(await supabase.from('vendor_availability').delete().eq('vendor_id', vendorId).eq('date_bs', key));
    return;
  }
  const ad = toAD(fromKey(key));
  const dateAd = `${ad.getFullYear()}-${String(ad.getMonth() + 1).padStart(2, '0')}-${String(ad.getDate()).padStart(2, '0')}`;
  const status = state === 'held' ? 'pending' : 'booked';
  check(await supabase.from('vendor_availability').upsert({ vendor_id: vendorId, date_bs: key, date_ad: dateAd, status }, { onConflict: 'vendor_id,date_bs' }));
}

export async function saveVerification(vendorId: string, v: Verification, submit = false) {
  const row: TablesInsert<'vendor_verifications'> = {
    vendor_id: vendorId,
    instagram: v.instagram || null, facebook: v.facebook || null, tiktok: v.tiktok || null, website: v.website || null,
    registration_no: v.registration || null,
    past_work: v.pastWeddings as unknown as Json,
  };
  if (submit) Object.assign(row, { status: 'submitted', submitted_at: new Date().toISOString() });
  check(await supabase.from('vendor_verifications').upsert(row, { onConflict: 'vendor_id' }));
}

// ============================================================================================
// Families who asked for us before we were here
// ============================================================================================

/**
 * A family that asked for this business while nobody had claimed the listing. Waiting since
 * before they signed up, so it's the first thing they should see.
 */
export type WaitingAsk = { id: string; dateKey?: DateKey; guests?: number; note?: string; kind: EventKind; city: string; askedAt: string };

export async function loadAsks(): Promise<WaitingAsk[]> {
  const rows = check(await supabase.rpc('my_asks'));
  return (rows ?? []).map((r) => ({
    id: r.id!,
    dateKey: (r.date_bs ?? undefined) as DateKey | undefined,
    guests: r.guests ?? undefined,
    note: r.note ?? undefined,
    kind: (r.kind ?? 'wedding') as EventKind,
    city: r.city ?? '',
    askedAt: r.created_at ?? '',
  }));
}

// ============================================================================================
// Requests and messages
// ============================================================================================

/** Every request sent to this vendor, with the couple's side of it and the conversation. */
export async function loadRequests(userId: string): Promise<CoupleRequest[]> {
  const rows = check(await supabase.rpc('my_requests')) as MyRequestRow[];
  if (!rows.length) return [];
  const messages = check(
    await supabase.from('messages').select('id, request_id, sender_id, body, created_at, read_at').in('request_id', rows.map((r) => r.id!)).order('created_at'),
  ) as MessageRow[];
  return rows.map((r) => toRequest(r, messages, userId));
}

export async function sendMessage(requestId: string, body: string) {
  const userId = must({ data: await me(), error: null });
  check(await supabase.from('messages').insert({ request_id: requestId, sender_id: userId, body }));
}

/** The couple's messages in this request, read. */
export async function markRead(requestId: string) {
  const userId = await me();
  if (!userId) return;
  check(await supabase.from('messages').update({ read_at: new Date().toISOString() }).eq('request_id', requestId).neq('sender_id', userId).is('read_at', null));
}

export const holdDate = async (requestId: string, days = 14) => check(await supabase.rpc('hold_date', { p_request: requestId, p_days: days }));
export const sendQuote = async (requestId: string, quote: Quote) => check(await supabase.rpc('send_quote', { p_request: requestId, p_quote: quoteToJson(quote) as unknown as Json }));
export const decline = async (requestId: string) => check(await supabase.rpc('decline_request', { p_request: requestId }));
export const setVisit = async (requestId: string, at: string) => check(await supabase.rpc('set_visit', { p_request: requestId, p_at: at }));
export const confirmBooking = async (requestId: string, amount?: number) => check(await supabase.rpc('confirm_booking', { p_request: requestId, p_amount: amount }));

// ============================================================================================
// Account
// ============================================================================================

export async function registerDevice(token: string, platform: 'ios' | 'android' | 'web') {
  const userId = await me();
  if (!userId) return;
  check(await supabase.from('devices').upsert({ token, user_id: userId, platform, app: 'vendor', last_seen: new Date().toISOString() }, { onConflict: 'token' }));
}

export async function deleteAccount() {
  check(await supabase.rpc('delete_my_account'));
  await supabase.auth.signOut().catch(() => undefined);
}
export const signOut = () => supabase.auth.signOut();

// ============================================================================================
// Review (admins only; the database refuses anyone else)
// ============================================================================================

export type ReviewItem = Database['public']['Functions']['review_queue']['Returns'][number] & { photoUrls: string[]; packageNames: string[] };

export const myRole = async (userId: string) =>
  check(await supabase.from('profiles').select('role').eq('id', userId).maybeSingle())?.role;

/** Vendors waiting for review, oldest first, with a look at their photos and packages. */
export async function loadReviewQueue(): Promise<ReviewItem[]> {
  const rows = must(await supabase.rpc('review_queue'));
  const ids = rows.map((r) => r.vendor_id!).filter(Boolean);
  if (!ids.length) return [];
  const [photos, packages] = await Promise.all([
    supabase.from('vendor_photos').select('vendor_id, storage_path, sort').in('vendor_id', ids).order('sort'),
    supabase.from('vendor_packages').select('vendor_id, name, sort').in('vendor_id', ids).order('sort'),
  ]);
  const ph = must(photos), pk = must(packages);
  return rows.map((r) => ({
    ...r,
    photoUrls: ph.filter((p) => p.vendor_id === r.vendor_id).map((p) => photoUrl(p.storage_path)),
    packageNames: pk.filter((p) => p.vendor_id === r.vendor_id).map((p) => p.name),
  }));
}

export const reviewVendor = async (vendorId: string, decision: 'approved' | 'needs_more' | 'rejected', note?: string, badge?: string) =>
  check(await supabase.rpc('review_vendor', { p_vendor: vendorId, p_decision: decision, p_note: note || undefined, p_badge: badge }));

// ============================================================================================
// Inviting vendors (admins only): add a listing for a business, send its owner the code
// ============================================================================================

export type OpenInvite = Database['public']['Functions']['open_invites']['Returns'][number];

export async function addListing(fields: { name: string; category: CategoryId; area: string; place?: string; country: string; note?: string; contact?: string }) {
  const rows = must(await supabase.rpc('admin_add_listing', {
    p_name: fields.name, p_category: fields.category, p_area: fields.area, p_place: fields.place || undefined,
    p_country: fields.country, p_note: fields.note || undefined, p_contact: fields.contact || undefined,
  }));
  return rows[0] as { vendor_id: string; code: string };
}
export const openInvites = async (): Promise<OpenInvite[]> => must(await supabase.rpc('open_invites'));

// ---------- the outreach queue: businesses families have asked for ----------

export type OpenAsk = Database['public']['Functions']['open_asks']['Returns'][number];

/** Asks nobody has taken to the business yet, oldest first. Admins only; the database sees to that. */
export const openAsks = async (): Promise<OpenAsk[]> => must(await supabase.rpc('open_asks'));

/** Marks one as carried to them, so it leaves the queue. */
export const askSent = async (askId: string) => check(await supabase.rpc('ask_sent', { p_ask: askId }));
export const resendInvite = async (vendorId: string, note?: string): Promise<string> =>
  must(await supabase.rpc('admin_invite', { p_vendor: vendorId, p_note: note || undefined }));

// ============================================================================================
// What couples said after the wedding, and the vendor's one reply to each
// ============================================================================================

export type CoupleReview = {
  id: string; authorName: string; weddingMonth: string | null; rating: number; body: string | null;
  reply: string | null; repliedAt: string | null; createdAt: string;
};

export async function loadReviews(vendorId: string): Promise<CoupleReview[]> {
  const rows = check(await supabase.from('reviews')
    .select('id, author_name, wedding_month, rating, body, reply, replied_at, created_at')
    .eq('vendor_id', vendorId).eq('hidden', false).order('created_at', { ascending: false }).limit(100)) ?? [];
  return rows.map((r) => ({
    id: r.id, authorName: r.author_name, weddingMonth: r.wedding_month, rating: r.rating, body: r.body,
    reply: r.reply, repliedAt: r.replied_at, createdAt: r.created_at,
  }));
}
export const replyToReview = async (reviewId: string, reply: string) =>
  check(await supabase.rpc('reply_to_review', { p_review: reviewId, p_reply: reply }));

/** A message or a call-back request, into the team's queue. */
export const sendFeedback = async (kind: 'note' | 'chat' | 'call', body?: string) =>
  check(await supabase.from('feedback').insert({ app: 'vendor', kind, body: body || null }));

export type HelpItem = Database['public']['Functions']['feedback_inbox']['Returns'][number];
/** Admins: messages and call-back requests not yet dealt with, oldest first. */
export const loadHelpQueue = async (): Promise<HelpItem[]> => must(await supabase.rpc('feedback_inbox'));
export const helpDone = async (id: string) => check(await supabase.rpc('feedback_done', { p_id: id }));

// ============================================================================================
// The advance: paid through a wallet, or received another way
// ============================================================================================

export type AdvanceInfo = { advance: number; currency: string; paidAt: string | null; paidWith: string | null };

export async function bookingPayment(requestId: string): Promise<AdvanceInfo | null> {
  const rows = check(await supabase.rpc('booking_payment', { p_request: requestId }));
  const r = rows?.[0];
  return r ? { advance: r.advance ?? 0, currency: r.currency ?? 'NPR', paidAt: r.paid_at, paidWith: r.paid_with } : null;
}

/** The couple paid the advance in cash or by bank, not in the app. */
export const markAdvancePaid = async (requestId: string, method: 'cash' | 'bank') =>
  check(await supabase.rpc('mark_advance_paid', { p_request: requestId, p_method: method }));


/** What Sayapatri brought a vendor in the last `days` days (views, saves, requests, replies, bookings). */
export type VendorStats = { views: number; saves: number; requests: number; replied: number; booked: number };
export async function myStats(days = 30): Promise<VendorStats> {
  const rows = check(await supabase.rpc('my_vendor_stats', { p_days: days })) as { views: number; saves: number; requests: number; replied: number; booked: number }[] | null;
  const r = rows?.[0];
  return { views: Number(r?.views ?? 0), saves: Number(r?.saves ?? 0), requests: Number(r?.requests ?? 0), replied: Number(r?.replied ?? 0), booked: Number(r?.booked ?? 0) };
}

// ============================================================================================
// Business: spaces, branches, more trades, and the team
// ============================================================================================

export type Space = { id: string; name: string; capacity?: number; days: Record<DateKey, DayState> };
export type Branch = { id: string; area: string; place?: string };
export type Allowance = { plan: Plan; categories: number; spaces: number; branches: number; logins: number };
export type Teammate = { userId: string; name?: string; phoneEnd?: string; owner: boolean; me: boolean; active: boolean };
export type Extras = { allowance?: Allowance; trades: CategoryId[]; spaces: Space[]; branches: Branch[] };

const isoAD = (key: DateKey) => {
  const ad = toAD(fromKey(key));
  return `${ad.getFullYear()}-${String(ad.getMonth() + 1).padStart(2, '0')}-${String(ad.getDate()).padStart(2, '0')}`;
};

/** Everything past the main listing, and what the plan allows today. */
export async function loadExtras(vendorId: string): Promise<Extras> {
  const [allow, trades, spaces, branches] = await Promise.all([
    supabase.rpc('vendor_allowance', { v: vendorId }),
    supabase.from('vendor_categories').select('category, created_at').eq('vendor_id', vendorId).order('created_at'),
    supabase.from('vendor_spaces').select('id, name, capacity, sort, created_at, space_availability(date_bs, status)').eq('vendor_id', vendorId).order('created_at'),
    supabase.from('vendor_branches').select('id, area, place, created_at').eq('vendor_id', vendorId).order('created_at'),
  ]);
  const a = (check(allow) ?? [])[0];
  return {
    allowance: a?.plan
      ? { plan: a.plan, categories: a.categories ?? 1, spaces: a.spaces ?? 0, branches: a.branches ?? 0, logins: a.logins ?? 1 }
      : undefined,
    trades: (check(trades) ?? []).map((t) => t.category as CategoryId),
    spaces: (check(spaces) ?? []).map((sp) => ({
      id: sp.id, name: sp.name, capacity: sp.capacity ?? undefined,
      days: Object.fromEntries((sp.space_availability ?? []).map((d) => [d.date_bs, d.status === 'pending' ? 'held' : 'booked'])) as Record<DateKey, DayState>,
    })),
    branches: (check(branches) ?? []).map((b) => ({ id: b.id, area: b.area, place: b.place ?? undefined })),
  };
}

export async function addTrade(vendorId: string, category: CategoryId) {
  check(await supabase.from('vendor_categories').insert({ vendor_id: vendorId, category }));
}
export async function removeTrade(vendorId: string, category: CategoryId) {
  check(await supabase.from('vendor_categories').delete().eq('vendor_id', vendorId).eq('category', category));
}
export async function addSpace(vendorId: string, name: string, capacity?: number): Promise<string> {
  return must(await supabase.from('vendor_spaces').insert({ vendor_id: vendorId, name: name.trim(), capacity: capacity || null }).select('id').single()).id;
}
export async function removeSpace(id: string) {
  check(await supabase.from('vendor_spaces').delete().eq('id', id));
}
export async function addBranch(vendorId: string, area: string, place?: string): Promise<string> {
  return must(await supabase.from('vendor_branches').insert({ vendor_id: vendorId, area, place: place?.trim() || null }).select('id').single()).id;
}
export async function removeBranch(id: string) {
  check(await supabase.from('vendor_branches').delete().eq('id', id));
}
/** A day on one space's calendar. Free means no row, as on the main calendar. */
export async function setSpaceDay(spaceId: string, key: DateKey, state: DayState) {
  if (state === 'free') {
    check(await supabase.from('space_availability').delete().eq('space_id', spaceId).eq('date_bs', key));
    return;
  }
  check(await supabase.from('space_availability').upsert(
    { space_id: spaceId, date_bs: key, date_ad: isoAD(key), status: state === 'held' ? 'pending' : 'booked' },
    { onConflict: 'space_id,date_bs' },
  ));
}

export async function loadTeam(): Promise<Teammate[]> {
  return (check(await supabase.rpc('my_team')) ?? []).map((m) => ({
    userId: m.user_id ?? '', name: m.name ?? undefined, phoneEnd: m.phone_end || undefined, owner: Boolean(m.is_owner), me: Boolean(m.is_me), active: Boolean(m.active),
  }));
}
/** A six-letter code for one teammate, good for a week. */
export async function inviteTeammate(): Promise<string> {
  return must(await supabase.rpc('invite_teammate'));
}
export async function removeTeammate(userId: string) {
  check(await supabase.rpc('remove_teammate', { p_user: userId }));
}
/** Joins the business behind a teammate code. Returns its id. */
export async function joinTeam(code: string): Promise<string> {
  return must(await supabase.rpc('join_team', { p_code: code }));
}

// ============================================================================================
// The gameplan: your link, demand, fresh calendars, partners, admin board, export
// ============================================================================================

export type LinkAsk = { id: string; at: string; name: string; contact: string; dateKey?: DateKey; guests?: number; kind?: string; note?: string; status: 'new' | 'answered' | 'closed' };

/** The business's link name (its slug) and when its calendar was last touched. */
export async function loadLinkInfo(vendorId: string): Promise<{ slug: string; calendarUpdatedAt?: string }> {
  const row = must(await supabase.from('vendors').select('slug, calendar_updated_at').eq('id', vendorId).single());
  return { slug: row.slug, calendarUpdatedAt: row.calendar_updated_at ?? undefined };
}
export async function loadLinkAsks(vendorId: string): Promise<LinkAsk[]> {
  const rows = check(await supabase.from('link_asks').select('id, created_at, name, contact, date_bs, guests, kind, note, status').eq('vendor_id', vendorId).order('created_at', { ascending: false }).limit(100));
  return (rows ?? []).map((r) => ({
    id: r.id, at: r.created_at, name: r.name, contact: r.contact, dateKey: r.date_bs ?? undefined, guests: r.guests ?? undefined,
    kind: r.kind ?? undefined, note: r.note ?? undefined, status: r.status as LinkAsk['status'],
  }));
}
export async function markLinkAsk(id: string, status: LinkAsk['status']) {
  check(await supabase.from('link_asks').update({ status }).eq('id', id));
}

export type Demand = { ceremony?: string; month?: string; families: number };
/** Families on the waitlist planning near this business: counts only. */
export async function loadDemand(): Promise<Demand[]> {
  return (check(await supabase.rpc('demand_near_me')) ?? []).map((d) => ({ ceremony: d.ceremony ?? undefined, month: d.month ?? undefined, families: Number(d.families ?? 0) }));
}

/** "Nothing's changed": marks the calendar as checked today. */
export async function confirmCalendar(): Promise<string> {
  return must(await supabase.rpc('confirm_calendar'));
}
/** Who a marked day is for, in the vendor's own words. Only their team sees it. */
export async function setDayNote(vendorId: string, key: DateKey, note: string) {
  check(await supabase.from('vendor_availability').update({ note: note.trim() || null, source: 'outside' }).eq('vendor_id', vendorId).eq('date_bs', key));
}
export async function loadDayNotes(): Promise<Record<DateKey, string>> {
  const rows = check(await supabase.rpc('my_day_notes')) ?? [];
  return Object.fromEntries(rows.filter((r) => !r.space_id && r.note).map((r) => [r.date_bs, r.note]));
}

export type Partner = { id: string; name: string; category: CategoryId; area: string };
export async function loadPartners(vendorId: string): Promise<Partner[]> {
  const rows = check(await supabase.from('vendor_partners').select('partner_id, vendors!vendor_partners_partner_id_fkey(id, name, category, area)').eq('vendor_id', vendorId)) as unknown as
    { vendors: Partner | null }[] | null;
  return (rows ?? []).map((r) => r.vendors).filter((v): v is Partner => Boolean(v));
}
/** Live businesses whose name matches, to add as partners. */
export async function findVendors(q: string, exceptId: string): Promise<Partner[]> {
  const term = q.trim().replace(/[%_,()]/g, ' ');
  if (term.length < 2) return [];
  const rows = check(await supabase.from('vendors').select('id, name, category, area').ilike('name', `%${term}%`).neq('id', exceptId).eq('published', true).limit(12));
  return (rows ?? []) as Partner[];
}
export async function addPartner(vendorId: string, partnerId: string) {
  check(await supabase.from('vendor_partners').insert({ vendor_id: vendorId, partner_id: partnerId }));
}
export async function removePartner(vendorId: string, partnerId: string) {
  check(await supabase.from('vendor_partners').delete().eq('vendor_id', vendorId).eq('partner_id', partnerId));
}

export type HealthRow = { city: string; category: CategoryId; claimed: number; live: number };
export async function loadCategoryHealth(): Promise<HealthRow[]> {
  return (check(await supabase.rpc('category_health')) ?? []).map((r) => ({ city: r.city ?? '', category: r.category as CategoryId, claimed: Number(r.claimed ?? 0), live: Number(r.live ?? 0) }));
}
export type ListingReport = { id: string; vendorId: string; vendorName: string; reason: string; note?: string; at: string };
export async function loadReports(): Promise<ListingReport[]> {
  const rows = check(await supabase.from('vendor_reports').select('id, vendor_id, reason, note, created_at, vendors(name)').is('handled_at', null).order('created_at', { ascending: false }).limit(50)) as unknown as
    { id: string; vendor_id: string; reason: string; note: string | null; created_at: string; vendors: { name: string } | null }[] | null;
  return (rows ?? []).map((r) => ({ id: r.id, vendorId: r.vendor_id, vendorName: r.vendors?.name ?? 'A listing', reason: r.reason, note: r.note ?? undefined, at: r.created_at }));
}
export async function handleReport(id: string) {
  check(await supabase.from('vendor_reports').update({ handled_at: new Date().toISOString() }).eq('id', id));
}

/**
 * What the vendor told us when they pre-enrolled, matched by the number or email they signed in
 * with: added to a new listing where the listing has nothing yet. Never overwrites what they typed.
 */
export async function applyBlueprint(vendorId: string, b: { events: EventKind[]; capacity: number; about: string }) {
  const { data } = await supabase.rpc('my_blueprint');
  const bp = data as { ceremonies?: EventKind[]; capacity?: number | null; more_categories?: string[]; more_cities?: string[]; note?: string | null } | null;
  if (!bp) return;
  const patch: { events?: EventKind[]; capacity?: number } = {};
  if (bp.ceremonies?.length) patch.events = bp.ceremonies;
  if (!b.capacity && bp.capacity) patch.capacity = bp.capacity;
  if (Object.keys(patch).length) await supabase.from('vendors').update(patch).eq('id', vendorId);
  // Extra trades, as far as the plan allows: the database refuses the rest, quietly.
  for (const c of bp.more_categories ?? []) await supabase.from('vendor_categories').insert({ vendor_id: vendorId, category: c as CategoryId });
}

export type PrelaunchStats = {
  vendors: number; families: number; held: number; left: number;
  by_day: { day: string; vendors: number; families: number }[];
  by_trade: Record<string, number>; by_city: Record<string, number>; plan_interest: Record<string, number>; work_from: Record<string, number>;
  family_city: Record<string, number>; family_ceremony: Record<string, number>; family_month: Record<string, number>;
};
export async function loadPrelaunch(): Promise<PrelaunchStats> {
  return must(await supabase.rpc('prelaunch_stats')) as unknown as PrelaunchStats;
}
