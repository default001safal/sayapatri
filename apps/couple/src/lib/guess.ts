// Reading what someone browses before they have a plan, and guessing — out loud, never silently —
// which ceremony they're planning. Rules, not a model: the signals are few and plain, and a rule
// is instant, free, works offline and can say exactly why it guessed. Pure, so it tests in node.
import type { EventKind } from '@/data/events';
import type { CategoryId } from '@/data/vendors';

export type Signals = {
  /** A ceremony they chose to look at (the tiles on Home, the picker on Discover). */
  picked?: EventKind;
  /** How often each ceremony's own page was opened. */
  kinds: Partial<Record<EventKind, number>>;
  /** How often each kind of vendor was opened or browsed. */
  cats: Partial<Record<CategoryId, number>>;
  /** The ceremony a real story they read was. */
  stories: Partial<Record<EventKind, number>>;
};

export const NO_SIGNALS: Signals = { kinds: {}, cats: {}, stories: {} };

/**
 * Kinds of vendor that only make sense at one ceremony. A pandit is at nearly all of them, so
 * pandits say nothing; a mehendi artist means a wedding.
 */
const ONLY_AT: Partial<Record<CategoryId, EventKind>> = {
  mehendi: 'wedding',
  makeup: 'wedding',
  bridal_wear: 'wedding',
  groom_wear: 'wedding',
  mandap: 'wedding',
  choreography: 'wedding',
  jewellery: 'wedding',
};

export type Guess = {
  kind: EventKind;
  /** They chose it themselves, so the card can just say "Start your plan". */
  chosen: boolean;
  /** One plain line on why we think so, for the card. */
  why: string;
};

const SURE = 3;

/** The ceremony to suggest, or nothing until the signals agree enough to say so. */
export function guess(s: Signals, label: (k: EventKind) => string): Guess | undefined {
  if (s.picked && s.picked !== 'other') return { kind: s.picked, chosen: true, why: `You’re looking at ${label(s.picked).toLowerCase()} ideas` };
  const score = new Map<EventKind, number>();
  const add = (k: EventKind, n: number) => score.set(k, (score.get(k) ?? 0) + n);
  for (const [k, n] of Object.entries(s.kinds)) add(k as EventKind, (n ?? 0) * 2);
  for (const [k, n] of Object.entries(s.stories)) add(k as EventKind, n ?? 0);
  for (const [c, n] of Object.entries(s.cats)) {
    const k = ONLY_AT[c as CategoryId];
    if (k) add(k, n ?? 0);
  }
  score.delete('other');
  const ranked = [...score.entries()].sort((a, b) => b[1] - a[1]);
  const [first, second] = ranked;
  if (!first || first[1] < SURE) return undefined;
  // Two ceremonies neck and neck: don't pick one for them.
  if (second && second[1] * 1.5 > first[1]) return undefined;
  const k = first[0];
  const fromPages = (s.kinds[k] ?? 0) > 0;
  const why = fromPages
    ? `You’ve been reading about ${label(k).toLowerCase()}s`
    : (s.stories[k] ?? 0) > 0 && !Object.keys(s.cats).some((c) => ONLY_AT[c as CategoryId] === k)
      ? `You’ve been reading real ${label(k).toLowerCase()}s`
      : `You’ve been looking at ${label(k).toLowerCase()} vendors`;
  return { kind: k, chosen: false, why };
}

/** One more look at something. Returns new signals; the store keeps them. */
export function noteKind(s: Signals, k: EventKind): Signals {
  return { ...s, kinds: { ...s.kinds, [k]: (s.kinds[k] ?? 0) + 1 } };
}
export function noteCat(s: Signals, c: CategoryId): Signals {
  return { ...s, cats: { ...s.cats, [c]: (s.cats[c] ?? 0) + 1 } };
}
export function noteStory(s: Signals, k: EventKind): Signals {
  return { ...s, stories: { ...s.stories, [k]: (s.stories[k] ?? 0) + 1 } };
}
