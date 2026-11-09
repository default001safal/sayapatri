// Money in more than one currency. Vendors price in their own (rupees in Nepal, dollars in
// Dallas); a mala adds its team up in the celebration's currency using the rates in fx_rates.
// The couple app's src/lib/money.ts formats the same way.

/** The currency each country's celebrations and vendors use. */
export const COUNTRY_CURRENCY: Record<string, string> = {
  NP: 'NPR', US: 'USD', GB: 'GBP', AU: 'AUD', CA: 'CAD', JP: 'JPY', QA: 'QAR', AE: 'AED', KR: 'KRW', IN: 'INR',
  DE: 'EUR', FR: 'EUR', PT: 'EUR', NL: 'EUR', BE: 'EUR', IE: 'EUR',
};
export const currencyFor = (country: string | null | undefined) => COUNTRY_CURRENCY[country ?? 'NP'] ?? 'USD';

const SYMBOL: Record<string, string> = {
  NPR: 'Rs ', USD: '$', GBP: '£', EUR: '€', AUD: 'A$', CAD: 'C$', JPY: '¥', KRW: '₩', INR: '₹', QAR: 'QAR ', AED: 'AED ',
};

/** Indian grouping for rupees (5,40,000), thousands elsewhere (1,200). */
export function amount(n: number, currency = 'NPR'): string {
  const s = String(Math.round(n));
  if (currency !== 'NPR' && currency !== 'INR') return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (s.length <= 3) return s;
  return `${s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${s.slice(-3)}`;
}

/** "Rs 5,40,000", "$1,200", "£950". */
export const money = (n: number, currency = 'NPR') => `${SYMBOL[currency] ?? `${currency} `}${amount(n, currency)}`;

/** Converts between currencies through rupees. Every currency a vendor can price in has a rate (vendors.currency references fx_rates); one without counts as rupees. */
export function convert(n: number, from: string, to: string, rates: Record<string, number>): number {
  if (from === to) return n;
  return (n * (rates[from] ?? 1)) / (rates[to] ?? 1);
}
