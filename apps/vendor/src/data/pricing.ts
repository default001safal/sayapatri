/**
 * Prices and days, the vendor's way: per plate, per piece (one per family) or per wedding; money in
 * their currency; days in BS at home and Gregorian abroad. Pure, so mappers.test.ts can check it.
 */
import { adChipLabel, addDaysBs, dateLabel, toKey, todayBs, type DateKey } from '@/lib/bs-calendar';
import { convert, money, roughly } from '@/data/world';
import type { CoupleRequest, PriceItem, PriceUnit, VendorPackage } from '@/store/business';

/** A day the vendor's way: "Falgun 16" at home, "Jan 9" for a vendor abroad or a celebration abroad. */
export const sayDay = (key: DateKey, ad: boolean) => (ad ? adChipLabel(key) : dateLabel(key));
/** Whether a request's day is said in the Gregorian calendar. */
export const usesAD = (country: string, r?: Pick<CoupleRequest, 'celebration'>) => country !== 'NP' || (r?.celebration?.country ?? 'NP') !== 'NP';

/** Two weeks from today: how long a held date stays held by default. */
export const defaultHoldUntil = (ad = false) => sayDay(toKey(addDaysBs(todayBs(), 14)), ad);

/** Cards and gifts go one per family: guests ÷ 3, rounded up. Same rule as the couple app and Mala. */
export const families = (guests: number) => Math.max(1, Math.ceil(guests / 3));
/** How many of a unit a wedding needs: plates for every guest, pieces for every family, else one. */
export const unitCount = (unit: PriceUnit, guests: number) => (unit === 'plate' ? guests : unit === 'piece' ? families(guests) : 1);
/** What a package costs for a wedding. */
export const packageTotal = (p: VendorPackage, guests: number) => p.price * unitCount(p.unit, guests);
/** " / plate", " / piece", or nothing for a whole-event price. */
export const perUnit = (unit: PriceUnit) => (unit === 'plate' ? ' / plate' : unit === 'piece' ? ' / piece' : '');
/** "Rs 1,800 × 200 guests", "$4 × 100 families". */
export const timesNote = (unit: PriceUnit, amount: number, guests: number, currency: string) =>
  unit === 'plate' ? `${money(amount, currency)} × ${guests} guests` : unit === 'piece' ? `${money(amount, currency)} × ${families(guests)} families` : undefined;

/** "From Rs 1,500 / plate": the cheapest package, else the first price. What couples see on your card. */
export function fromLabel(packages: VendorPackage[], prices: PriceItem[], currency = 'NPR'): string {
  const cheapest = [...packages].sort((a, b) => a.price - b.price)[0];
  const p = cheapest ? { amount: cheapest.price, unit: cheapest.unit } : prices[0];
  if (!p) return 'No prices yet';
  return `From ${money(p.amount, currency)}${perUnit(p.unit)}`;
}

/** A couple's budget band as a vendor abroad reads it: "Rs 20–35 lakh, about $13,000–$23,000". */
export function budgetIn(budget: string, currency: string, short = false): string {
  const m = budget.match(/([\d.]+)(?:\s*[–-]\s*([\d.]+))?\s*lakh/i);
  if (currency === 'NPR' || !m) return budget;
  const lakh = (x: string) => roughly(convert(parseFloat(x) * 100000, 'NPR', currency), currency).replace('about ', '');
  const range = m[2] ? `${lakh(m[1])}–${lakh(m[2])}` : lakh(m[1]);
  // Short, where space is tight: just their money ("≈ $13,000–$23,000").
  return short ? `≈\u00A0${/under/i.test(budget) ? 'under ' : ''}${range}` : `${budget}, about ${range}`;
}

/** The top of a couple's budget, in rupees: "Rs 20–35 lakh" → 35,00,000. */
export function budgetCeiling(budget: string): number | undefined {
  const m = budget.match(/([\d.]+)\s*lakh/i);
  return m ? Math.round(parseFloat(m[1]) * 100000) : undefined;
}

