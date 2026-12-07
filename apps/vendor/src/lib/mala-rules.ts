// A copy of supabase/functions/mala-vendor/tasks.ts, so demo builds (no server) draft the same way.
// Don't edit here: change the function's file and copy it over (src/lib/mala.test.ts checks they match).

// Mala for vendors: what each task asks the model, how its answer is checked, and the drafts made
// by rules when there is no model. Plain TypeScript, so the tests run without Deno.
//
// Mala drafts; the vendor decides. Nothing here writes to the listing. The checks keep Mala to what
// the vendor said: an amount they never gave is dropped, and so are phone numbers, emails and links.

export type Plan = 'free' | 'pro' | 'premium';
export type Task = 'setup' | 'reply' | 'report' | 'caption';
export type Lang = 'en' | 'ne';

/** The plan each task needs. Setting up a listing is free for everyone. */
export const NEEDS: Record<Task, Plan> = { setup: 'free', reply: 'pro', report: 'premium', caption: 'premium' };
const RANK: Record<Plan, number> = { free: 0, pro: 1, premium: 2 };

/** A paid plan past its end date is Free again (the same rule as the apps' planNow). */
export function planNow(plan: Plan | null | undefined, until: string | null | undefined, today = new Date().toISOString().slice(0, 10)): Plan {
  if (!plan || plan === 'free') return 'free';
  return until && until < today ? 'free' : plan;
}
export const allowed = (task: Task, plan: Plan) => RANK[plan] >= RANK[NEEDS[task]];

export const CATEGORIES: Record<string, string> = {
  venue: 'Venue', photo: 'Photo & video', makeup: 'Makeup', mehendi: 'Mehendi', catering: 'Catering', decor: 'Decor', pandit: 'Pandit', band: 'Panche baja',
  planner: 'Wedding planner', astrologer: 'Astrologer', mandap: 'Mandap & tent', flowers: 'Flowers & garlands', bridal_wear: 'Bridal wear', groom_wear: 'Daura & suits',
  jewellery: 'Jewellery', cards: 'Invitation cards', video_invites: 'Video invites', gifts: 'Return gifts', dj: 'DJ & sound', singers: 'Live singers',
  choreography: 'Sangeet dance', emcee: 'Emcee', sweets: 'Cake & mithai', photo_booth: 'Photo booth', transport: 'Wedding car & doli', stays: 'Guest stays', reels: 'Reels creator',
};
export const EVENTS = ['pasni', 'bratabandha', 'wedding', 'housewarming', 'birthday', 'puja', 'rites'] as const;
export type Unit = 'plate' | 'event' | 'piece';
export const defaultUnit = (category: string): Unit => (category === 'catering' || category === 'venue' ? 'plate' : category === 'cards' || category === 'gifts' ? 'piece' : 'event');

const MONTHS: [number, string[]][] = [
  [1, ['baisakh', 'baishakh', 'vaisakh', 'बैशाख', 'वैशाख']],
  [2, ['jestha', 'jeth', 'जेठ', 'जेष्ठ']],
  [3, ['asar', 'asadh', 'ashadh', 'असार', 'आषाढ']],
  [4, ['shrawan', 'saun', 'sawan', 'srawan', 'साउन', 'श्रावण']],
  [5, ['bhadra', 'bhadau', 'भदौ', 'भाद्र']],
  [6, ['asoj', 'ashwin', 'aswin', 'असोज', 'आश्विन']],
  [7, ['kartik', 'kattik', 'कात्तिक', 'कार्तिक']],
  [8, ['mangsir', 'marga', 'मंसिर', 'मङ्सिर']],
  [9, ['poush', 'push', 'pus', 'पुस', 'पौष']],
  [10, ['magh', 'माघ']],
  [11, ['falgun', 'phagun', 'fagun', 'फागुन', 'फाल्गुन']],
  [12, ['chaitra', 'chait', 'चैत', 'चैत्र']],
];
export function monthNumber(name: string): number | null {
  const n = String(name ?? '').trim().toLowerCase();
  for (const [m, names] of MONTHS) if (names.includes(n)) return m;
  return null;
}

// ---------- Cleaning ----------

const NE_DIGITS = '०१२३४५६७८९';
export const asciiDigits = (s: string) => s.replace(/[०-९]/g, (c) => String(NE_DIGITS.indexOf(c)));

/** Plain text: no links, emails or phone numbers (families reach vendors through the app), no runaway length. */
export function clean(text: unknown, max = 600): string {
  let s = String(text ?? '')
    .replace(/https?:\/\/\S+|www\.\S+/gi, '')
    .replace(/\S+@\S+\.\S+/g, '')
    .replace(/(\+?\d[\d\s-]{7,}\d)/g, (m) => (m.replace(/\D/g, '').length >= 8 ? '' : m))
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (s.length > max) {
    const cut = s.slice(0, max);
    const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('। '), cut.lastIndexOf('\n'));
    s = (stop > max * 0.5 ? cut.slice(0, stop + 1) : cut).trim();
  }
  return s;
}

/** Every amount written in a text: "1,200", "1.5 lakh", "२ लाख", "50 hajar", "Rs 35k". */
export function amountsIn(text: string): Set<number> {
  const s = asciiDigits(String(text ?? '')).toLowerCase();
  const out = new Set<number>();
  const re = /(\d[\d,]*(?:\.\d+)?)\s*(lakh|lac|लाख|crore|करोड|k\b|hajar|hazar|हजार)?/g;
  for (const m of s.matchAll(re)) {
    const n = Number(m[1].replace(/,/g, ''));
    if (!Number.isFinite(n)) continue;
    const unit = m[2] ?? '';
    const mult = /lakh|lac|लाख/.test(unit) ? 1e5 : /crore|करोड/.test(unit) ? 1e7 : /k|hajar|hazar|हजार/.test(unit) ? 1e3 : 1;
    out.add(Math.round(n * mult));
  }
  return out;
}

/** True when every amount of 100 or more in `text` is one the vendor gave. */
export function onlyKnownAmounts(text: string, known: Set<number>): boolean {
  for (const n of amountsIn(text)) {
    if (n < 100) continue;
    if (n >= 2000 && n <= 2100) continue; // a year (2083) or an AD year, not a price
    if (!known.has(n)) return false;
  }
  return true;
}

const NEPALI = /[ऀ-ॿ]/g;
export const isMostlyNepali = (s: string) => (s.match(NEPALI)?.length ?? 0) > s.replace(/\s/g, '').length * 0.3;

// ---------- Setup (free) ----------

export type SetupDraft = {
  about_en: string;
  about_ne: string;
  category: string;
  events: string[];
  packages: { name: string; price: number; unit: Unit; includes: string[]; needs_price: boolean }[];
  booked: { month: number; day: number }[];
  /** What Mala would still like to know, to make the page better. */
  missing: string[];
};

export type SetupInput = { text: string; name?: string; category?: string; area?: string };

const EVENT_WORDS: [string, RegExp][] = [
  ['wedding', /\b(wedding|biha|bibaha|vivah|marriage|lagan)\b|बिहे|विवाह|लगन/i],
  ['pasni', /\b(pasni|annaprashan|rice feeding)\b|पास्नी|अन्नप्राशन/i],
  ['bratabandha', /\b(bratabandha|bartabandha|bratbandha|upanayan)\b|ब्रतबन्ध|व्रतबन्ध|बर्तमान/i],
  ['housewarming', /\b(housewarming|griha ?pravesh|ghar ?pravesh)\b|गृहप्रवेश|घरपैसारो/i],
  ['birthday', /\b(birthday|janmadin)\b|जन्मदिन/i],
  ['puja', /\b(puja|pooja|path|havan)\b|पूजा|पाठ|हवन/i],
  ['rites', /\b(shraddha|sraddha|barsi|kriya)\b|श्राद्ध|बर्खी|क्रिया/i],
];

export function validateSetup(raw: unknown, input: SetupInput): SetupDraft {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const known = amountsIn(input.text);
  const category = typeof r.category === 'string' && CATEGORIES[r.category] ? r.category : input.category && CATEGORIES[input.category] ? input.category : 'venue';
  const events = Array.isArray(r.events) ? [...new Set(r.events.filter((e): e is string => typeof e === 'string' && (EVENTS as readonly string[]).includes(e)))] : [];
  const packages = (Array.isArray(r.packages) ? r.packages : []).slice(0, 4).flatMap((p) => {
    if (!p || typeof p !== 'object') return [];
    const o = p as Record<string, unknown>;
    const name = clean(o.name, 40);
    if (!name) return [];
    const unit: Unit = o.unit === 'plate' || o.unit === 'event' || o.unit === 'piece' ? o.unit : defaultUnit(category);
    const price = Number(o.price);
    const real = Number.isFinite(price) && price > 0 && known.has(Math.round(price));
    const includes = (Array.isArray(o.includes) ? o.includes : []).map((x) => clean(x, 60)).filter(Boolean).slice(0, 6);
    return [{ name, price: real ? Math.round(price) : 0, unit, includes, needs_price: !real }];
  });
  const booked = (Array.isArray(r.booked) ? r.booked : []).flatMap((b) => {
    const o = (b ?? {}) as Record<string, unknown>;
    const month = typeof o.month === 'number' ? o.month : monthNumber(String(o.month ?? ''));
    const day = Number(o.day);
    return month && month >= 1 && month <= 12 && Number.isInteger(day) && day >= 1 && day <= 32 ? [{ month, day }] : [];
  });
  return {
    about_en: clean(r.about_en, 700),
    about_ne: clean(r.about_ne, 700),
    category,
    events,
    packages,
    booked: dedupeDays(booked).slice(0, 30),
    missing: (Array.isArray(r.missing) ? r.missing : []).map((x) => clean(x, 110)).filter(Boolean).slice(0, 3),
  };
}

const dedupeDays = (list: { month: number; day: number }[]) => [...new Map(list.map((d) => [`${d.month}-${d.day}`, d])).values()];

/** Booked days written out: "Falgun 12 and 19", "फागुन १२". */
export function bookedIn(text: string): { month: number; day: number }[] {
  const s = asciiDigits(text);
  const out: { month: number; day: number }[] = [];
  for (const [m, names] of MONTHS) {
    for (const name of names) {
      const re = new RegExp(`(?<![a-z\\u0900-\\u097F])${name}\\s+((?:\\d{1,2}(?:\\s*(?:,|and|ra|र|&)\\s*)?)+)`, 'gi');
      for (const hit of s.matchAll(re)) for (const d of hit[1].match(/\d{1,2}/g) ?? []) if (+d >= 1 && +d <= 32) out.push({ month: m, day: +d });
    }
  }
  return dedupeDays(out);
}

/** A first page from the vendor's own words, when there is no model. */
export function setupByRules(input: SetupInput): SetupDraft {
  const text = clean(input.text, 700);
  const category = input.category && CATEGORIES[input.category] ? input.category : 'venue';
  const events = EVENT_WORDS.filter(([, re]) => re.test(input.text)).map(([k]) => k);
  // Guest counts ("100 jana", "300 guests") aren't prices.
  const priceText = asciiDigits(input.text).replace(/\d[\d,]*\s*(jana|janā|guests?|people|pax|log|जना|पाहुना)/gi, '');
  const amounts = [...amountsIn(priceText)].filter((n) => n >= 100 && !(n >= 2000 && n <= 2100));
  const ne = isMostlyNepali(text);
  return {
    about_en: ne ? '' : text.charAt(0).toUpperCase() + text.slice(1),
    about_ne: ne ? text : '',
    category,
    events,
    packages: amounts.length ? [{ name: 'Standard', price: amounts[0], unit: defaultUnit(category), includes: [], needs_price: false }] : [],
    booked: bookedIn(input.text),
    missing: amounts.length ? ['What does each package include?'] : ['What do you charge, and per plate, per piece or for the event?'],
  };
}

// ---------- Reply and quote drafts (Pro) ----------

export type ReplyInput = {
  business: { name: string; category: string };
  request: { ceremony: string; date: string; guests: number; budget?: string; city?: string; free?: boolean; package_id?: string; messages: { from: 'couple' | 'me'; text: string }[] };
  packages: { id: string; name: string; price: number; unit: string; includes?: string[] }[];
  prices: { label: string; amount: number; unit?: string }[];
};
export type ReplyDraft = { text: string; package_id?: string };

const unitWord = (u: string, lang: Lang) => (lang === 'ne' ? (u === 'plate' ? ' प्रति प्लेट' : u === 'piece' ? ' प्रति थान' : '') : u === 'plate' ? ' a plate' : u === 'piece' ? ' each' : '');
const rs = (n: number) => `Rs ${n.toLocaleString('en-IN')}`;

function replyKnown(input: ReplyInput): Set<number> {
  const known = new Set<number>();
  input.packages.forEach((p) => known.add(Math.round(p.price)));
  input.prices.forEach((p) => known.add(Math.round(p.amount)));
  known.add(input.request.guests);
  amountsIn(input.request.date).forEach((n) => known.add(n));
  amountsIn(input.request.budget ?? '').forEach((n) => known.add(n));
  input.request.messages.forEach((m) => amountsIn(m.text).forEach((n) => known.add(n)));
  input.packages.forEach((p) => known.add(Math.round(p.price * (p.unit === 'plate' || p.unit === 'piece' ? input.request.guests : 1))));
  return known;
}

export function validateReply(raw: unknown, input: ReplyInput): ReplyDraft | null {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const text = clean(r.text, 700);
  if (!text || !onlyKnownAmounts(text, replyKnown(input))) return null;
  const pkg = typeof r.package_id === 'string' && input.packages.some((p) => p.id === r.package_id) ? r.package_id : undefined;
  return { text, package_id: pkg };
}

export function replyByRules(input: ReplyInput, lang: Lang): ReplyDraft {
  const q = input.request;
  const pkg = input.packages.find((p) => p.id === q.package_id) ?? [...input.packages].sort((a, b) => a.price - b.price)[0];
  if (lang === 'ne') {
    const parts = [
      `नमस्ते! ${q.date} को ${q.ceremony}का लागि हामीलाई सम्झनुभएकोमा धन्यवाद।`,
      q.free === true ? 'त्यो दिन हामी खाली छौँ।' : q.free === false ? 'त्यो दिन हाम्रो अर्को बुकिङ छ, तर मिलाउन सकिन्छ कि हेर्छु।' : 'मिति हेरेर तुरुन्तै जानकारी दिन्छु।',
      pkg ? `${q.guests} जनाका लागि हाम्रो ${pkg.name} प्याकेज ${rs(pkg.price)}${unitWord(pkg.unit, 'ne')} पर्छ।` : '',
      'मिति होल्ड गरिदिऊँ?',
    ];
    return { text: parts.filter(Boolean).join(' '), package_id: pkg?.id };
  }
  const parts = [
    `Namaste! Thank you for thinking of us for your ${q.ceremony.toLowerCase()} on ${q.date}.`,
    q.free === true ? 'We’re free that day.' : q.free === false ? 'We have another booking that day, but let me see what we can do.' : 'Let me confirm the date and come back to you shortly.',
    pkg ? `For ${q.guests} guests, our ${pkg.name} package is ${rs(pkg.price)}${unitWord(pkg.unit, 'en')}.` : '',
    'Shall I hold the date for you?',
  ];
  return { text: parts.filter(Boolean).join(' '), package_id: pkg?.id };
}

// ---------- Your month, explained (Premium) ----------

export type Stats = { views: number; saves: number; requests: number; replied: number; booked: number };
export type ReportInput = { stats: Stats; photos: number; packages: number; days?: number };
export type ReportDraft = { summary: string; tips: string[] };

export function validateReport(raw: unknown, input: ReportInput): ReportDraft | null {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const summary = clean(r.summary, 500);
  const tips = (Array.isArray(r.tips) ? r.tips : []).map((x) => clean(x, 170)).filter(Boolean).slice(0, 3);
  if (!summary) return null;
  const known = new Set<number>([...Object.values(input.stats), input.photos, input.packages, input.days ?? 30]);
  for (const n of amountsIn(summary + ' ' + tips.join(' '))) if (!known.has(n) && n > 10) return null;
  return { summary, tips };
}

export function reportByRules(input: ReportInput, lang: Lang): ReportDraft {
  const s = input.stats;
  const days = input.days ?? 30;
  const tips: string[] = [];
  const en = lang === 'en';
  if (s.requests > s.replied) tips.push(en ? 'Reply to every request within two hours. Families book whoever answers first.' : 'हरेक अनुरोधको जवाफ दुई घण्टाभित्र दिनुहोस्। परिवारले छिटो जवाफ दिनेलाई नै बुक गर्छन्।');
  if (input.photos < 8) tips.push(en ? 'Add photos from real events. Pages with eight or more photos get far more requests.' : 'वास्तविक कार्यक्रमका फोटो थप्नुहोस्। आठ वा बढी फोटो भएका पेजमा धेरै अनुरोध आउँछन्।');
  if (input.packages < 2) tips.push(en ? 'Add a second package at a different price, so families can compare.' : 'फरक मूल्यको अर्को प्याकेज थप्नुहोस्, ताकि परिवारले तुलना गर्न सकून्।');
  if (s.views > 0 && s.requests === 0) tips.push(en ? 'Families are looking but not asking yet. Check your prices and mark your free dates.' : 'परिवारले हेरिरहेका छन्, तर सोधेका छैनन्। मूल्य र खाली दिनहरू एकपटक हेर्नुहोस्।');
  if (!tips.length) tips.push(en ? 'Post a season offer before the next lagan dates.' : 'अर्को लगनअघि एउटा सिजन अफर राख्नुहोस्।');
  const summary = en
    ? `In the last ${days} days, ${s.views} families opened your page and ${s.saves} saved it. ${s.requests} sent a request: you replied to ${s.replied} and booked ${s.booked}.`
    : `पछिल्लो ${days} दिनमा ${s.views} परिवारले तपाईंको पेज हेरे, ${s.saves} ले सेभ गरे। ${s.requests} ले अनुरोध पठाए, तपाईंले ${s.replied} लाई जवाफ दिनुभयो र ${s.booked} बुक भयो।`;
  return { summary, tips: tips.slice(0, 3) };
}

// ---------- Instagram captions (Premium) ----------

export type CaptionInput = { name: string; category: string; area: string; about: string; events: string[]; packages: { name: string; price: number; unit: string }[] };
export type CaptionDraft = { caption: string; hashtags: string[] };

export function validateCaption(raw: unknown, input: CaptionInput): CaptionDraft | null {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const caption = clean(r.caption, 600);
  if (!caption) return null;
  const known = new Set<number>(input.packages.map((p) => Math.round(p.price)));
  if (!onlyKnownAmounts(caption, known)) return null;
  const hashtags = (Array.isArray(r.hashtags) ? r.hashtags : [])
    .map((h) => String(h ?? '').trim().replace(/^#?/, '#'))
    .filter((h) => /^#[\p{L}\p{M}\p{N}_]{2,30}$/u.test(h))
    .slice(0, 10);
  return { caption, hashtags };
}

const EVENT_EN: Record<string, string> = { wedding: 'weddings', pasni: 'pasni', bratabandha: 'bratabandha', housewarming: 'griha pravesh', birthday: 'birthdays', puja: 'pujas', rites: 'shraddha' };
const EVENT_NE: Record<string, string> = { wedding: 'बिहे', pasni: 'पास्नी', bratabandha: 'व्रतबन्ध', housewarming: 'गृहप्रवेश', birthday: 'जन्मदिन', puja: 'पूजा', rites: 'श्राद्ध' };
const list = (xs: string[], and: string) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${and} ${xs[xs.length - 1]}`);

export function captionByRules(input: CaptionInput, lang: Lang): CaptionDraft {
  const first = clean(input.about, 600).split(/(?<=[.।])\s/)[0] ?? '';
  const tag = (s: string) => '#' + s.replace(/[^\p{L}\p{N}]/gu, '');
  const hashtags = ['#Sayapatri', tag(input.area), tag(CATEGORIES[input.category] ?? 'Nepal'), ...input.events.slice(0, 3).map((e) => tag(EVENT_EN[e] ?? e)), '#NepaliWedding'].filter((h, i, a) => h.length > 2 && a.indexOf(h) === i);
  if (lang === 'ne') {
    const evs = input.events.map((e) => EVENT_NE[e]).filter(Boolean);
    return { caption: [`${input.name} · ${input.area}`, first, evs.length ? `${list(evs, 'र')} को तयारी गर्दै हुनुहुन्छ? हाम्रो काम र मूल्य सयपत्रीमा हेर्नुहोस्, आफ्नो मितिका लागि सिधै अनुरोध पठाउनुहोस्।` : 'हाम्रो काम र मूल्य सयपत्रीमा हेर्नुहोस्, आफ्नो मितिका लागि सिधै अनुरोध पठाउनुहोस्।'].filter(Boolean).join('\n\n'), hashtags };
  }
  const evs = input.events.map((e) => EVENT_EN[e]).filter(Boolean);
  return { caption: [`${input.name}: ${(CATEGORIES[input.category] ?? '').toLowerCase()} in ${input.area}.`, first, `${evs.length ? `Planning ${list(evs, 'or')}? ` : ''}See our work and prices on Sayapatri, and send a request for your date.`].filter(Boolean).join('\n\n'), hashtags };
}

// ---------- What the model is told ----------

const RULES = [
  'You are Mala, Sayapatri’s assistant for vendors: the businesses behind Nepali ceremonies (venues, caterers, pandits, photographers, decorators, panche baja and more).',
  'Answer with one JSON object and nothing else.',
  'Use only what you are given. Never invent prices, years in business, awards, staff numbers, famous clients or guarantees. If something is missing, leave it out or ask for it in "missing".',
  'No phone numbers, emails, links or social handles: families contact vendors inside Sayapatri.',
  'Write Nepali the way a Kathmandu business owner talks to a family: warm, polite (तपाईं), everyday words, Devanagari script. Never translate English word for word; say it the way a Nepali would say it.',
  'English: plain, warm and short. No exclamation marks except one in a greeting.',
].join('\n');

export function messagesFor(task: Task, lang: Lang, payload: unknown): { role: string; content: string }[] {
  const ask: Record<Task, string> = {
    setup: `The vendor described their business in their own words (Nepali, English or both). Write their Sayapatri page. Return {"about_en": string (2 to 4 sentences, English), "about_ne": string (2 to 4 sentences, natural Nepali, written fresh, not a translation), "category": one of ${Object.keys(CATEGORIES).join(', ')}, "events": the ceremonies they work, from ${EVENTS.join(', ')}, "packages": up to 4 of {"name": short, "price": a number the vendor wrote, or 0, "unit": "plate" | "event" | "piece", "includes": up to 6 short items}, "booked": dates they said they are booked, as {"month": Nepali month name in English letters, "day": number}, "missing": up to 3 short questions about what would make the page better}.`,
    reply: `Draft the vendor’s next message to this family about their request, in ${lang === 'ne' ? 'natural Nepali' : 'English'}. Greet them, answer what they last asked, mention the package that fits with its price only if it is in the list, and end by offering to hold the date. Under 90 words. If the date is not free ("free": false), say so kindly. Return {"text": string, "package_id": the id of the package you mention, or null}.`,
    report: `Explain the vendor’s last ${(payload as ReportInput)?.days ?? 30} days on Sayapatri in ${lang === 'ne' ? 'natural Nepali' : 'English'}, in plain words, using only these numbers. Then give up to 3 short, specific things to do next. Return {"summary": string (2 or 3 sentences), "tips": string[]}.`,
    caption: `Write an Instagram caption for this business in ${lang === 'ne' ? 'natural Nepali' : 'English'}: who they are, what they do and for which ceremonies, ending with a line asking families to find them on Sayapatri. Under 80 words. Mention a price only if it is in the list. Return {"caption": string, "hashtags": up to 8 hashtags}.`,
  };
  return [
    { role: 'system', content: RULES },
    { role: 'user', content: `${ask[task]}\n\n${JSON.stringify(payload)}` },
  ];
}

/** The model's answer checked; null means use the rules instead. */
export function check(task: Task, raw: unknown, payload: unknown): unknown | null {
  if (task === 'setup') {
    const d = validateSetup(raw, payload as SetupInput);
    return d.about_en || d.about_ne ? d : null;
  }
  if (task === 'reply') return validateReply(raw, payload as ReplyInput);
  if (task === 'report') return validateReport(raw, payload as ReportInput);
  return validateCaption(raw, payload as CaptionInput);
}

export function byRules(task: Task, lang: Lang, payload: unknown): unknown {
  if (task === 'setup') return setupByRules(payload as SetupInput);
  if (task === 'reply') return replyByRules(payload as ReplyInput, lang);
  if (task === 'report') return reportByRules(payload as ReportInput, lang);
  return captionByRules(payload as CaptionInput, lang);
}
