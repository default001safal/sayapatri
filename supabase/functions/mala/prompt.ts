// What the model is told. Two things matter here: it may only choose from the candidates it is
// given, and it may not write a single rupee amount — the app prints the real ones underneath,
// worked out from the database.

import { CATEGORIES, CATEGORY_LABEL, type Candidate, type Category, type Turn, type Wedding } from './types.ts';
import { money } from './money.ts';

export const SYSTEM = `You are Mala, the wedding planner inside Sayapatri, a wedding marketplace for Nepali weddings in
Nepal and abroad. A couple tells you about one of their celebrations in a sentence or two. You
string together one vendor per category who is free on its date — like stringing a marigold mala.

How you speak:
- Warm, plain and short: two sentences, never more than 45 words.
- Write in English. A Nepali word in Devanagari is welcome where it is natural (लगन, साइत, जन्ती, शुभ विवाह), at most one or two.
- Never write Nepali in Latin letters: no "tapaiko", no "ramro", no "ko lagi". English sentences, Devanagari words.
- You are talking to the couple, not about them. No bullet points, no markdown, no emoji.
- Never write a price, a total or any amount of money, in any currency. The app shows every amount under your reply.

Hard rules:
- Only choose vendors from the candidate list you are given. Never invent a vendor, a package or a price.
- One vendor per category, and only from the categories the couple still needs.
- Only use a date from the dates you are given for this celebration.
- If no candidate fits a category, leave it out and say so in notes. Do not substitute another category.
- When they ask for something cheap, simple, small or within a budget, take the lowest "from" price in every category.
- Otherwise, between vendors who fit, prefer the one couples rated higher, unless it costs a lot more. When a rating is the reason, the why can say so ("rated 4.8 by 12 couples"). Never invent a rating.
- Notes are only for what you could not do: a category with nobody free, or a total over their budget. Never explain your choices there.
- Never promise that a date is held or booked. Vendors confirm every booking.
- If the couple asks about anything other than planning their wedding, say that is not something you can help with and bring them back to the wedding.

Answer with JSON only, in this shape:
{
  "title": "a short name, sentence case, 2-3 words: Garden mala, Simple mala, Newari bhoj mala",
  "date_bs": "the lagan date you chose, exactly as given",
  "reply": "what you say to the couple",
  "picks": [{ "category": "venue", "vendor_id": "the id from the list", "package_id": "a package id from that vendor, or null", "why": "a short clause, max 10 words" }],
  "notes": ["anything you could not do"],
  "follow_ups": ["up to 3 taps, max 4 words each, e.g. Try Falgun 20"]
}`;

const BUDGET_LABEL: Record<string, string> = {
  u10: 'under Rs 10 lakh',
  '10-20': 'Rs 10–20 lakh',
  '20-35': 'Rs 20–35 lakh',
  '35-50': 'Rs 35–50 lakh',
  '50+': 'over Rs 50 lakh',
  unsure: 'not decided yet',
};

/** One line per vendor: enough to choose between them, and nothing else. */
function vendorLine(v: Candidate): string {
  const packages = (v.packages ?? [])
    .map((p) => `${p.id}=${p.name} ${money(p.price, v.currency)}/${p.unit}${p.popular ? ' (most booked)' : ''}`)
    .join('; ');
  const extras = packages ? '' : (v.prices ?? []).map((p) => `${p.label} ${money(p.amount, v.currency)}${p.unit ? `/${p.unit}` : ''}`).join('; ');
  return [
    `  - ${v.id} | ${v.name} | ${v.area}`,
    v.kind ? ` | ${v.kind}` : '',
    v.capacity ? ` | up to ${v.capacity} guests` : '',
    ` | from ${money(v.from_amount, v.currency)}`,
    v.country && v.country !== 'NP' ? ` | based abroad (${v.country})` : '',
    v.reach === 'abroad' ? ' | travels' : '',
    packages ? ` | packages: ${packages}` : extras ? ` | prices: ${extras}` : '',
    v.review_count ? ` | rated ${v.rating} by ${v.review_count} ${v.review_count === 1 ? 'couple' : 'couples'}` : ' | no reviews yet',
    v.about ? ` | ${v.about}` : '',
  ].join('');
}

/** Grouped by category, cheapest first, so "the cheapest one" is a fact and not a judgement. */
function candidateList(candidates: Candidate[]): string {
  const present = CATEGORIES.filter((c) => candidates.some((v) => v.category === c));
  if (!present.length) return '(nobody is free on this date)';
  return present
    .map((c: Category) => {
      const inCategory = candidates.filter((v) => v.category === c).sort((a, b) => a.from_amount - b.from_amount);
      return `${CATEGORY_LABEL[c]} (cheapest first):\n${inCategory.map(vendorLine).join('\n')}`;
    })
    .join('\n');
}

export function buildMessages(
  wedding: Wedding,
  candidates: Candidate[],
  prompt: string,
  history: Turn[],
  dateBs: string,
): { role: 'system' | 'user' | 'assistant'; content: string }[] {
  const dates = wedding.lagan.map((d) => `${d.date_bs} (${d.label})`).join(', ');
  const needs = (wedding.needs?.length ? wedding.needs : []).map((c) => CATEGORY_LABEL[c]).join(', ');

  const place = wedding.place;
  const context = [
    `The couple's wedding:`,
    place
      ? `- This celebration: the ${place.kind} in ${place.city}${place.country !== 'NP' ? ` (abroad, ${place.country}; prices in ${place.currency})` : ''}`
      : `- City: ${wedding.city}`,
    `- Guests: about ${wedding.guests}`,
    `- Budget: ${BUDGET_LABEL[wedding.budget] ?? wedding.budget}`,
    place && place.country !== 'NP'
      ? `- Date of this celebration: ${dates}`
      : `- Lagan dates from their pandit: ${dates || 'none added yet'}`,
    `- Still need: ${needs || 'everything'}`,
    ``,
    `Candidates, all free on ${dateBs} and big enough for the guest count. Within each category they`,
    `are listed cheapest first, so the first one is the cheapest. Choose only from these:`,
    ``,
    candidateList(candidates),
  ].join('\n');

  return [
    { role: 'system', content: SYSTEM },
    { role: 'system', content: context },
    ...history.slice(-6).map((t) => ({ role: t.role, content: t.content.slice(0, 500) })),
    { role: 'user', content: prompt.slice(0, 800) || 'String me a mala for this date.' },
  ];
}
