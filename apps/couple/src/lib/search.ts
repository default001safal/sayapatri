/**
 * Finding vendors from what a couple types. Pure, so it's tested without the app
 * (search.test.ts). Runs on the phone over the vendors serving their wedding's place.
 *
 *   1. Every word they type has to match something about the vendor: its name, its kind of work
 *      (in English or Nepali, or a word couples use for it), the kind of venue, where it is.
 *   2. A word matches a whole word ("lawn"), or the start of one while they're still typing
 *      ("phot"), or a near miss ("fotographer"). Never the middle of a word: "car" is not "cards".
 *   3. When a word names something exactly ("car": wedding cars), looser matches for it drop out,
 *      even if nobody is listed for it yet, and the result says so.
 *   4. Better matches first: the name over the kind of work over the place. Then the vendors free
 *      on more of their lagan dates, then the better reviewed, then those with more Sayapatri weddings.
 */
import { CATEGORIES, getCategory, type CategoryId, type Vendor } from '@/data/vendors';

/** Other words couples use for each kind of vendor. */
export const ALSO: Record<CategoryId, string> = {
  venue: 'venue hall banquet party palace lawn garden hotel resort bhawan पार्टी प्यालेस ब्याङ्क्वेट हल भवन होटल रिसोर्ट बगैंचा',
  photo: 'photographer photography photo video videographer film cinematic photoshoot prewedding drone फोटो फोटोग्राफर फोटोग्राफी भिडियो भिडियोग्राफर क्यामेरा',
  makeup: 'makeup make-up bridal beauty hair parlour parlor मेकअप ब्युटी ब्यूटी पार्लर',
  mehendi: 'mehendi mehndi henna मेहन्दी मेंहदी',
  catering: 'catering caterer food bhoj bhojan feast khana khanpan भोज भोजन खाना खानपान क्याटरिङ',
  decor: 'decor decoration decorator flowers mandap stage sajawat सजावट डेकोरेसन',
  pandit: 'pandit priest puja purohit pujari guruji पण्डित पंडित पुरोहित पुजारी पूजा',
  band: 'band panche baja naumati dhime पञ्चे पन्चे बाजा नौमती धिमे',
  planner: 'planner coordinator organiser organizer प्लानर',
  astrologer: 'astrologer jyotish jyotishi kundali chinna saait lagan ज्योतिष ज्योतिषी चिना कुण्डली साइत लगन',
  mandap: 'mandap tent pandal canopy मण्डप मंडप टेन्ट',
  flowers: 'flowers florist garland mala phool फूल माला',
  bridal_wear: 'bridal wear lehenga saree sari gown choli लेहेंगा साडी चोलो चोली',
  groom_wear: 'groom daura suruwal suit sherwani topi dhaka दौरा सुरुवाल टोपी ढाका',
  jewellery: 'jewellery jewelry gold gahana tilahari pote ring necklace गहना सुन तिलहरी पोते औंठी',
  cards: 'cards card invitation nimto printing print निम्तो कार्ड',
  video_invites: 'video invite invites ecard digital',
  gifts: 'gifts gift koseli favours favors hamper कोसेली उपहार',
  dj: 'dj sound speakers lights lighting डीजे डिजे',
  singers: 'singer singers live music dohori ghazal गायक गायिका दोहोरी गजल',
  choreography: 'choreographer choreography sangeet dance dancers नाच नृत्य डान्स',
  emcee: 'emcee mc host anchor presenter एमसी उद्घोषक',
  sweets: 'cake cakes mithai sweets dessert sel roti मिठाई केक सेलरोटी',
  photo_booth: 'photo booth photobooth',
  transport: 'car cars doli horse transport limo gaadi gadi गाडी कार डोली घोडा',
  stays: 'stay stays rooms homestay accommodation hotel होमस्टे कोठा',
  reels: 'reels reel tiktok creator content',
};

/** Lowercase words, in any script. "Daura-Suruwal" → ["daura", "suruwal"]. Joiners inside Devanagari don't split a word. */
export const words = (text: string) =>
  text.normalize('NFC').replace(/[\u200c\u200d]/g, '').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);

/** Words that say nothing about which vendor: "a wedding photographer in Pokhara" is about the photographer in Pokhara. */
const FILLER = new Set(
  'a an the and or for in at near of with to my our me best good nice wedding weddings biha bihe vendor vendors service services nepali nepalese ko ka ki lagi ma ra बिहे बिहा विवाह को का की लागि मा र राम्रो'.split(' '),
);

/** What a couple types, without the filler, unless filler is all there is. */
export function meaningful(query: string): string[] {
  const all = words(query);
  const kept = all.filter((w) => !FILLER.has(w));
  return kept.length ? kept : all;
}

const LANGUAGE: Record<string, string> = { ne: 'nepali नेपाली', en: 'english', hi: 'hindi हिन्दी', mai: 'maithili मैथिली', new: 'newari nepal bhasa नेवारी', bho: 'bhojpuri' };

/** Edits between two words (insert, delete, change, swap two letters), stopping past `max`. */
export function distance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, prev2[j - 2] + 1);
      cur[j] = d;
      best = Math.min(best, d);
    }
    if (best > max) return max + 1;
    prev2.splice(0, prev2.length, ...prev);
    prev = cur;
  }
  return prev[b.length];
}

/** How well one typed word matches one word of the vendor's: 1 the same word, 0.6 its start, 0.5 a near miss. */
export function wordMatch(typed: string, word: string): number {
  if (typed === word) return 1;
  // Plurals and endings: "photographers" / "photographer", "cake" / "cakes".
  const [short, long] = typed.length < word.length ? [typed, word] : [word, typed];
  if (short.length >= 4 && long.startsWith(short) && long.length - short.length <= 3) return 1;
  if (typed.length >= 2 && word.startsWith(typed)) return 0.6;
  if (typed.length >= 4) {
    const allowed = typed.length >= 8 ? 2 : 1;
    if (distance(typed, word, allowed) <= allowed) return 0.5;
    // A near miss while still typing: "fotogr" against the start of "photographer".
    if (typed.length >= 5 && word.length > typed.length && distance(typed, word.slice(0, typed.length), 1) <= 1) return 0.4;
  }
  return 0;
}

// The vendor's own words (about, languages, packages) count least, and only for whole words that
// don't name a kind of vendor: "Newari" or "drone" find them; "car" doesn't find "parking for 80 cars".
const FIELD = { name: 3, category: 2.5, also: 2, place: 1.5, text: 1 } as const;
type Field = keyof typeof FIELD;

function fieldsOf(v: Vendor): [Field, string[]][] {
  const c = getCategory(v.category);
  return [
    ['name', words(v.name)],
    ['category', words(`${c.label} ${c.short ?? ''} ${c.ne}`)],
    ['also', words(ALSO[v.category])],
    ['place', words(`${v.area} ${v.place ?? ''} ${v.kind ?? ''}`)],
    ['text', words([v.about ?? '', ...(v.languages ?? []).map((l) => LANGUAGE[l] ?? l), ...(v.packages ?? []).flatMap((p) => [p.name, ...p.includes])].join(' '))],
  ];
}

/** The best a typed word does against a vendor: its score, and whether it was a whole-word match. */
function best(typed: string, fields: [Field, string[]][], namesKind: boolean) {
  let score = 0;
  let whole = false;
  for (const [field, list] of fields) {
    for (const w of list) {
      const m = wordMatch(typed, w);
      if (!m || (field === 'text' && (m !== 1 || namesKind))) continue;
      score = Math.max(score, m * FIELD[field]);
      if (m === 1) whole = true;
    }
  }
  return { score, whole };
}

/** Kinds of vendor a word names outright: "car" names wedding cars, "dj" names DJs. */
export function categoriesNamed(typed: string): CategoryId[] {
  return CATEGORIES.filter((c) => [...words(`${c.label} ${c.short ?? ''} ${c.ne}`), ...words(ALSO[c.id])].some((w) => wordMatch(typed, w) === 1)).map((c) => c.id);
}

export type Hit = { vendor: Vendor; score: number; free: number };
export type SearchResult = {
  /** Kinds of vendor, best match first, each with its vendors in order. */
  groups: { category: CategoryId; hits: Hit[] }[];
  /** Kinds the words name outright that nobody here is listed for yet ("car" in Pokhara). */
  missing: CategoryId[];
  /** True when nothing matched exactly and these are near misses ("fotographer"). */
  nearMisses: boolean;
};

export function searchVendors(vendors: Vendor[], query: string, freeOn: (v: Vendor) => number): SearchResult {
  const typed = meaningful(query);
  const empty: SearchResult = { groups: [], missing: [], nearMisses: false };
  if (!typed.length) return empty;
  const named = typed.map(categoriesNamed);

  const scored = vendors.map((vendor) => {
    const fields = fieldsOf(vendor);
    return { vendor, per: typed.map((t, i) => best(t, fields, named[i].length > 0)) };
  });

  // A word that names something exactly, in a vendor or a kind of vendor, drops looser matches.
  const exact = typed.map((t, i) => scored.some((s) => s.per[i].whole) || named[i].length > 0);
  const hits: Hit[] = scored
    .filter((s) => s.per.every((p, i) => p.score > 0 && (!exact[i] || p.whole)))
    .map((s) => {
      let score = s.per.reduce((sum, p) => sum + p.score, 0);
      if (typed.length > 1 && s.vendor.name.toLowerCase().includes(typed.join(' '))) score += 2;
      return { vendor: s.vendor, score, free: freeOn(s.vendor) };
    });

  const order = (a: Hit, b: Hit) =>
    b.score - a.score ||
    b.free - a.free ||
    (b.vendor.rating ?? 0) - (a.vendor.rating ?? 0) ||
    (b.vendor.reviewCount ?? 0) - (a.vendor.reviewCount ?? 0) ||
    (b.vendor.weddings ?? 0) - (a.vendor.weddings ?? 0);

  const groups = CATEGORIES.map((c) => ({ category: c.id, hits: hits.filter((h) => h.vendor.category === c.id).sort(order) }))
    .filter((g) => g.hits.length)
    .sort((a, b) => order(a.hits[0], b.hits[0]));

  // Every typed word names this kind, and nobody here does it yet.
  const missing = CATEGORIES.map((c) => c.id).filter((id) => named.every((list) => list.includes(id)) && !groups.some((g) => g.category === id));

  const nearMisses = hits.length > 0 && !exact.some(Boolean) && scored.every((s) => s.per.every((p) => p.score === 0 || !p.whole));
  return { groups, missing, nearMisses };
}

/** Every kind of vendor a sentence names: "a photographer and makeup on Falgun 11" → photo, makeup. */
export const namedCategories = (text: string): CategoryId[] => [...new Set(meaningful(text).flatMap(categoriesNamed))];
