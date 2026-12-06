/**
 * Which celebration the app is showing, and everything that follows from it: the place, the
 * dates to check vendors against, the money to show prices in, and who serves it.
 */
import { useMemo } from 'react';

import type { Vendor } from '@/data/vendors';
import { vendorCurrency } from '@/data/vendors';
import { placeOf, type Place } from '@/data/celebrations';
import { convert, countryByCode, money, roughly, serves, ships , CEREMONIES_ABROAD } from '@/data/world';
import { adChipLabel, adLongLabel, dateLabel, type DateKey } from '@/lib/bs-calendar';
import { useRates } from '@/lib/rates';
import { usePlanner, type Celebration } from '@/store/planner';

export { useRates };

export { placeOf, type Place } from '@/data/celebrations';

/** The place being shown, re-rendering when it changes. */
export function usePlace(id?: string): Place {
  const saved = usePlanner((s) => s.celebrations);
  const celebrations = useMemo(() => inNepalOnly(saved), [saved]);
  const activeCelebration = usePlanner((s) => s.activeCelebration);
  const laganDates = usePlanner((s) => s.laganDates);
  const city = usePlanner((s) => s.city);
  const livesCountry = usePlanner((s) => s.livesCountry);
  const kind = usePlanner((s) => s.kind);
  return useMemo(
    () => placeOf({ celebrations, activeCelebration, laganDates, city, livesCountry, kind }, id ?? activeCelebration),
    [celebrations, activeCelebration, laganDates, city, livesCountry, kind, id],
  );
}

/** Places the couple's celebrations are in, one entry per distinct place, for Home's switch. */
/** While ceremonies abroad are off, only the ones in Nepal (or all, if somehow none are). */
const inNepalOnly = (cs: Celebration[]) => {
  if (CEREMONIES_ABROAD) return cs;
  const home = cs.filter((c) => c.country === 'NP');
  return home.length ? home : cs;
};

export function placesOf(celebrations: Celebration[]): Celebration[] {
  const seen = new Set<string>();
  return inNepalOnly(celebrations).filter((c) => {
    const key = `${c.country}|${c.city}|${c.dateKey ?? 'lagan'}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Vendors who work this place: there already, or who travel to it. */
export const servingPlace = (vendors: Vendor[], place: Pick<Place, 'country' | 'city'>) =>
  vendors.filter((v) => serves(v, place.country, place.city));

/** Vendors elsewhere who'll post what they make (cards, clothes, jewellery, gifts) to this place. */
export const shippingTo = (vendors: Vendor[], place: Pick<Place, 'country'>) =>
  vendors.filter((v) => (v.country ?? 'NP') !== place.country && ships(v));

/** "Dallas–Fort Worth, United States". */
export const placeLine = (country: string, city: string) => (country === 'NP' ? city : `${city}, ${countryByCode(country).name}`);

/** "Sat, Jan 9, 2027" for a date abroad, or the BS label at home. */
export { adLongLabel };

/**
 * How to say one day, decided by the celebration it belongs to, not by whichever place the app
 * is showing: a request for the Dallas engagement says "Jan 9" wherever it turns up.
 */
export const abroadDay = (key: DateKey, celebrations: Celebration[]) =>
  celebrations.some((c) => c.dateKey === key && c.country !== 'NP');

/** "Jan 9" for a day abroad, "Poush 25" at home. `long` gives "Sat, Jan 9, 2027". */
export function dayOf(key: DateKey, celebrations: Celebration[], long = false): string {
  if (!abroadDay(key, celebrations)) return dateLabel(key);
  return long ? adLongLabel(key) : adChipLabel(key);
}

/** `dayOf` bound to the couple's celebrations. */
export function useDay() {
  const celebrations = usePlanner((s) => s.celebrations);
  return useMemo(
    () =>
      Object.assign((key: DateKey, long = false) => dayOf(key, celebrations, long), {
        abroad: (key: DateKey) => abroadDay(key, celebrations),
      }),
    [celebrations],
  );
}

/**
 * A price for the couple: in the vendor's money, with the couple's own beside it when they
 * differ ("$1,200 · about Rs 1,80,000").
 */
export function priceForCouple(amount: number, vendor: Pick<Vendor, 'currency'>, homeCurrency: string, rates = useRates.getState().rates): string {
  const cur = vendorCurrency(vendor);
  const main = money(amount, cur);
  if (cur === homeCurrency) return main;
  return `${main} · ${roughly(convert(amount, cur, homeCurrency, rates), homeCurrency)}`;
}
