// Reading the daily rates feed. Pure, so it's tested without the network (rates.test.ts).
//
// The feed is fawazahmed0/currency-api: free, no key, no attribution asked, updated daily from
// several public sources. It's published to two CDNs; we try the second if the first fails.
// Its shape: { "date": "2026-11-12", "usd": { "npr": 150.3, "gbp": 0.748, ... } } — units of
// each currency for one US dollar.

export const FEEDS = [
  'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',
  'https://latest.currency-api.pages.dev/v1/currencies/usd.json',
];

/** The currencies Sayapatri prices in (fx_rates), besides rupees. */
export const WANTED = ['USD', 'GBP', 'EUR', 'AUD', 'CAD', 'JPY', 'KRW', 'QAR', 'AED', 'INR'];

export type Feed = { date?: string; usd?: Record<string, unknown> };

/**
 * Rupees for one unit of each wanted currency, e.g. { USD: 150.3, GBP: 200.9 }. A currency the
 * feed doesn't have, or gives as zero, nonsense or not a number, is left out; the database keeps
 * yesterday's rate for it. Throws only when the feed has no rupee rate at all.
 */
export function toRupees(feed: Feed, wanted = WANTED): Record<string, number> {
  const perUsd = (code: string) => {
    const v = feed.usd?.[code.toLowerCase()];
    return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined;
  };
  const npr = perUsd('NPR');
  if (!npr) throw new Error('The feed has no rupee rate');
  const out: Record<string, number> = {};
  for (const code of wanted) {
    const units = code === 'USD' ? 1 : perUsd(code);
    if (units) out[code] = Math.round((npr / units) * 1e6) / 1e6;
  }
  return out;
}

/** A feed dated more than three days back isn't today's rates (dates are UTC days, so allow the fourth). */
export function fresh(feed: Feed, now = new Date()): boolean {
  if (!feed.date || !/^\d{4}-\d{2}-\d{2}$/.test(feed.date)) return false;
  const age = now.getTime() - new Date(`${feed.date}T00:00:00Z`).getTime();
  return age >= -36e5 * 24 && age < 36e5 * 24 * 4;
}
