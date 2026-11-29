/**
 * Database rows into what the vendor app shows. Pure: no network, no stores, so they can be
 * tested on their own (mappers.test.ts). data/api.ts and data/sync.ts use them.
 */
import { EVENT_KINDS } from '@/data/events';
import type { DateKey } from '@/lib/bs-calendar';
import type { Database, Tables } from '@/lib/database.types';
import type { CoupleRequest, DayState, Message, PastWedding, Quote, RequestStatus, Verification } from '@/store/business';

export type MyRequestRow = Database['public']['Functions']['my_requests']['Returns'][number];
export type MessageRow = Pick<Tables<'messages'>, 'id' | 'request_id' | 'sender_id' | 'body' | 'created_at' | 'read_at'>;

const BUDGET: Record<string, string> = {
  u10: 'Under Rs 10 lakh', '10-20': 'Rs 10–20 lakh', '20-35': 'Rs 20–35 lakh', '35-50': 'Rs 35–50 lakh', '50+': 'Rs 50 lakh +', unsure: 'Not sure yet',
};
export const budgetLabel = (band: string | null) => BUDGET[band ?? 'unsure'] ?? band ?? 'Not sure yet';

/** "Bride’s side", "Groom’s side", or whoever is planning. */
export const sideLabel = (role: string | null) => (role === 'Bride' || role === 'Groom' ? `${role}’s side` : role || 'Planning');

const clock = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const dayMonth = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const visitLabel = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString('en-GB', { weekday: 'short' })} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** The database's request status, as the vendor app says it. A hold that came with a quote is "quoted". */
export function toStatus(status: string | null, hasQuote: boolean): RequestStatus {
  switch (status) {
    case 'waiting': return 'new';
    case 'replied': return hasQuote ? 'quoted' : 'replied';
    case 'held': return hasQuote ? 'quoted' : 'held';
    case 'booked': return 'booked';
    case 'declined': return 'declined';
    case 'cancelled': return 'cancelled';
    default: return 'new';
  }
}

/** The quote as stored: { lines, advance_pct, total, package_id, hold_until }. */
export type QuoteJson = { lines: { label: string; amount: number; note?: string }[]; advance_pct: number; total: number; package_id?: string; hold_until?: string };
export const quoteToJson = (q: Quote): QuoteJson => ({ lines: q.lines, advance_pct: q.advancePct, total: q.total, package_id: q.packageId, hold_until: q.holdUntil });
export function quoteFromJson(json: unknown): Quote | undefined {
  const q = json as Partial<QuoteJson> | null;
  if (!q || typeof q.total !== 'number') return undefined;
  return { lines: Array.isArray(q.lines) ? q.lines : [], advancePct: q.advance_pct ?? 0, total: q.total, packageId: q.package_id, holdUntil: q.hold_until ?? '' };
}

/** Where a couple abroad lives: "Dallas–Fort Worth, US" when they said the city, else the country. */
export function livesIn(row: Pick<MyRequestRow, 'abroad' | 'lives_in' | 'lives_city' | 'plan'>): string | undefined {
  const abroad = row.abroad || (row.plan != null && row.plan !== 'nepal');
  if (!abroad) return undefined;
  if (row.lives_city) return row.lives_in ? `${row.lives_city}, ${shortCountry(row.lives_in)}` : row.lives_city;
  return row.lives_in ?? undefined;
}
const SHORT: Record<string, string> = { 'United States': 'US', 'United Kingdom': 'UK', 'United Arab Emirates': 'UAE' };
const shortCountry = (name: string) => SHORT[name] ?? name;

/**
 * Who is asking. A wedding has two names; every other ceremony has one — the baby, the boy, the
 * family — so the vendor is never shown a stand-in "Bride & Groom" for a pasni.
 */
function who(row: MyRequestRow): { couple: [string, string]; eventLabel?: string } {
  const kind = (row as { event_kind?: string }).event_kind;
  const subject = (row as { subject_name?: string }).subject_name;
  const title = (row as { event_title?: string }).event_title;
  if (!kind || kind === 'wedding') return { couple: [row.bride_name || 'Bride', row.groom_name || 'Groom'] };
  const label = EVENT_KINDS.find((e) => e.kind === kind)?.label ?? 'Ceremony';
  return { couple: [(subject || title || `A ${label.toLowerCase()}`).trim(), ''], eventLabel: label };
}

export function toRequest(row: MyRequestRow, messages: MessageRow[], myId: string): CoupleRequest {
  const mine = messages.filter((m) => m.request_id === row.id).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const quote = quoteFromJson(row.quote);
  const last = mine[mine.length - 1];
  return {
    id: row.id!,
    ...who(row),
    side: sideLabel(row.planner_role),
    livesIn: livesIn(row),
    dateKey: row.date_bs as DateKey,
    guests: row.guests ?? 0,
    budget: budgetLabel(row.budget),
    city: row.celebration_city ?? row.city ?? '',
    celebration: row.celebration_kind ? { kind: row.celebration_kind, country: row.celebration_country ?? 'NP', city: row.celebration_city ?? row.city ?? '' } : undefined,
    source: row.source ?? undefined,
    packageId: row.package_id ?? undefined,
    visit: row.visit_at ? visitLabel(row.visit_at) : undefined,
    status: toStatus(row.status, Boolean(quote)),
    unread: mine.some((m) => m.sender_id !== myId && !m.read_at),
    time: clock(last?.created_at ?? row.updated_at ?? row.created_at ?? new Date().toISOString()),
    messages: mine.map<Message>((m) => ({ id: m.id, from: m.sender_id === myId ? 'me' : 'couple', text: m.body, time: clock(m.created_at) })),
    quote: quote ? { ...quote, holdUntil: quote.holdUntil || (row.hold_until ? dayMonth(row.hold_until) : '') } : undefined,
  };
}

/**
 * The vendor's calendar. A held day is "held"; a booked day is "booked" when a couple booked it,
 * and "closed" when the vendor marked it themselves (the database has no separate closed).
 */
export function toCalendar(days: Pick<Tables<'vendor_availability'>, 'date_bs' | 'status'>[], requests: CoupleRequest[]): Record<DateKey, DayState> {
  const bookedByCouple = new Set(requests.filter((r) => r.status === 'booked').map((r) => r.dateKey));
  const out: Record<DateKey, DayState> = {};
  for (const d of days) {
    if (d.status === 'pending') out[d.date_bs] = 'held';
    else if (d.status === 'booked') out[d.date_bs] = bookedByCouple.has(d.date_bs) ? 'booked' : 'closed';
  }
  return out;
}

/** The app's day states as the database stores them. Free has no row at all. */
export const dayToStatus = (state: DayState): 'booked' | 'pending' | null =>
  state === 'free' ? null : state === 'held' ? 'pending' : 'booked';

export function toVerification(row: Tables<'vendor_verifications'> | null, photos: number, badge?: string | null): Verification {
  const past = Array.isArray(row?.past_work) ? (row!.past_work as PastWedding[]) : [];
  const status = row?.status === 'rejected' ? 'needs_more' : (row?.status ?? 'draft');
  return {
    status, photos, pastWeddings: past,
    instagram: row?.instagram ?? '', facebook: row?.facebook ?? '', tiktok: row?.tiktok ?? '', website: row?.website ?? '',
    registration: row?.registration_no ?? '', badge: status === 'approved' ? (badge ?? row?.badge_month ?? undefined) : undefined,
    note: status === 'needs_more' ? (row?.reviewer_note ?? undefined) : undefined,
  };
}

/** A URL-safe slug from a business name, made unique with a short random tail. */
export const slugFor = (name: string, tail: string) =>
  `${name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'vendor'}-${tail}`;
