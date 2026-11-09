/**
 * Every call the vendor app makes to the database, typed from the migrations. Screens don't call
 * this directly: data/sync.ts loads it into the store after sign-in and the store's actions write
 * through it. Each function throws on failure, with a message a vendor can read.
 */
import { quoteToJson, slugFor, toCalendar, toRequest, toVerification, type MessageRow, type MyRequestRow } from '@/data/mappers';
import { fromKey, toAD, type DateKey } from '@/lib/bs-calendar';
import type { Database, Json, TablesInsert } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';
import type { CategoryId } from '@/data/categories';
import { currencyFor, type Reach } from '@/data/world';
import type { CoupleRequest, DayState, PriceItem, PriceUnit, Quote, Verification, VendorPackage } from '@/store/business';

function check<T>(result: { data: T; error: { message: string; code?: string } | null }): T {
  if (result.error) {
    const m = result.error.message;
    // The database's own refusals are written for people already (see the integrity migration).
    if (/^(That|This|Only|Ask|A quote|The vendor|Slow down|Nothing|Say what|Sign in|Approve)/.test(m)) throw new Error(m);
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
};

export const photoUrl = (path: string) => supabase.storage.from('vendor-photos').getPublicUrl(path).data.publicUrl;
/** The storage path behind a public photo URL. */
export const photoPath = (url: string) => decodeURIComponent(url.split('/vendor-photos/')[1] ?? '');

/** Everything about the signed-in vendor's business, or undefined if they haven't made one yet. */
export async function loadBusiness(userId: string) {
  const profile = check(await supabase.from('profiles').select('full_name, phone, notify_replies, notify_saait').eq('id', userId).maybeSingle());
  const vendor = check(
    await supabase
      .from('vendors')
      .select('id, name, category, area, place, capacity, about, verified_in, published, country, currency, reach, ships_abroad, languages, ' +
        'vendor_packages(id, name, price, unit, includes, popular, sort), vendor_prices(id, label, amount, unit, note, sort), ' +
        'vendor_photos(storage_path, sort), vendor_availability(date_bs, status), vendor_verifications(*)')
      .eq('owner_id', userId)
      .order('created_at')
      .limit(1)
      .maybeSingle(),
  ) as unknown as VendorWorld | null;
  return { profile, vendor };
}

type VendorWorld = {
  id: string; name: string; category: CategoryId; area: string; place: string | null; capacity: number | null; about: string | null;
  verified_in: string | null; published: boolean;
  country: string | null; currency: string | null; reach: string | null; ships_abroad: boolean | null; languages: string[] | null;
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
    photos,
    packages: [...v.vendor_packages].sort(bySort).map<VendorPackage>((p) => ({ id: p.id, name: p.name, price: p.price, unit: toUnit(p.unit), includes: p.includes, popular: p.popular || undefined })),
    prices: [...v.vendor_prices].sort(bySort).map<PriceItem>((p) => ({ id: p.id, label: p.label, amount: p.amount, unit: toUnit(p.unit), note: p.note ?? undefined })),
    calendar: toCalendar(v.vendor_availability, requests),
    verification: toVerification(ver, photos.length, v.verified_in),
  };
}

/** Creates the business (unpublished until review) or saves changes to it. Returns its id. */
export async function saveBusiness(fields: BusinessFields, vendorId?: string): Promise<string> {
  const row = {
    name: fields.name.trim(), category: fields.category, area: fields.area, place: fields.place.trim() || null, capacity: fields.capacity || null, about: fields.about.trim() || null,
    country: fields.country, currency: fields.currency, reach: fields.reach, ships_abroad: fields.shipsAbroad, languages: fields.languages,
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
