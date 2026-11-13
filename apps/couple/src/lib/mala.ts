/**
 * SAMPLE ONLY — Mala's package builder, run on the device with simple rules so the prototype
 * works offline. Replace with the real Mala service (a language model over live vendor
 * calendars) before launch. The rules: read a date, a setting and a few wishes from the prompt,
 * then pick one vendor per category who is free that day, preferring the closest match.
 */
import { allVendors, CATEGORIES, ESSENTIALS, getPackage, vendorCurrency, vendorsByIds, type CategoryId, type Vendor } from '@/data/vendors';
import { convert, currencyFor, money, serves } from '@/data/world';
import { availabilityFor } from '@/lib/availability';
import { BS_MONTHS, fromKey, type DateKey } from '@/lib/bs-calendar';
import { useRates } from '@/lib/rates';
import { namedCategories } from '@/lib/search';

/** `amount` is in `currency`, the vendor's own. */
export type PackageItem = { vendor: Vendor; amount: number; currency: string; detail: string; packageName?: string };

/** Where a mala is for. Missing means the wedding at home in Nepal (any city). */
export type MalaPlace = { country: string; city: string };

export type MalaPackage = {
  title: string;
  dateKey: DateKey;
  items: PackageItem[];
  /** Everything added up in `currency`, the celebration's. */
  total: number;
  currency: string;
  place?: MalaPlace;
};

/** Adds a team up in one currency, at the current rates. */
export const totalOf = (items: PackageItem[], currency: string) =>
  Math.round(items.reduce((sum, i) => sum + convert(i.amount, i.currency, currency, useRates.getState().rates), 0));

const inPlace = (v: Vendor, place?: MalaPlace) => !place || serves(v, place.country, place.city);
const placeCurrency = (place?: MalaPlace) => currencyFor(place?.country ?? 'NP');
/** Cards and gifts go one per family: guests ÷ 3, rounded up. Mirrors the database and the Mala function. */
export const families = (guests: number) => Math.max(1, Math.ceil(guests / 3));

export type MalaRequest = {
  dateKey: DateKey;
  categories: CategoryId[];
  /** Vendor ids to prefer, in order, e.g. the garden lawn for "garden". */
  prefer: string[];
  /** Categories where the cheapest free vendor wins. */
  cheaper: CategoryId[];
  title: string;
  /** The celebration it's for, and where that is. */
  celebrationId?: string;
  place?: MalaPlace;
  /** "engagement", "mehendi"…: a vendor's package named for it is chosen first. */
  kind?: string;
};

/** What one vendor costs in this package, with the line that explains it. */
export function priceFor(vendor: Vendor, guests: number, packageId?: string, kind?: string): { amount: number; currency: string; detail: string; packageName?: string } {
  const currency = vendorCurrency(vendor);
  const priced = priceIn(vendor, guests, packageId, kind);
  return { ...priced, currency };
}

function priceIn(vendor: Vendor, guests: number, packageId?: string, kind?: string): { amount: number; detail: string; packageName?: string } {
  const cur = vendorCurrency(vendor);
  const pkg = getPackage(vendor, packageId, kind);
  if (pkg) {
    if (pkg.unit === 'plate') return { amount: pkg.price * guests, detail: `${pkg.name} · ${guests} guests × ${money(pkg.price, cur)}`, packageName: pkg.name };
    if (pkg.unit === 'piece') return { amount: pkg.price * families(guests), detail: `${pkg.name} · ${families(guests)} × ${money(pkg.price, cur)}`, packageName: pkg.name };
    return { amount: pkg.price, detail: pkg.name, packageName: pkg.name };
  }
  const [first, second] = vendor.prices;
  if (!first) return { amount: 0, detail: 'Price on request' };
  if (first.unit === 'piece') return { amount: first.amount * families(guests), detail: `${families(guests)} × ${money(first.amount, cur)}` };
  switch (vendor.category) {
    case 'venue':
    case 'catering':
      return first.unit === 'plate'
        ? { amount: first.amount * guests, detail: `${guests} guests × ${money(first.amount, cur)}` }
        : { amount: first.amount, detail: first.label };
    case 'photo':
      return first.unit === 'day' ? { amount: first.amount * 2, detail: 'Photo + film · 2 days' } : { amount: first.amount, detail: first.label };
    case 'makeup':
      return second?.unit === 'person'
        ? { amount: first.amount + second.amount * 4, detail: 'Bride + 4 family' }
        : { amount: first.amount, detail: first.label };
    default:
      return { amount: first.amount, detail: first.label };
  }
}

const isFree = (v: Vendor, key: DateKey) => availabilityFor(v, key) === 'free';

/** One vendor per category, free on the date, from those who work the celebration's place. */
export function buildPackage(req: MalaRequest, guests: number): MalaPackage {
  const items: PackageItem[] = [];
  for (const cat of CATEGORIES.map((c) => c.id).filter((id) => req.categories.includes(id))) {
    const free = allVendors().filter((v) => v.category === cat && inPlace(v, req.place) && isFree(v, req.dateKey));
    if (!free.length) continue;
    const pick = req.cheaper.includes(cat)
      ? [...free].sort((a, b) => priceFor(a, guests).amount - priceFor(b, guests).amount)[0]
      : (req.prefer.map((id) => free.find((v) => v.id === id)).find(Boolean) ?? free[0]);
    items.push({ vendor: pick, ...priceFor(pick, guests, undefined, req.kind) });
  }
  const currency = placeCurrency(req.place);
  return { title: req.title, dateKey: req.dateKey, items, total: totalOf(items, currency), currency, place: req.place };
}

/** A package from a list of vendor ids, e.g. a mala saved earlier. */
export function packageFrom(title: string, dateKey: DateKey, vendorIds: string[], guests: number, place?: MalaPlace, kind?: string): MalaPackage {
  const items = vendorsByIds(vendorIds).map((vendor) => ({ vendor, ...priceFor(vendor, guests, undefined, kind) }));
  const currency = placeCurrency(place);
  return { title, dateKey, items, total: totalOf(items, currency), currency, place };
}

/** Everyone in the same category who is free on the package's date: the choices in the swap sheet. */
export function swapOptions(pkg: MalaPackage, vendorId: string): Vendor[] {
  const current = pkg.items.find((i) => i.vendor.id === vendorId)?.vendor;
  if (!current) return [];
  const free = allVendors().filter((v) => v.category === current.category && v.id !== vendorId && inPlace(v, pkg.place) && isFree(v, pkg.dateKey));
  return [current, ...free];
}

/** Swap one vendor for another (by default the next one in the same category who is free that day). */
export function swapVendor(pkg: MalaPackage, vendorId: string, guests: number, toId?: string): MalaPackage {
  const items = pkg.items.map((item) => {
    if (item.vendor.id !== vendorId) return item;
    const free = allVendors().filter((v) => v.category === item.vendor.category && inPlace(v, pkg.place) && isFree(v, pkg.dateKey));
    const next = (toId && free.find((v) => v.id === toId)) || free[(free.findIndex((v) => v.id === vendorId) + 1) % free.length] || item.vendor;
    return { vendor: next, ...priceFor(next, guests) };
  });
  return { ...pkg, items, total: totalOf(items, pkg.currency) };
}

/** Vendors free on a date, across every category. */
export const freeOn = (key: DateKey) => allVendors().filter((v) => isFree(v, key));

/** The lagan date with the most free vendors. */
export function bestDate(laganDates: DateKey[]): DateKey | undefined {
  return [...laganDates].sort((a, b) => freeOn(b).length - freeOn(a).length || a.localeCompare(b))[0];
}

/** Finds "Falgun 16" (or a bare "14th") among the couple's lagan dates. */
function findDate(text: string, laganDates: DateKey[]): DateKey | undefined {
  const lower = text.toLowerCase();
  for (const key of laganDates) {
    const { month, day } = fromKey(key);
    const name = BS_MONTHS[month - 1].toLowerCase();
    if (new RegExp(`${name}\\s*${day}\\b`).test(lower)) return key;
  }
  for (const key of laganDates) {
    if (new RegExp(`\\b${fromKey(key).day}(st|nd|rd|th)?\\b`).test(lower)) return key;
  }
  return undefined;
}

/**
 * Reads a prompt into a request. Falls back to the date with the most free vendors, and to the
 * couple's own list of what they still need.
 */
export function readPrompt(text: string, laganDates: DateKey[], needs: CategoryId[], at?: { celebrationId?: string; place?: MalaPlace; kind?: string }): MalaRequest {
  const lower = text.toLowerCase();
  // "A photographer and makeup on Falgun 11" is about those two; "a garden wedding with a
  // cinematic film" is the whole team, with those wishes.
  const named = namedCategories(text);
  const whole = /\b(wedding|biha|bihe|team|everything|all)\b/.test(lower);
  const categories = new Set<CategoryId>(named.length && !whole ? named : [...(needs.length ? needs : ESSENTIALS), ...named]);
  const prefer: string[] = [];
  const cheaper: CategoryId[] = [];
  let title = 'Your mala';

  if (/garden|lawn|outdoor/.test(lower)) {
    prefer.push('garden-lawn');
    title = 'Garden mala';
  }
  if (/newari|bhoj|feast/.test(lower)) {
    categories.add('catering').add('band');
    prefer.push('newari-feast');
    title = 'Newari bhoj mala';
  }
  if (/everything|all of it|every category/.test(lower)) {
    ESSENTIALS.forEach((c) => categories.add(c));
    title = 'Everything mala';
  }
  if (/cinematic|film/.test(lower)) prefer.push('candid-cinematic');
  if (/simple|minimal/.test(lower)) prefer.push('mandap-floral');
  if (/cheap|budget|under|save/.test(lower)) cheaper.push(...CATEGORIES.map((c) => c.id));
  if (/lake|pokhara/.test(lower)) prefer.unshift('lakeside-resort');

  const dateKey = findDate(text, laganDates) ?? bestDate(laganDates) ?? '2083-11-16';

  return { dateKey, categories: [...categories], prefer, cheaper, title, celebrationId: at?.celebrationId, place: at?.place, kind: at?.kind };
}

/** Follow-ups under a package. */
export type FollowUp = { label: string; apply: (req: MalaRequest) => MalaRequest };

export function followUps(req: MalaRequest, laganDates: DateKey[]): FollowUp[] {
  const other = laganDates.find((k) => k !== req.dateKey);
  const list: FollowUp[] = [];
  if (other) {
    const { month, day } = fromKey(other);
    list.push({ label: `Try ${BS_MONTHS[month - 1]} ${day}`, apply: (r) => ({ ...r, dateKey: other }) });
  }
  if (req.categories.includes('decor') && !req.cheaper.includes('decor')) {
    list.push({ label: 'Cheaper decor', apply: (r) => ({ ...r, cheaper: [...r.cheaper, 'decor'] }) });
  }
  return list;
}

/** One exchange in the Mala chat: what was asked (if anything) and the mala Mala strung for it. */
export type MalaTurn = {
  id: string;
  /** What the couple typed. Empty for a mala strung for them, e.g. at the end of onboarding. */
  prompt: string;
  request: MalaRequest;
  pkg: MalaPackage | null;
  sent: boolean;
  saved: boolean;
  /** What Mala said, when the Mala service answered (it doesn't on the device). */
  reply?: string;
  /** What she couldn't do: a category with nobody free, a total over budget. */
  notes?: string[];
  /** The mala as the database saved it. */
  malaId?: string;
};
