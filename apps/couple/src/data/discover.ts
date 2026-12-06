/**
 * Discover: everything about vendors, curated. The shapes here are the ones the database will
 * serve (`collections`, `offers`, `stories`); until then SAMPLE ONLY content stands in, built
 * from the sample vendors so every card opens a real listing.
 *
 * What a couple sees is shaped by their plan: the place and dates being planned, how many
 * guests, and the kinds they still have to book. Kinds they've booked fall to the back.
 */
import type { DemoPhoto } from '@/data/demo-photos';
import { CATEGORIES, ESSENTIALS, getCategory, useVendors, vendorCurrency, type CategoryId, type Package, type Vendor } from '@/data/vendors';
import { CATEGORY_EVENTS, getEvent, type EventKind } from '@/data/events';
import { freeCount } from '@/lib/availability';
import { fromKey, monthName, type DateKey } from '@/lib/bs-calendar';
import { formatMoney } from '@/lib/format';
import { priceFor, reviewScore } from '@/lib/mala';
import type { Place } from '@/data/celebrations';
import { serves, ships } from '@/data/world';

/** A row shows only once it has this many cards; fewer looks like a gap, not a choice. */
export const MIN_ROW = 3;

/** A hero poster: an editorial pick that opens a list, or scrolls to the offers. */
export type Collection = {
  id: string;
  /** NP for couples planning at home, 'abroad' for those planning a celebration abroad. */
  for: 'NP' | 'abroad';
  eyebrow: string;
  title: string;
  sub: string;
  art: DemoPhoto;
  cta: string;
  to: { category?: CategoryId; list?: 'free' | 'ships'; offers?: true };
  /** The ceremonies this belongs to. Left out, it belongs to all of them. */
  kinds?: EventKind[];
};

/** Something a vendor takes off, or adds, for a while. Approved by Sayapatri before it shows, fixed once live. */
export type Offer = {
  id: string;
  vendorId: string;
  /** The package it applies to; without one it's on anything they book. */
  packageId?: string;
  kind: 'percent' | 'amount' | 'extra';
  /** Percent, or an amount in the vendor's money; nothing for an extra. */
  value?: number;
  /** One line: when it applies, or what the extra is. */
  what: string;
  /** The ceremonies it's written for. Left out, it stands for any of them. */
  kinds?: EventKind[];
  /** The last day it can be booked at this price (Bikram Sambat). */
  endsOn: DateKey;
};

/** A wedding our vendors did, told through who did what. Shown only with the couple's yes. */
export type Story = { id: string; couple: string; where: string; when: string; art: DemoPhoto; vendorIds: string[]; note: string; kind: EventKind };

// SAMPLE ONLY: editorial picks. `title` and `sub` of the offers poster are written from the live offers.
const COLLECTIONS: Collection[] = [
  { id: 'season', for: 'NP', eyebrow: 'Lagan season', title: '', sub: '', art: 'lawn', cta: 'See the offers', to: { offers: true } },
  { id: 'heritage', for: 'NP', eyebrow: 'Collection', title: 'Courtyards with\na thousand years', sub: 'Heritage venues in Bhaktapur and Patan for 300 and more', art: 'courtyard', cta: 'See venues', to: { category: 'venue' } },
  { id: 'looks', for: 'NP', eyebrow: 'Bridal', title: 'A look for every\nceremony', sub: 'Makeup artists for the mehendi night, the lagan and the reception', art: 'bride', cta: 'See makeup artists', to: { category: 'makeup' }, kinds: ['wedding'] },
  { id: 'posted', for: 'abroad', eyebrow: 'From home', title: 'Made in Nepal,\nposted to you', sub: 'Invitation cards, clothes and jewellery from makers back home', art: 'cards', cta: 'See who ships', to: { list: 'ships' } },
];

// SAMPLE ONLY: offers from the sample vendors, ending this Poush, Magh and Falgun (2083).
const OFFERS: Offer[] = [
  { id: 'o1', vendorId: 'garden-lawn', packageId: 'classic', kind: 'percent', value: 10, what: 'On Falgun weekdays', endsOn: '2083-10-30' },
  { id: 'o2', vendorId: 'candid-cinematic', packageId: 'photo-film', kind: 'extra', what: 'A pre-wedding shoot, free with Photo + film', endsOn: '2083-09-25', kinds: ['wedding'] },
  { id: 'o3', vendorId: 'bridal-makeup', packageId: 'bride-family', kind: 'amount', value: 5000, what: 'Booked before Poush ends', endsOn: '2083-09-29' },
  { id: 'o4', vendorId: 'newari-feast', kind: 'extra', what: 'A tasting for six at the Bhaktapur kitchen', endsOn: '2083-10-15' },
  { id: 'o5', vendorId: 'phool-decor', kind: 'percent', value: 15, what: 'Mandap and stage, booked together', endsOn: '2083-10-29', kinds: ['wedding'] },
  // Offers that stand for any ceremony, so a pasni or a shraddha isn't shown an empty row.
  { id: 'o8', vendorId: 'patan-light', kind: 'extra', what: 'A second photographer for the morning', endsOn: '2083-11-20' },
  { id: 'o9', vendorId: 'riverside-palace', kind: 'percent', value: 10, what: 'Weekday saait, any ceremony', endsOn: '2083-11-12' },
  { id: 'o11', vendorId: 'himal-films', kind: 'extra', what: 'A short film of the morning, with any package', endsOn: '2083-11-22' },
  { id: 'o10', vendorId: 'phool-decor', kind: 'extra', what: 'Marigold for the gate, with any decor', endsOn: '2083-11-18' },
  { id: 'o6', vendorId: 'henna-studio', kind: 'extra', what: 'Mehendi for the bride’s sisters', endsOn: '2083-11-05' },
  // Ended last year: never shown.
  { id: 'o7', vendorId: 'himal-films', kind: 'percent', value: 10, what: 'Weddings in Magh', endsOn: '2082-10-30' },
];

// SAMPLE ONLY: weddings the sample vendors did.
const STORIES: Story[] = [
  { kind: 'wedding', id: 's1', couple: 'Nisha & Prabin', where: 'Lalitpur', when: 'Falgun 2082', art: 'garlands', note: 'A garden lagan for 350, with the baja leading the janti in.', vendorIds: ['garden-lawn', 'candid-cinematic', 'bridal-makeup', 'mandap-floral', 'panche-baja', 'vedic-pandit'] },
  { kind: 'wedding', id: 's2', couple: 'Sneha & Bibek', where: 'Bhaktapur', when: 'Mangsir 2082', art: 'couple-hands', note: 'A Newari wedding in a courtyard, with a bhoj for 500.', vendorIds: ['heritage-courtyard', 'himal-films', 'newari-feast', 'phool-decor', 'glow-bridal'] },
  { kind: 'wedding', id: 's3', couple: 'Prerana & Aayush', where: 'Pokhara', when: 'Baisakh 2082', art: 'lake', note: 'Vows by the lake, then dinner on the lawn.', vendorIds: ['lakeside-resort', 'himal-films', 'glow-bridal', 'vedic-pandit'] },
  { kind: 'wedding', id: 's4', couple: 'Kriti & Sanjog', where: 'Kathmandu', when: 'Jestha 2082', art: 'couple-red', note: 'A party palace reception after a morning puja at home.', vendorIds: ['riverside-palace', 'patan-light', 'bridal-makeup', 'phool-decor', 'panche-baja'] },
];

/**
 * SAMPLE ONLY: what the spotlight panel says for a few kinds; editors write these. A wedding's
 * words (the lagan, the mehendi night) only go to a wedding; every other ceremony gets its own.
 */
const SPOT_WORDS: Partial<Record<CategoryId, { title: string; sub: string }>> = {
  photo: { title: 'Who’ll film your day?', sub: 'Watch their films, compare packages and ask for your dates in one go.' },
  venue: { title: 'Where will the lagan be?', sub: 'Lawns, palaces and courtyards, with how many each holds and the price a plate.' },
  makeup: { title: 'Three looks, one artist', sub: 'For the mehendi night, the lagan and the reception.' },
};
const SPOT_WORDS_PLAIN: Partial<Record<CategoryId, { title: string; sub: string }>> = {
  photo: { title: 'Who’ll photograph the day?', sub: 'See their work, compare packages and ask for your dates in one go.' },
  venue: { title: 'Where will it be?', sub: 'Halls, lawns and courtyards, with how many each holds and the price a plate.' },
  makeup: { title: 'One artist, the whole morning', sub: 'For the family, before everyone arrives.' },
};

/** The kinds past the eight essentials, as tiles. */
const BEYOND: CategoryId[] = ['cards', 'video_invites', 'gifts', 'choreography', 'sweets', 'transport'];

/** "10% off", "Rs 5,000 off", "Free extra". */
export function offerTag(o: Offer, v: Vendor): string {
  if (o.kind === 'percent') return `${o.value}% off`;
  if (o.kind === 'amount') return `${formatMoney(o.value ?? 0, vendorCurrency(v))} off`;
  return 'Free extra';
}

/** The package's price before and after the offer, when the offer takes money off. */
export function offerPrice(o: Offer, pkg?: Package): { was: number; now: number } | undefined {
  if (!pkg || o.kind === 'extra' || !o.value) return undefined;
  const now = o.kind === 'percent' ? Math.round(pkg.price * (1 - o.value / 100)) : Math.max(0, pkg.price - o.value);
  return { was: pkg.price, now };
}

export const endsLabel = (key: DateKey) => `Ends ${monthName(fromKey(key).month)} ${fromKey(key).day}`;

export type OfferPick = { offer: Offer; vendor: Vendor; pkg?: Package; free: number };
export type PackagePick = { vendor: Vendor; pkg: Package; total: number; offer?: Offer };

/** Monday-to-Sunday week number, so the spotlight turns over once a week for everyone. */
export const weekNumber = (now = Date.now()) => Math.floor((now / 86_400_000 + 3) / 7);

export type DiscoverInput = {
  all: Vendor[];
  place: Place;
  guests: number;
  needs: CategoryId[];
  /** Vendor id to the date they're booked for. */
  booked: Record<string, DateKey>;
  /** Today, as a Bikram Sambat key. */
  today: DateKey;
  week: number;
  /** The ceremony being planned, so the stories match it. */
  kind: EventKind;
};

/** The rows of Discover, worked out from the plan. Pure, so it can be tested. */
export function buildDiscover({ all, place, guests, needs, booked, today, week, kind }: DiscoverInput) {
  // Vendors who work this place, and (abroad) those elsewhere who post what they make.
  const here = all.filter((v) => serves(v, place.country, place.city));
  // Discover is offers, packages and what couples rated — none of which a business we listed
  // ourselves has said a word about. They belong in browse, search and the category pages, where
  // the card says plainly that they haven't joined; the curated rows are for those who have.
  const signed = here.filter((v) => v.joined !== false);
  // Sample offers and weddings point at sample vendors: by id in demo builds, by the sample they
  // were seeded from in the database. Real vendors never match, and archiving the samples ends them.
  const keyOf = (v: Vendor) => v.sampleOf ?? v.id;
  const shippers = all.filter((v) => (v.country ?? 'NP') !== place.country && ships(v));
  const byId = new Map(here.map((v) => [keyOf(v), v]));
  const dates = place.dates;

  // Kinds already booked drop to the back; the ones still to book come first.
  const bookedKinds = new Set(Object.keys(booked).map((id) => all.find((v) => v.id === id)?.category).filter(Boolean) as CategoryId[]);
  const wanted = new Set((needs.length ? needs : ESSENTIALS).filter((c) => !bookedKinds.has(c)));
  const rank = (c: CategoryId) => (wanted.has(c) ? 0 : bookedKinds.has(c) ? 2 : 1);

  // A package made for a wedding (the mandap, the bridal room) isn't offered for another ceremony.
  const fits = (p: Package) => !p.events?.length || p.events.includes(kind);

  // Live offers from vendors here who are free on at least one date (or any, before dates are set).
  const offers: OfferPick[] = OFFERS.filter((o) => o.endsOn >= today && byId.has(o.vendorId) && (!o.kinds || o.kinds.includes(kind)))
    .map((o) => {
      const vendor = byId.get(o.vendorId)!;
      return { offer: o, vendor, pkg: vendor.packages?.find((p) => p.id === o.packageId), free: freeCount(vendor, dates) };
    })
    .filter((x) => !x.pkg || fits(x.pkg))
    .filter((x) => !dates.length || x.free > 0)
    .sort((a, b) => rank(a.vendor.category) - rank(b.vendor.category) || b.free - a.free || a.offer.endsOn.localeCompare(b.offer.endsOn));
  const offerFor = (v: Vendor, pkg?: Package) => offers.find((o) => o.vendor === v && (!o.offer.packageId || o.offer.packageId === pkg?.id))?.offer;

  // One package per vendor: the most booked, else the cheapest; what's still to book first.
  const packages: PackagePick[] = signed
    .filter((v) => v.packages?.some(fits) && !bookedKinds.has(v.category))
    .map((v) => {
      const mine = v.packages!.filter(fits);
      const pkg = mine.find((p) => p.popular) ?? [...mine].sort((a, b) => a.price - b.price)[0];
      return { vendor: v, pkg, total: priceFor(v, guests, pkg.id).amount, offer: offerFor(v, pkg) };
    })
    .sort((a, b) => rank(a.vendor.category) - rank(b.vendor.category) || Number(!!b.offer) - Number(!!a.offer) || reviewScore(b.vendor) - reviewScore(a.vendor));

  // A story needs at least three of its vendors on Sayapatri here to be worth telling — and it has
  // to be the kind of day you're planning. Nobody planning a shraddha wants a row of weddings.
  const stories = STORIES.filter((s) => s.kind === kind)
    .map((s) => ({ story: s, vendors: s.vendorIds.map((id) => byId.get(id)).filter(Boolean) as Vendor[] }))
    .filter((s) => s.vendors.length >= MIN_ROW);

  // The spotlight: an essential still to book with at least three vendors here, turning over weekly.
  const spotKinds = ESSENTIALS.filter((c) => !bookedKinds.has(c) && signed.filter((v) => v.category === c).length >= MIN_ROW).sort((a, b) => rank(a) - rank(b));
  const spotPool = spotKinds.filter((c) => rank(c) === rank(spotKinds[0]));
  const spot = spotPool.length ? spotPool[week % spotPool.length] : undefined;
  const spotlight = spot
    ? {
        category: getCategory(spot),
        ...((kind === 'wedding' ? SPOT_WORDS[spot] : SPOT_WORDS_PLAIN[spot]) ?? {
          title: `The best ${getCategory(spot).label.toLowerCase()} near you`,
          sub: 'Compare packages and ask for your dates in one go.',
        }),
        vendors: signed
          .filter((v) => v.category === spot)
          .sort((a, b) => freeCount(b, dates) - freeCount(a, dates) || reviewScore(b) - reviewScore(a))
          .slice(0, 3),
        total: here.filter((v) => v.category === spot).length,
      }
    : null;

  // Editorial posters for this kind of plan, with their counts filled in; empty ones stay out.
  const firstMonth = dates[0] ? monthName(fromKey(dates[0]).month) : undefined;
  const offerVendors = new Set(offers.map((o) => o.vendor.id)).size;
  const spec = getEvent(kind);
  const collections = COLLECTIONS.filter((c) => c.for === (place.abroad ? 'abroad' : 'NP') && (!c.kinds || c.kinds.includes(kind)))
    .map((c): Collection | null => {
      if (c.to.offers)
        return offerVendors >= MIN_ROW
          ? {
              ...c,
              // "Lagan season" is the wedding season; every other ceremony just sees a busy month.
              eyebrow: kind === 'wedding' ? c.eyebrow : 'Busy season',
              title: `${firstMonth ?? 'This month'} offers,\nfree on your dates`,
              sub: `${offerVendors} vendors are taking something off for your ${spec.noun}`,
            }
          : null;
      if (c.to.category) {
        const n = here.filter((v) => v.category === c.to.category).length;
        return n >= 2 ? { ...c, cta: `${c.cta} · ${n}` } : null;
      }
      if (c.to.list === 'ships') return shippers.length ? c : null;
      return c;
    })
    .filter((c): c is Collection => !!c);

  const offerKinds = new Set(offers.map((o) => o.vendor.category));
  const mine = (id: CategoryId) => (CATEGORY_EVENTS[id] ?? []).includes(kind);
  const bubbles = [...ESSENTIALS, 'cards' as CategoryId].filter(mine).map((id) => ({ category: getCategory(id), offer: offerKinds.has(id) }));

  // The best-scored three in each essential with at least two vendors here, kinds still to book first.
  const topRated = ESSENTIALS.filter(mine).map((id) => ({
    category: getCategory(id),
    vendors: signed
      .filter((v) => v.category === id)
      .sort((a, b) => reviewScore(b) - reviewScore(a))
      .slice(0, 3),
  }))
    .filter((g) => g.vendors.length >= 2)
    .sort((a, b) => rank(a.category.id) - rank(b.category.id));

  const beyond = BEYOND.map((id) => ({ category: getCategory(id), count: here.filter((v) => v.category === id).length })).filter((b) => b.count > 0);

  return {
    place,
    guests,
    collections,
    bubbles,
    offers: offers.length >= MIN_ROW ? offers : [],
    packages: packages.length >= MIN_ROW ? packages : [],
    stories,
    spotlight,
    // A small ceremony has a short catalogue: say so, rather than ending in blank screen.
    sparse: offers.length < MIN_ROW && packages.length < MIN_ROW && topRated.length <= 2,
    topRated,
    beyond: beyond.length >= 2 ? beyond : [],
    total: CATEGORIES.filter((c) => mine(c.id)).length,
  };
}

/** One real wedding and the vendors who made it, for the story screen. */
export function useStory(id: string) {
  const all = useVendors();
  const story = STORIES.find((s) => s.id === id);
  return story ? { story, vendors: story.vendorIds.map((v) => all.find((x) => (x.sampleOf ?? x.id) === v)).filter((v): v is Vendor => !!v) } : undefined;
}
