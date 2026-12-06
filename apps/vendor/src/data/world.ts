/**
 * Where Nepali weddings happen: Nepal, and the countries and cities where Nepalis live.
 * Places abroad are named metros ("Dallas–Fort Worth"), the same words vendors pick, so a couple
 * and a vendor match without anyone sharing an address. Kept identical in both apps.
 */

export type CountryCode = string;
export type Country = { code: CountryCode; name: string; currency: string; metros: string[] };

export const NEPAL: Country = { code: 'NP', name: 'Nepal', currency: 'NPR', metros: [] };

/** Where Nepalis abroad most often live, with the metros vendors can pick. */
/**
 * For now Sayapatri lists businesses in Nepal only, priced in rupees. Vendors abroad (USD, GBP,
 * AUD) and travelling abroad come back by turning this on.
 */
export const VENDORS_ABROAD = false;

export const ABROAD: Country[] = [
  { code: 'US', name: 'United States', currency: 'USD', metros: ['Dallas–Fort Worth', 'New York', 'San Francisco Bay Area', 'Washington DC', 'Boston', 'Seattle', 'Chicago', 'Houston', 'Austin', 'Denver', 'Columbus', 'Pittsburgh', 'Baltimore', 'Atlanta', 'Los Angeles'] },
  { code: 'GB', name: 'United Kingdom', currency: 'GBP', metros: ['London', 'Reading', 'Aldershot & Farnborough', 'Ashford', 'Birmingham'] },
  { code: 'AU', name: 'Australia', currency: 'AUD', metros: ['Sydney', 'Melbourne', 'Brisbane', 'Perth', 'Adelaide', 'Canberra'] },
  { code: 'CA', name: 'Canada', currency: 'CAD', metros: ['Toronto', 'Vancouver', 'Calgary', 'Montreal'] },
  { code: 'JP', name: 'Japan', currency: 'JPY', metros: ['Tokyo', 'Osaka', 'Nagoya'] },
  { code: 'KR', name: 'South Korea', currency: 'KRW', metros: ['Seoul', 'Busan'] },
  { code: 'QA', name: 'Qatar', currency: 'QAR', metros: ['Doha'] },
  { code: 'AE', name: 'UAE', currency: 'AED', metros: ['Dubai', 'Abu Dhabi'] },
];

export const ALL_COUNTRIES: Country[] = [NEPAL, ...ABROAD];
export const countryByCode = (code: CountryCode | undefined | null): Country => ALL_COUNTRIES.find((c) => c.code === code) ?? NEPAL;
export const countryByName = (name: string | undefined | null): Country | undefined => ALL_COUNTRIES.find((c) => c.name === name);
export const currencyFor = (code: CountryCode | undefined | null) => countryByCode(code).currency;

/** The valley is one place: a Lalitpur vendor works a Kathmandu wedding. Mirrors public.same_area. */
const VALLEY = ['Kathmandu', 'Lalitpur', 'Bhaktapur'];
export const sameArea = (a: string, b: string) => a === b || (VALLEY.includes(a) && VALLEY.includes(b));

export type Reach = 'local' | 'country' | 'abroad';

/** Does a vendor work a celebration in this place? Mirrors public.vendor_serves. */
export function serves(v: { country?: string; area: string; reach?: Reach; category: string }, country: CountryCode, city: string): boolean {
  if (v.category === 'video_invites') return true;
  const home = v.country ?? 'NP';
  if (home === country) return v.reach === 'country' || v.reach === 'abroad' || sameArea(v.area, city);
  return v.reach === 'abroad';
}

/** What can be posted to a couple abroad. Mirrors public.vendor_ships. */
export const SHIPPABLE = ['cards', 'bridal_wear', 'groom_wear', 'jewellery', 'gifts'];
export const ships = (v: { shipsAbroad?: boolean; category: string }) => Boolean(v.shipsAbroad) && SHIPPABLE.includes(v.category);

// ---------------------------------------------------------------------------------------------
// Money
// ---------------------------------------------------------------------------------------------

/** Rupees per unit. Approximate (November 2026); the database's fx_rates replaces these when signed in. */
export const FX: Record<string, number> = {
  NPR: 1, USD: 150, GBP: 190, EUR: 162, AUD: 98, CAD: 108, JPY: 1.0, QAR: 41, AED: 41, KRW: 0.11, INR: 1.6,
};

const SYMBOL: Record<string, string> = {
  NPR: 'Rs\u00A0', USD: '$', GBP: '£', EUR: '€', AUD: 'A$', CAD: 'C$', JPY: '¥', KRW: '₩', INR: '₹', QAR: 'QAR\u00A0', AED: 'AED\u00A0',
};

/** Indian grouping for rupees (5,40,000), thousands elsewhere (1,200). */
export function groupAmount(n: number, currency = 'NPR'): string {
  const s = String(Math.round(n));
  if (currency !== 'NPR' && currency !== 'INR') return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (s.length <= 3) return s;
  return `${s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${s.slice(-3)}`;
}

/** "Rs 5,40,000", "$1,200", "£950". */
// A non-breaking space, so “Rs” never ends one line with the number on the next.
export const money = (n: number, currency = 'NPR') => `${SYMBOL[currency] ?? `${currency}\u00A0`}${groupAmount(n, currency)}`;
export const currencySymbol = (currency = 'NPR') => (SYMBOL[currency] ?? currency).trim();

export function convert(n: number, from = 'NPR', to = 'NPR', rates: Record<string, number> = FX): number {
  if (from === to) return n;
  return (n * (rates[from] ?? FX[from] ?? 1)) / (rates[to] ?? FX[to] ?? 1);
}

/** A rounded, friendly conversion for "about $3,600": two significant figures. */
export function roughly(n: number, currency: string): string {
  const digits = Math.max(0, String(Math.round(n)).length - 2);
  const r = Math.round(n / 10 ** digits) * 10 ** digits;
  return `about ${money(r, currency)}`;
}

// ---------------------------------------------------------------------------------------------
// Celebrations
// ---------------------------------------------------------------------------------------------

export type CelebrationKind = 'wedding' | 'engagement' | 'mehendi' | 'haldi' | 'sangeet' | 'reception' | 'party';
export const CELEBRATION_KINDS: { id: CelebrationKind; label: string; ne: string }[] = [
  { id: 'wedding', label: 'Wedding', ne: 'बिहे' },
  { id: 'engagement', label: 'Engagement', ne: 'सगाई' },
  { id: 'mehendi', label: 'Mehendi', ne: 'मेहन्दी' },
  { id: 'haldi', label: 'Haldi', ne: 'हल्दी' },
  { id: 'sangeet', label: 'Sangeet', ne: 'संगीत' },
  { id: 'reception', label: 'Reception', ne: 'रिसेप्सन' },
  { id: 'party', label: 'Party where we live', ne: 'पार्टी' },
];
export const kindLabel = (k: CelebrationKind) => CELEBRATION_KINDS.find((x) => x.id === k)?.label ?? 'Celebration';
export const kindNe = (k: CelebrationKind) => CELEBRATION_KINDS.find((x) => x.id === k)?.ne ?? '';
