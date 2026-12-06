import type { Availability, Vendor } from '@/data/vendors';
import { dateLabel, type DateKey } from '@/lib/bs-calendar';
import { DEMO } from '@/lib/mode';
import { joinList } from '@/lib/format';

/**
 * Stable pseudo-random number for a string (FNV-1a). Used only to fill in sample availability
 * for dates a vendor hasn't told us about, so the prototype answers for any date the user picks.
 */
function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Whether a vendor can take a date. Real vendors are free unless they've said otherwise — the
 * same rule the database uses (vendor_free_on) — and the catalog loads what they've said for the
 * couple's lagan dates. Demo vendors make up an answer for dates outside the sample data, so any
 * date a couple picks has something to show.
 */
export function availabilityFor(vendor: Vendor, key: DateKey): Availability {
  // A business we listed ourselves keeps no calendar here, so every day is an unknown rather than
  // a free one. That keeps them out of "free on your dates" everywhere at once.
  if (vendor.joined === false) return 'pending';
  const known = vendor.availability[key];
  if (known) return known;
  if (!DEMO) return 'free';
  // SAMPLE ONLY
  const roll = hash(`${vendor.id}:${key}`) % 100;
  if (roll < 62) return 'free';
  if (roll < 90) return 'booked';
  return 'pending';
}

export function freeCount(vendor: Vendor, keys: DateKey[]): number {
  return keys.filter((k) => availabilityFor(vendor, k) === 'free').length;
}

/** "Free on Falgun 16 and Falgun 20; booked on Falgun 11" — for screen readers. */
export function availabilitySentence(vendor: Vendor, keys: DateKey[]): string {
  const by: Record<Availability, string[]> = { free: [], booked: [], pending: [] };
  for (const key of [...keys].sort()) by[availabilityFor(vendor, key)].push(dateLabel(key));
  const parts: string[] = [];
  if (by.free.length) parts.push(`free on ${joinList(by.free)}`);
  if (by.booked.length) parts.push(`booked on ${joinList(by.booked)}`);
  if (by.pending.length) parts.push(`not yet confirmed for ${joinList(by.pending)}`);
  return parts.join('; ');
}

export type DateColumn = { key: DateKey; free: number };

/**
 * Lines a shortlist up against the user's lagan dates.
 * `best` is the date with the most free vendors (earliest wins a tie); `everyoneFree` lists the
 * dates when every shortlisted vendor is free.
 */
export function compareDates(vendors: Vendor[], keys: DateKey[]) {
  const columns: DateColumn[] = [...keys]
    .sort()
    .map((key) => ({
      key,
      free: vendors.filter((v) => availabilityFor(v, key) === 'free').length,
    }));
  const most = columns.reduce((max, c) => Math.max(max, c.free), 0);
  const best = most > 0 ? (columns.find((c) => c.free === most)?.key ?? null) : null;
  const everyoneFree =
    vendors.length > 0 ? columns.filter((c) => c.free === vendors.length).map((c) => c.key) : [];
  return { columns, best, most, everyoneFree };
}
