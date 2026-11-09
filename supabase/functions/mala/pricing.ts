// What a vendor comes to for this wedding, worked out here and never taken from the model.
// These rules are the couple app's `priceFor` in `src/lib/mala.ts`; the two must agree, or a
// mala would change price the moment the app re-rendered it.

import { amount, money } from './money.ts';
import type { Candidate, Package } from './types.ts';

/** Indian grouping: 540000 → "5,40,000". */
export const rupees = (n: number) => amount(n, 'NPR');

/** Cards and gifts go one per family: guests ÷ 3, rounded up. */
export const families = (guests: number) => Math.max(1, Math.ceil(guests / 3));

/**
 * The package a couple asked for, else one named for the celebration (an "Engagement" package for
 * an engagement), else the one marked "Most booked", else the cheapest.
 */
export function choosePackage(vendor: Candidate, packageId?: string | null, kind?: string): Package | undefined {
  const list = vendor.packages ?? [];
  if (!list.length) return undefined;
  if (packageId) {
    const asked = list.find((p) => p.id === packageId);
    if (asked) return asked;
  }
  const named = kind && kind !== 'wedding' ? list.find((p) => p.name.toLowerCase().includes(kind)) : undefined;
  return named ?? list.find((p) => p.popular) ?? [...list].sort((a, b) => a.price - b.price)[0];
}

export type Priced = { amount: number; detail: string; packageId?: string; packageName?: string };

/** In the vendor's own currency. */
export function priceFor(vendor: Candidate, guests: number, packageId?: string | null, kind?: string): Priced {
  const cur = vendor.currency ?? 'NPR';
  const pkg = choosePackage(vendor, packageId, kind);
  if (pkg) {
    if (pkg.unit === 'plate') return { amount: pkg.price * guests, detail: `${pkg.name} · ${guests} guests × ${money(pkg.price, cur)}`, packageId: pkg.id, packageName: pkg.name };
    if (pkg.unit === 'piece') return { amount: pkg.price * families(guests), detail: `${pkg.name} · ${families(guests)} × ${money(pkg.price, cur)}`, packageId: pkg.id, packageName: pkg.name };
    return { amount: pkg.price, detail: pkg.name, packageId: pkg.id, packageName: pkg.name };
  }

  const [first, second] = vendor.prices ?? [];
  if (!first) return { amount: 0, detail: 'Price on request' };
  if (first.unit === 'piece') return { amount: first.amount * families(guests), detail: `${families(guests)} × ${money(first.amount, cur)}` };

  switch (vendor.category) {
    case 'venue':
    case 'catering':
      return first.unit === 'plate'
        ? { amount: first.amount * guests, detail: `${guests} guests × ${money(first.amount, cur)}` }
        : { amount: first.amount, detail: first.label };
    case 'photo':
      // Two days is what most couples book: the ceremony and the reception.
      return first.unit === 'day'
        ? { amount: first.amount * 2, detail: 'Photo + film · 2 days' }
        : { amount: first.amount, detail: first.label };
    case 'makeup':
      return second?.unit === 'person'
        ? { amount: first.amount + second.amount * 4, detail: 'Bride + 4 family' }
        : { amount: first.amount, detail: first.label };
    default:
      return { amount: first.amount, detail: first.label };
  }
}

/** The budget bands the app offers, as a ceiling in rupees. */
const CEILING: Record<string, number> = {
  u10: 1_000_000,
  '10-20': 2_000_000,
  '20-35': 3_500_000,
  '35-50': 5_000_000,
};

/** How far over the couple's budget a total is, or 0 when it fits (or they haven't said). */
export function overBudget(total: number, budget: string): number {
  const ceiling = CEILING[budget];
  return ceiling && total > ceiling ? total - ceiling : 0;
}
