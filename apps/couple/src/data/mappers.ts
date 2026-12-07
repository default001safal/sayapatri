/**
 * Database rows into what the screens show. Pure: no network, no stores, so they can be tested
 * on their own (mappers.test.ts). data/api.ts and data/sync.ts use them.
 */
import { SAMPLE_VENDORS, type Availability, type CategoryId, type Package, type Vendor, type VenueKind } from '@/data/vendors';
import type { CelebrationKind, Reach } from '@/data/world';
import type { DateKey } from '@/lib/bs-calendar';
import type { EventKind } from '@/data/events';
import type { Tables } from '@/lib/database.types';
import type { Celebration } from '@/data/celebrations';
import type { BookingRequest, Hold, Message, SavedMala, Thread } from '@/store/planner';

export type VendorRow = Pick<Tables<'vendors'>, 'id' | 'slug' | 'name' | 'category' | 'area' | 'place' | 'kind' | 'capacity' | 'about' | 'film' | 'verified_in' | 'reply_minutes'> &
  Partial<Pick<Tables<'vendors'>, 'country' | 'currency' | 'reach' | 'ships_abroad' | 'languages' | 'rating' | 'review_count' | 'events' | 'claimed' | 'asks'>> & {
  vendor_packages: Pick<Tables<'vendor_packages'>, 'id' | 'name' | 'price' | 'unit' | 'includes' | 'popular' | 'sort'>[];
  vendor_prices: Pick<Tables<'vendor_prices'>, 'label' | 'amount' | 'unit' | 'sort'>[];
  vendor_photos: Pick<Tables<'vendor_photos'>, 'storage_path' | 'sort'>[];
  vendor_availability: Pick<Tables<'vendor_availability'>, 'date_bs' | 'status'>[];
  /** Business: more trades, branches, and spaces with their own calendars. Absent before that migration. */
  vendor_categories?: Pick<Tables<'vendor_categories'>, 'category'>[];
  vendor_branches?: Pick<Tables<'vendor_branches'>, 'area' | 'place'>[];
  vendor_spaces?: (Pick<Tables<'vendor_spaces'>, 'name' | 'capacity'> & { space_availability: Pick<Tables<'space_availability'>, 'date_bs' | 'status'>[] })[];
  /** When the vendor last touched their calendar, and the vendors they say they work with. */
  calendar_updated_at?: string | null;
  vendor_partners?: { partner_id: string }[];
};

const OPENNESS: Record<Availability, number> = { free: 2, pending: 1, booked: 0 };
/**
 * A day as families see it. Without spaces, what the vendor marked. With them, the most open of
 * the main calendar and each space: a booked banquet doesn't close the lawn.
 */
export function bestDays(row: Pick<VendorRow, 'vendor_availability' | 'vendor_spaces'>): Record<DateKey, Availability> {
  const main = Object.fromEntries((row.vendor_availability ?? []).map((a) => [a.date_bs, a.status as Availability])) as Record<DateKey, Availability>;
  const spaces = row.vendor_spaces ?? [];
  if (!spaces.length) return main;
  const calendars = [main, ...spaces.map((s) => Object.fromEntries((s.space_availability ?? []).map((a) => [a.date_bs, a.status as Availability])) as Record<DateKey, Availability>)];
  const days = new Set(calendars.flatMap((c) => Object.keys(c)));
  const out: Record<DateKey, Availability> = {};
  for (const d of days) {
    // A calendar with nothing marked that day is free.
    const best = calendars.map((c) => c[d] ?? 'free').sort((a, b) => OPENNESS[b] - OPENNESS[a])[0];
    if (best !== 'free') out[d] = best;
  }
  return out;
}

/** A database vendor as the app's Vendor. Vendors seeded from the samples keep their illustration. */
export function toVendor(row: VendorRow, photoUrl: (path: string) => string): Vendor {
  const sample = SAMPLE_VENDORS.find((s) => s.id === row.slug);
  const bySort = <T extends { sort: number }>(list: T[]) => [...list].sort((a, b) => a.sort - b.sort);
  const photos = bySort(row.vendor_photos ?? []).map((p) => photoUrl(p.storage_path));
  const packages: Package[] = bySort(row.vendor_packages ?? []).map((p) => ({
    id: p.id, name: p.name, price: p.price, unit: p.unit === 'plate' || p.unit === 'piece' ? p.unit : 'event', includes: p.includes, popular: p.popular || undefined,
  }));
  return {
    id: row.id,
    name: row.name,
    category: row.category as CategoryId,
    area: row.area,
    place: row.place ?? undefined,
    kind: (row.kind ?? undefined) as VenueKind | undefined,
    capacity: row.capacity ?? undefined,
    about: row.about ?? undefined,
    film: row.film ?? undefined,
    verifiedIn: row.verified_in ?? '',
    // A sample's price lines say which ceremony each is for; the database has no column for that yet.
    prices: bySort(row.vendor_prices ?? []).map((p) => ({ label: p.label, amount: p.amount, unit: p.unit ?? undefined, events: sample?.prices.find((x) => x.label === p.label)?.events })),
    packages: packages.length ? packages : undefined,
    availability: bestDays(row),
    photo: sample?.photo ?? { bg: '#F3E9DC', fg: '#A51C24' },
    photoUrls: photos.length ? photos : undefined,
    country: row.country && row.country !== 'NP' ? row.country : undefined,
    reach: row.reach && row.reach !== 'local' ? (row.reach as Reach) : undefined,
    currency: row.currency && row.currency !== 'NPR' ? row.currency : undefined,
    shipsAbroad: row.ships_abroad || undefined,
    languages: row.languages?.length ? row.languages : undefined,
    rating: row.review_count ? Number(row.rating) : undefined,
    reviewCount: row.review_count || undefined,
    sampleOf: sample?.id,
    events: row.events?.length ? (row.events as EventKind[]) : undefined,
    // `claimed` is generated from owner_id, which the app can't read. An older build without the
    // column sees undefined, and a listing nobody has claimed is the unusual case, so missing
    // means joined rather than the reverse.
    joined: row.claimed ?? true,
    asks: row.asks ?? undefined,
    also: row.vendor_categories?.length ? row.vendor_categories.map((c) => c.category as CategoryId).filter((c) => c !== row.category) : undefined,
    branches: row.vendor_branches?.length ? row.vendor_branches.map((b) => ({ area: b.area, place: b.place ?? undefined })) : undefined,
    spaces: row.vendor_spaces?.length ? row.vendor_spaces.map((s) => ({ name: s.name, capacity: s.capacity ?? undefined })) : undefined,
    calendarUpdatedAt: row.calendar_updated_at ?? undefined,
    partners: row.vendor_partners?.length ? row.vendor_partners.map((p) => p.partner_id) : undefined,
  };
}

export type CelebrationRow = Pick<Tables<'celebrations'>, 'id' | 'kind' | 'country' | 'city' | 'date_bs' | 'guests' | 'sort'>;

/** The couple's celebrations, in order. */
export const toCelebrations = (rows: CelebrationRow[]): Celebration[] =>
  [...rows]
    .sort((a, b) => a.sort - b.sort)
    .map((r) => ({ id: r.id, kind: r.kind as CelebrationKind, country: r.country, city: r.city, dateKey: r.date_bs ?? undefined, guests: r.guests ?? undefined }));

export type RequestRow = Tables<'requests'> & {
  messages: Pick<Tables<'messages'>, 'id' | 'sender_id' | 'body' | 'created_at' | 'read_at'>[];
};

const clock = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** Family members by user id, with their names, so their messages in a vendor chat say who wrote them. */
export type Family = Record<string, string>;

export const toMessage = (m: RequestRow['messages'][number], myId: string, family: Family = {}): Message =>
  m.sender_id === myId
    ? { id: m.id, from: 'me', text: m.body, time: clock(m.created_at) }
    : m.sender_id && family[m.sender_id] !== undefined
      ? { id: m.id, from: 'family', by: family[m.sender_id], text: m.body, time: clock(m.created_at) }
      : { id: m.id, from: 'vendor', text: m.body, time: clock(m.created_at) };

/**
 * The couple's conversations, one per vendor: the latest request to each (a couple can ask the
 * same vendor about two dates; the newest one is the conversation). Holds and bookings come from
 * the request's status.
 */
export function toThreads(rows: RequestRow[], myId: string, family: Family = {}) {
  const latest = new Map<string, RequestRow>();
  for (const r of [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    if (r.status !== 'cancelled' || !latest.has(r.vendor_id)) latest.set(r.vendor_id, r);
  }
  const threads: Record<string, Thread> = {};
  const holds: Record<string, Hold> = {};
  const booked: Record<string, DateKey> = {};
  const requestIds: Record<string, string> = {};
  for (const [vendorId, r] of latest) {
    const messages = [...r.messages].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((m) => toMessage(m, myId, family));
    const last = r.messages.length ? r.messages.reduce((a, b) => (a.created_at > b.created_at ? a : b)) : undefined;
    threads[vendorId] = {
      vendorId, dateKey: r.date_bs, guests: r.guests, packageId: r.package_id ?? undefined, messages,
      unread: r.messages.some((m) => m.sender_id !== myId && !(m.sender_id && family[m.sender_id] !== undefined) && !m.read_at),
      time: clock(last?.created_at ?? r.created_at),
      askedBy: r.asked_by ?? undefined,
    };
    requestIds[vendorId] = r.id;
    if (r.status === 'held' && r.hold_until) {
      holds[vendorId] = { dateKey: r.date_bs, until: holdLabel(r.hold_until), visit: r.visit_at ? visitLabel(r.visit_at) : undefined };
    }
    if (r.status === 'booked') booked[vendorId] = r.date_bs;
  }
  return { threads, holds, booked, requestIds };
}

const holdLabel = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const visitLabel = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Requests sent together (a mala, or a shortlist) as the "Sent" list shows them. */
export function groupRequests(rows: { id: string; date_bs: string; vendor_id: string; source: string | null; created_at: string }[]): BookingRequest[] {
  const groups = new Map<string, BookingRequest>();
  for (const r of [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
    const key = `${r.source ?? ''}|${r.date_bs}|${r.created_at.slice(0, 16)}`;
    const g = groups.get(key);
    if (g) g.vendorIds.push(r.vendor_id);
    else groups.set(key, { id: r.id, dateKey: r.date_bs, vendorIds: [r.vendor_id], sentAt: new Date(r.created_at).getTime(), from: r.source ?? 'Request' });
  }
  return [...groups.values()];
}

/** A saved mala from the database, in the shape the history screen shows. */
export function toSavedMala(m: { id: string; title: string; date_bs: string; vendor_ids: string[]; status: 'draft' | 'saved' | 'sent'; created_at: string; items: unknown }): SavedMala {
  const items = Array.isArray(m.items) ? (m.items as { category: CategoryId }[]) : [];
  const today = new Date().toDateString() === new Date(m.created_at).toDateString();
  return {
    id: m.id, title: m.title, dateKey: m.date_bs, vendorIds: m.vendor_ids, status: m.status, when: today ? 'Today' : 'Earlier',
    request: { dateKey: m.date_bs, categories: items.map((i) => i.category), prefer: m.vendor_ids, cheaper: [], title: m.title },
  };
}

