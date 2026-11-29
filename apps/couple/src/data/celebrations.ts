/**
 * A wedding's celebrations, and which place the app is showing. Pure (no stores, no network), so
 * the store, the screens and the tests share it.
 */
import { getEvent, type EventKind } from '@/data/events';
import { countryByCode, currencyFor, kindLabel, type CelebrationKind } from '@/data/world';

import type { DateKey } from '@/lib/bs-calendar';

/**
 * What to call a celebration on a plan. The main one is stored as 'wedding' whatever the plan is,
 * so a pasni was being offered "Wedding in Kathmandu". It takes the ceremony's own name instead;
 * the extras (mehendi, sangeet, a party where we live) keep theirs.
 */
export const celebrationLabel = (c: { kind: CelebrationKind } | undefined, plan: EventKind) =>
  !c || (c.kind === 'wedding' && plan !== 'wedding') ? getEvent(plan).label : kindLabel(c.kind);

/** Where the wedding is: at home in Nepal, where the couple lives, or both. */
export type Plan = 'nepal' | 'abroad' | 'both';

/**
 * One celebration of the wedding, with its own place and date. The wedding at home in Nepal has
 * no date of its own: it uses the pandit's lagan dates. Anything abroad has one date.
 */
export type Celebration = {
  id: string;
  kind: CelebrationKind;
  country: string;
  city: string;
  dateKey?: DateKey;
  guests?: number;
};

let celebrationSeq = 0;
export const newCelebrationId = () => `c-${Date.now().toString(36)}-${celebrationSeq++}`;

/**
 * The celebrations a plan starts with, keeping what the couple already set where it still fits:
 * Nepal is the wedding at home; abroad is the wedding where they live; both is an engagement
 * where they live and the wedding at home.
 */
export function celebrationsFor(plan: Plan, homeCity: string, livesCountry: string, livesCity: string, existing: Celebration[] = []): Celebration[] {
  const keep = (kind: CelebrationKind, country: string, city: string, base: Partial<Celebration> = {}): Celebration => {
    const found = existing.find((c) => c.kind === kind && (c.country === 'NP') === (country === 'NP'));
    return { id: found?.id ?? newCelebrationId(), kind, country, city, dateKey: country === 'NP' ? undefined : found?.dateKey, guests: found?.guests ?? base.guests };
  };
  const extras = (core: Celebration[]) => existing.filter((c) => !core.some((k) => k.id === c.id) && !['wedding', 'engagement'].includes(c.kind));
  const abroadCountry = livesCountry && livesCountry !== 'NP' ? livesCountry : 'US';
  const abroadCity = livesCity || countryByCode(abroadCountry).metros[0] || '';
  let core: Celebration[];
  if (plan === 'abroad') core = [keep('wedding', abroadCountry, abroadCity)];
  else if (plan === 'both') core = [keep('engagement', abroadCountry, abroadCity, { guests: 80 }), keep('wedding', 'NP', homeCity)];
  else core = [keep('wedding', 'NP', homeCity)];
  return [...core, ...extras(core)];
}


export type Place = {
  celebration?: Celebration;
  country: string;
  city: string;
  abroad: boolean;
  /** The money this celebration is priced in, and the couple's own (where they live). */
  currency: string;
  homeCurrency: string;
  /** The dates vendors are checked against: lagan dates at home, the one date abroad. */
  dates: DateKey[];
  usesLagan: boolean;
  /** "Engagement in Dallas–Fort Worth". */
  title: string;
};

export type PlaceInputs = {
  celebrations: Celebration[];
  activeCelebration?: string;
  laganDates: DateKey[];
  city: string;
  livesCountry: string;
  /** The ceremony being planned, so the main celebration is called by its own name. */
  kind: EventKind;
};

/** The celebration being shown (or the main one at home) and what follows from it. */
export function placeOf(s: PlaceInputs, id = s.activeCelebration): Place {
  const c = s.celebrations.find((x) => x.id === id) ?? s.celebrations.find((x) => x.country === 'NP') ?? s.celebrations[0];
  const country = c?.country ?? 'NP';
  const city = c?.city ?? s.city;
  const usesLagan = !c?.dateKey;
  return {
    celebration: c,
    country,
    city,
    abroad: country !== 'NP',
    currency: currencyFor(country),
    homeCurrency: currencyFor(s.livesCountry || 'NP'),
    dates: usesLagan ? s.laganDates : [c!.dateKey!],
    usesLagan,
    title: `${celebrationLabel(c, s.kind)} in ${city}`,
  };
}
