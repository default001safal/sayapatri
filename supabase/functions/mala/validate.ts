// Everything the model says is treated as a suggestion, not an answer. A pick only survives if the
// vendor was in the candidate list, in the right category, and on one of the couple's own lagan
// dates. Then the rupees are worked out here. Whatever is left over becomes a note the couple sees.

import { priceFor, overBudget, rupees } from './pricing.ts';
import { CATEGORIES, CATEGORY_LABEL, type Candidate, type Category, type Item, type Mala, type ModelReply, type Wedding } from './types.ts';

const isCategory = (x: unknown): x is Category => typeof x === 'string' && (CATEGORIES as string[]).includes(x);

/** One line, no markdown, no made-up rupees (the app prints the real ones under it). */
export function cleanReply(text: unknown, max = 600): string {
  if (typeof text !== 'string') return '';
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_#`>]/g, '')
    .replace(/\b(?:Rs\.?|NPR|रू\.?)\s?\d[\d,]*(?:\.\d+)?(?:\s*(?:lakh|lakhs|लाख))?/gi, 'the amount below')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

const clean = (text: unknown, max: number) =>
  typeof text === 'string' ? text.replace(/\s+/g, ' ').trim().slice(0, max) : '';

/** The categories this couple still wants; everything, if they never said. */
export const wantedCategories = (w: Wedding): Category[] =>
  w.needs?.length ? CATEGORIES.filter((c) => w.needs.includes(c)) : CATEGORIES;

export function buildMala(
  reply: ModelReply,
  candidates: Candidate[],
  wedding: Wedding,
  fallbackDate: string,
  source: 'model' | 'fallback' = 'model',
): Mala {
  const laganKeys = wedding.lagan.map((d) => d.date_bs);
  const dateBs = laganKeys.includes(reply.date_bs ?? '') ? (reply.date_bs as string) : fallbackDate;
  const wanted = wantedCategories(wedding);
  const byId = new Map(candidates.map((c) => [c.id, c]));

  const items: Item[] = [];
  const taken = new Set<Category>();
  for (const pick of reply.picks ?? []) {
    const vendor = byId.get(String(pick?.vendor_id ?? ''));
    if (!vendor) continue;                                   // a vendor we never offered
    if (!isCategory(vendor.category) || taken.has(vendor.category)) continue;  // one per category
    if (!wanted.includes(vendor.category)) continue;         // a category they didn't ask for
    taken.add(vendor.category);
    const priced = priceFor(vendor, wedding.guests, pick?.package_id ?? undefined);
    items.push({
      category: vendor.category,
      vendor_id: vendor.id,
      vendor_name: vendor.name,
      package_id: priced.packageId ?? null,
      package_name: priced.packageName ?? null,
      amount: priced.amount,
      detail: priced.detail,
      why: clean(pick?.why, 90) || undefined,
    });
  }
  items.sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category));

  const total = items.reduce((sum, i) => sum + i.amount, 0);
  const notes: string[] = [];

  // Categories with nobody to offer, so the couple knows it wasn't forgotten.
  const missing = wanted.filter((c) => !taken.has(c));
  const noneFree = missing.filter((c) => !candidates.some((v) => v.category === c));
  if (noneFree.length) {
    notes.push(
      `No ${noneFree.map((c) => CATEGORY_LABEL[c].toLowerCase()).join(', ')} is free on this date yet. Try another lagan date, or ask me to look again later.`,
    );
  }
  for (const note of reply.notes ?? []) {
    const text = cleanReply(note, 160);
    if (text && notes.length < 4) notes.push(text);
  }

  const over = overBudget(total, wedding.budget);
  if (over) notes.push(`This comes to about Rs ${rupees(over)} over your budget. Ask me for a cheaper venue or decor.`);

  return {
    title: clean(reply.title, 40) || 'Your mala',
    date_bs: dateBs,
    items,
    total,
    reply: cleanReply(reply.reply) || 'Here is a team that is free that day.',
    notes,
    follow_ups: (reply.follow_ups ?? []).map((f) => clean(f, 28)).filter(Boolean).slice(0, 3),
    source,
  };
}
