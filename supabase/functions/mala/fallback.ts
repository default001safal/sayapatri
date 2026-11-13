// When the model is slow, over its limit or talking nonsense, the couple still gets a mala.
// These are the rules the prototype shipped with: read a few words out of the prompt, then take
// the closest match in each category, cheapest first (the candidate list already arrives that way).

import type { Candidate, Category, ModelReply, Wedding } from './types.ts';
import { wantedCategories } from './validate.ts';

type Hint = { test: RegExp; title?: string; prefer?: (v: Candidate) => boolean; cheapest?: boolean };

const HINTS: Hint[] = [
  { test: /garden|lawn|outdoor|बगैंचा/i, title: 'Garden mala', prefer: (v) => v.kind === 'Garden' || /garden|lawn/i.test(v.name) },
  { test: /newari|bhoj|feast|भोज/i, title: 'Newari bhoj mala', prefer: (v) => /newari|bhoj/i.test(v.name) },
  { test: /lake|pokhara|पोखरा/i, title: 'Lakeside mala', prefer: (v) => /lake|resort/i.test(v.name) || v.area === 'Pokhara' },
  { test: /heritage|courtyard|newa|traditional/i, title: 'Heritage mala', prefer: (v) => v.kind === 'Heritage' || /heritage|courtyard/i.test(v.name) },
  { test: /hotel|banquet|indoor/i, title: 'Hotel mala', prefer: (v) => v.kind === 'Hotel' },
  { test: /cinematic|film|video/i, prefer: (v) => v.category !== 'photo' || /film|cinematic/i.test(v.name) },
  { test: /cheap|budget|afford|save|simple|small|सस्तो/i, title: 'Simple mala', cheapest: true },
];

/** Couples' ratings, pulled toward 4 while there are only a few reviews (the same as mala_candidates). */
export const reviewScore = (v: Candidate) => ((v.rating ?? 0) * (v.review_count ?? 0) + 8) / ((v.review_count ?? 0) + 2);

/** Among those costing at most a fifth more than the cheapest, the best reviewed. `list` is cheapest first. */
export function bestReviewed(list: Candidate[]): Candidate {
  const near = list.filter((v) => v.from_amount <= list[0].from_amount * 1.2);
  return [...near].sort((a, b) => reviewScore(b) - reviewScore(a))[0] ?? list[0];
}

/** A mala built without the model, in the same shape the model would have returned. */
export function fallbackReply(wedding: Wedding, candidates: Candidate[], prompt: string, dateBs: string): ModelReply {
  const hints = HINTS.filter((h) => h.test.test(prompt));
  const title = hints.find((h) => h.title)?.title ?? 'Your mala';

  const picks = wantedCategories(wedding).flatMap((category: Category) => {
    const inCategory = candidates.filter((v) => v.category === category).sort((a, b) => a.from_amount - b.from_amount);
    if (!inCategory.length) return [];
    const preferred = hints.map((h) => h.prefer && inCategory.find(h.prefer)).find(Boolean);
    // Cheapest when they asked for cheap; otherwise the best reviewed within a fifth of the cheapest.
    const cheapest = hints.some((h) => h.cheapest);
    const pick = preferred ?? (cheapest ? inCategory[0] : bestReviewed(inCategory));
    return [{ category, vendor_id: pick.id, package_id: null }];
  });

  const follow = wedding.lagan.filter((d) => d.date_bs !== dateBs).slice(0, 1).map((d) => `Try ${d.label}`);

  return {
    title,
    date_bs: dateBs,
    reply: picks.length
      ? 'Here is a team that is free that day. Swap anyone you do not love, and send every request in one tap.'
      : 'I could not find anyone free on that date. Try another lagan date and I will look again.',
    picks,
    notes: [],
    follow_ups: [...follow, 'Cheaper decor'].slice(0, 2),
  };
}
