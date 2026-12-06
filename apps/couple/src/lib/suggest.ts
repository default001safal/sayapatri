/**
 * Five things to try when search opens, made from the couple's own plan instead of a list of
 * every category: two questions for Mala, two searches for what they still need, and one
 * shortcut that helps at this stage.
 */
import type { IconName } from '@/components/Icon';
import { getCategory, type CategoryId } from '@/data/vendors';
import { dateLabel, type DateKey } from '@/lib/bs-calendar';
import { numberWord } from '@/lib/format';

export type Suggestion =
  | { kind: 'mala'; title: string; sub: string; prompt: string }
  | { kind: 'search'; title: string; sub: string; query: string; date?: DateKey; icon: IconName }
  | { kind: 'allDates'; title: string; sub: string };

export type PlanForSuggestions = {
  dates: DateKey[];
  best?: DateKey;
  needs: CategoryId[];
  /** Kinds of vendor already booked. */
  booked: CategoryId[];
  guests: number;
  city: string;
  abroad: boolean;
  /** The ceremony as a word in a sentence ("pasni"); a wedding's suggestions differ. */
  noun?: string;
  /** Formats a date the way this celebration does (BS at home, "Feb 28" abroad). */
  day?: (key: DateKey) => string;
};

export function suggestionsFor(p: PlanForSuggestions): Suggestion[] {
  const day = p.day ?? dateLabel;
  const best = p.best ?? p.dates[0];
  const open = p.needs.filter((c) => !p.booked.includes(c));
  const out: Suggestion[] = [];

  // 1. The whole team, from Mala.
  if (best) {
    out.push({ kind: 'mala', title: `A full team for ${day(best)}`, sub: 'Mala strings one vendor for everything you still need', prompt: `Everything for ${day(best)}.` });
  }
  // 2. A second, more particular question for Mala.
  if (p.abroad) {
    out.push({ kind: 'mala', title: `A Nepali team near ${p.city}`, sub: 'Pandit, makeup and photos, from Mala', prompt: `A pandit, a makeup artist and a photographer near ${p.city}${best ? ` on ${day(best)}` : ''}.` });
  } else if (open.includes('venue') && (p.noun ?? 'wedding') === 'wedding') {
    out.push({ kind: 'mala', title: `A garden wedding for ${p.guests}`, sub: 'A lawn, a cinematic film and simple decor, from Mala', prompt: `Garden wedding${best ? ` on ${day(best)}` : ''} for ${p.guests} guests. Cinematic film, simple decor.` });
  } else if (p.noun && p.noun !== 'wedding') {
    out.push({ kind: 'mala', title: `A pandit and the bhoj for ${p.guests}`, sub: `Mala keeps a ${p.noun} simple and on budget`, prompt: `A pandit and catering for a ${p.noun}${best ? ` on ${day(best)}` : ''}, for ${p.guests} guests.` });
  } else {
    out.push({ kind: 'mala', title: 'Photos and makeup, good value', sub: 'Mala keeps an eye on the budget', prompt: `A photographer and a makeup artist${best ? ` on ${day(best)}` : ''}, good value.` });
  }
  // 3 and 4. What they still need, free on the best date.
  for (const id of open.filter((c) => c !== 'venue').slice(0, 2)) {
    const c = getCategory(id);
    out.push({ kind: 'search', title: best ? `${c.label} free on ${day(best)}` : c.label, sub: `${c.ne} · in ${p.city}`, query: c.label, date: best, icon: c.icon });
  }
  // 5. Vendors free on every date, while the pandit hasn't settled on one.
  if (p.dates.length > 1) {
    out.push({ kind: 'allDates', title: `Free on all ${numberWord(p.dates.length)} of your dates`, sub: 'Safe picks while the lagan isn’t settled' });
  }
  // Fill to five with the essentials nobody's booked yet (makeup only for a wedding).
  const fill: CategoryId[] = (p.noun ?? 'wedding') === 'wedding' ? ['photo', 'makeup', 'pandit', 'band', 'decor'] : ['pandit', 'catering', 'photo', 'decor', 'venue'];
  for (const id of fill) {
    if (out.length >= 5) break;
    if (p.booked.includes(id) || out.some((s) => s.kind === 'search' && s.query === getCategory(id).label)) continue;
    const c = getCategory(id);
    out.push({ kind: 'search', title: best ? `${c.label} free on ${day(best)}` : c.label, sub: `${c.ne} · in ${p.city}`, query: c.label, date: best, icon: c.icon });
  }
  return out.slice(0, 5);
}
