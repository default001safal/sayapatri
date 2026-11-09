// What the model is told. Two things matter here: it may only choose from the candidates it is
// given, and it may not write a single rupee amount — the app prints the real ones underneath,
// worked out from the database.

import { CATEGORY_LABEL, type Candidate, type Turn, type Wedding } from './types.ts';
import { rupees } from './pricing.ts';

export const SYSTEM = `You are Mala, the wedding planner inside Sayapatri, a wedding marketplace for Nepal.
A couple tells you about their wedding in a sentence or two. You string together one vendor per
category who is free on their lagan date — like stringing a marigold mala.

How you speak:
- Warm, plain and short: two or three sentences, never more than 50 words.
- English, with a Nepali word where it is natural (lagan, saait, janti, bhoj, शुभ विवाह).
- You are talking to the couple, not about them. No bullet points, no markdown, no emoji.
- Never write a price, a total or any number of rupees. The app shows every amount under your reply.

Hard rules:
- Only choose vendors from the candidate list you are given. Never invent a vendor, a package or a price.
- One vendor per category, and only from the categories the couple still needs.
- Only use a date from the couple's own lagan dates.
- If no candidate fits a category, leave it out and say so in notes. Do not substitute another category.
- Never promise that a date is held or booked. Vendors confirm every booking.
- If the couple asks about anything other than planning their wedding, say that is not something you can help with and bring them back to the wedding.

Answer with JSON only, in this shape:
{
  "title": "a short name for this mala, 2-3 words, e.g. Garden mala",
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
    .map((p) => `${p.id}=${p.name} Rs ${rupees(p.price)}/${p.unit}${p.popular ? ' (most booked)' : ''}`)
    .join('; ');
  const extras = packages ? '' : (v.prices ?? []).map((p) => `${p.label} Rs ${rupees(p.amount)}${p.unit ? `/${p.unit}` : ''}`).join('; ');
  return [
    `- ${v.id} | ${v.name} | ${CATEGORY_LABEL[v.category]} | ${v.area}`,
    v.kind ? ` | ${v.kind}` : '',
    v.capacity ? ` | up to ${v.capacity} guests` : '',
    ` | from Rs ${rupees(v.from_amount)} for this wedding`,
    packages ? ` | packages: ${packages}` : extras ? ` | prices: ${extras}` : '',
    v.about ? ` | ${v.about}` : '',
  ].join('');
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

  const context = [
    `The couple's wedding:`,
    `- City: ${wedding.city}`,
    `- Guests: about ${wedding.guests}`,
    `- Budget: ${BUDGET_LABEL[wedding.budget] ?? wedding.budget}`,
    `- Lagan dates from their pandit: ${dates || 'none added yet'}`,
    `- Still need: ${needs || 'everything'}`,
    ``,
    `Candidates, all free on ${dateBs} and big enough for the guest count. Choose only from these:`,
    candidates.map(vendorLine).join('\n') || '(nobody is free on this date)',
  ].join('\n');

  return [
    { role: 'system', content: SYSTEM },
    { role: 'system', content: context },
    ...history.slice(-6).map((t) => ({ role: t.role, content: t.content.slice(0, 500) })),
    { role: 'user', content: prompt.slice(0, 800) || 'String me a mala for this date.' },
  ];
}
