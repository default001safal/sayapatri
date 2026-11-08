/**
 * Wedding saait (bibaha lagan) for 2083 BS: 41 days, as published by Hamro Patro and by Ratopati
 * (03 Falgun 2082), which agree day for day. Each day says whether the lagan falls by day, by night or both.
 *   https://www.hamropatro.com/pages/hamropatro-blog/-OlZYUrRU2uC5cyPGGos
 *   https://www.ratopati.com/story/544140/41-marriage-vows-in-2083-bs-when-in-which-month-with-list
 * 2084's list comes out with next year's patro (around Falgun 2083); add it here then.
 */
export type LaganTime = 'day' | 'night' | 'both';

/** year → month (1 = Baisakh … 12 = Chaitra) → day → when the lagan is. */
const SAAIT: Record<number, Record<number, Record<number, LaganTime>>> = {
  2083: {
    1: { 7: 'day', 8: 'both', 22: 'night', 23: 'day', 24: 'night', 25: 'day', 30: 'night', 31: 'day' }, // Baisakh
    3: { 9: 'day', 13: 'day', 14: 'night', 15: 'night', 17: 'day', 18: 'day', 23: 'day' }, // Asar
    8: { 9: 'both', 10: 'both', 16: 'night', 17: 'day', 19: 'night', 24: 'night', 25: 'night', 26: 'day' }, // Mangsir
    10: { 4: 'night', 12: 'night', 15: 'both', 19: 'both', 20: 'both', 27: 'both' }, // Magh
    11: { 3: 'both', 4: 'day', 11: 'day', 12: 'day', 15: 'night', 16: 'day', 17: 'night', 18: 'day', 20: 'both', 25: 'night', 26: 'day', 30: 'night' }, // Falgun
  },
};

/** The saait days in a month, in order. Empty for months with none, or years not published yet. */
export function saaitDays(year: number, month: number): number[] {
  return Object.keys(SAAIT[year]?.[month] ?? {})
    .map(Number)
    .sort((a, b) => a - b);
}

/** Whether a saait day's lagan is by day, by night or both; undefined if it isn't a saait day. */
export function laganTime(year: number, month: number, day: number): LaganTime | undefined {
  return SAAIT[year]?.[month]?.[day];
}

/** Whether the saait list for a year has been published yet. */
export const saaitPublished = (year: number) => year in SAAIT;
