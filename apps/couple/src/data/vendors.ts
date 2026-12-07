/**
 * SAMPLE DATA — invented vendors, prices and availability for the prototype.
 * Replace with real, verified vendors before showing this to anyone as live listings.
 */
import { useMemo } from 'react';
import { create } from 'zustand';

import type { IconName } from '@/components/Icon';
import type { DateKey } from '@/lib/bs-calendar';
import { servesEvent, type EventKind } from '@/data/events';
import { DEMO } from '@/lib/mode';
import { CITIES } from '@/data/places';
import { CEREMONIES_ABROAD, money, type Reach } from '@/data/world';

export type CategoryId =
  | 'venue' | 'photo' | 'makeup' | 'mehendi' | 'catering' | 'decor' | 'pandit' | 'band'
  | 'planner' | 'astrologer' | 'mandap' | 'flowers' | 'bridal_wear' | 'groom_wear' | 'jewellery'
  | 'cards' | 'video_invites' | 'gifts' | 'dj' | 'singers' | 'choreography' | 'emcee' | 'sweets'
  | 'photo_booth' | 'transport' | 'stays' | 'reels';

export type CategoryGroup = 'essentials' | 'rituals' | 'wear' | 'cards' | 'party' | 'more';
export type Category = {
  id: CategoryId;
  label: string;
  short: string;
  icon: IconName;
  /** Nepali name, for the red line over titles. */
  ne: string;
  group: CategoryGroup;
};

/** The groups on "Everyone your wedding needs", in order, with their Nepali names. */
export const CATEGORY_GROUPS: { id: CategoryGroup; label: string; ne: string }[] = [
  { id: 'essentials', label: 'The essentials', ne: 'मुख्य' },
  { id: 'rituals', label: 'Rituals', ne: 'संस्कार' },
  { id: 'wear', label: 'What you wear', ne: 'लुगा र गहना' },
  { id: 'cards', label: 'Cards and gifts', ne: 'निम्तो र कोसेली' },
  { id: 'party', label: 'The party', ne: 'रमाइलो' },
  { id: 'more', label: 'And the rest', ne: 'अरू' },
];

/** Every kind of vendor. Order here is the order everywhere: grids, search groups, a mala. */
export const CATEGORIES: Category[] = [
  { id: 'venue', label: 'Venues', short: 'Venue', icon: 'china-temple', ne: 'पार्टी प्यालेस', group: 'essentials' },
  { id: 'photo', label: 'Photo & video', short: 'Photo & video', icon: 'camera-01', ne: 'फोटो–भिडियो', group: 'essentials' },
  { id: 'makeup', label: 'Makeup', short: 'Makeup', icon: 'makeup', ne: 'मेकअप', group: 'essentials' },
  { id: 'mehendi', label: 'Mehendi', short: 'Mehendi', icon: 'henna-leaf', ne: 'मेहन्दी', group: 'rituals' },
  { id: 'catering', label: 'Catering', short: 'Catering', icon: 'dish-01', ne: 'क्याटरिङ', group: 'essentials' },
  { id: 'decor', label: 'Decor', short: 'Decor', icon: 'flower', ne: 'डेकोरेसन', group: 'essentials' },
  { id: 'pandit', label: 'Pandit', short: 'Pandit', icon: 'diyo', ne: 'पण्डित', group: 'rituals' },
  { id: 'band', label: 'Panche baja', short: 'Panche baja', icon: 'drum', ne: 'पञ्चे बाजा', group: 'rituals' },
  { id: 'planner', label: 'Planners', short: 'Planner', icon: 'cat-planner', ne: 'वेडिङ प्लानर', group: 'essentials' },
  { id: 'astrologer', label: 'Astrologer', short: 'Astrologer', icon: 'cat-astrologer', ne: 'ज्योतिषी', group: 'rituals' },
  { id: 'mandap', label: 'Mandap & tent', short: 'Mandap', icon: 'cat-mandap', ne: 'मण्डप', group: 'rituals' },
  { id: 'flowers', label: 'Flowers & garlands', short: 'Flowers', icon: 'cat-flowers', ne: 'फूल र माला', group: 'rituals' },
  { id: 'bridal_wear', label: 'Bridal wear', short: 'Bridal wear', icon: 'cat-bridal', ne: 'दुलहीको लुगा', group: 'wear' },
  { id: 'groom_wear', label: 'Daura & suits', short: 'Groom wear', icon: 'cat-groom', ne: 'दौरा–सुरुवाल, सुट', group: 'wear' },
  { id: 'jewellery', label: 'Jewellery', short: 'Jewellery', icon: 'cat-jewellery', ne: 'गहना', group: 'wear' },
  { id: 'cards', label: 'Invitation cards', short: 'Cards', icon: 'cat-cards', ne: 'निम्तो कार्ड', group: 'cards' },
  { id: 'video_invites', label: 'Video invites', short: 'Video invite', icon: 'cat-video', ne: 'भिडियो निम्तो', group: 'cards' },
  { id: 'gifts', label: 'Return gifts', short: 'Return gifts', icon: 'cat-gifts', ne: 'कोसेली', group: 'cards' },
  { id: 'dj', label: 'DJ & sound', short: 'DJ', icon: 'cat-dj', ne: 'डीजे', group: 'party' },
  { id: 'singers', label: 'Live singers', short: 'Singers', icon: 'cat-singers', ne: 'लाइभ गायक', group: 'party' },
  { id: 'choreography', label: 'Sangeet dance', short: 'Choreographer', icon: 'cat-dance', ne: 'कोरियोग्राफी', group: 'party' },
  { id: 'emcee', label: 'Emcee', short: 'Emcee', icon: 'cat-emcee', ne: 'एमसी', group: 'party' },
  { id: 'sweets', label: 'Cake & mithai', short: 'Mithai', icon: 'cat-sweets', ne: 'मिठाई', group: 'party' },
  { id: 'photo_booth', label: 'Photo booth', short: 'Photo booth', icon: 'cat-booth', ne: 'फोटो बुथ', group: 'party' },
  { id: 'transport', label: 'Wedding car & doli', short: 'Car & doli', icon: 'cat-car', ne: 'गाडी र डोली', group: 'more' },
  { id: 'stays', label: 'Guest stays', short: 'Guest stays', icon: 'cat-stay', ne: 'पाहुनाको बास', group: 'more' },
  { id: 'reels', label: 'Reels creator', short: 'Reels', icon: 'cat-reels', ne: 'रिल्स', group: 'more' },
];

/** The eight Mala plans when a couple hasn't said, and the first tiles on Home. */
export const ESSENTIALS: CategoryId[] = ['venue', 'photo', 'makeup', 'mehendi', 'catering', 'decor', 'pandit', 'band'];
/** Kinds that were added with the abroad work, marked "New" for a while. */
export const NEW_CATEGORIES = new Set<CategoryId>(CATEGORIES.slice(8).map((c) => c.id));

export const getCategory = (id: CategoryId) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];

/** Areas as they're written in Nepali. */
export const AREA_NE: Record<string, string> = Object.fromEntries(CITIES);
export const categoryRank = (id: CategoryId) => CATEGORIES.findIndex((c) => c.id === id);

/** free = can take the booking, booked = already taken, pending = hasn't confirmed yet. */
export type Availability = 'free' | 'booked' | 'pending';

/** In the vendor's own currency (`Vendor.currency`). */
export type Price = {
  label: string;
  amount: number;
  unit?: string;
  /** The ceremonies this line is for, when it isn't for all of them ("Full vivah ceremony"). */
  events?: string[];
};

/** A vendor's price lines for this ceremony first; the rest after, so nothing is hidden. */
export const pricesFor = (v: Vendor, kind?: string): Price[] => {
  if (!kind) return v.prices;
  const fits = (p: Price) => !p.events?.length || p.events.includes(kind);
  return [...v.prices.filter(fits), ...v.prices.filter((p) => !fits(p))];
};

/** A tier a vendor offers: a name, a price, what's in it. Mirrors `public.vendor_packages`. */
export type Package = {
  id: string;
  name: string;
  /** In the vendor's currency, per `unit`. */
  price: number;
  /** "plate" multiplies by guests, "piece" by families (guests ÷ 3); "event" is the whole celebration. */
  unit: 'plate' | 'event' | 'piece';
  includes: string[];
  /** Shown as "Most booked". */
  popular?: boolean;
  /** The ceremonies it suits. Left out, it suits any the vendor works. */
  events?: EventKind[];
};

export type PhotoKey = 'lawn' | 'bokeh' | 'palace' | 'courtyard' | 'lake' | 'hall' | 'studio';

export type Vendor = {
  id: string;
  name: string;
  category: CategoryId;
  area: string;
  /** Guests, for venues. */
  capacity?: number;
  /** First price is the headline "From …" price. */
  prices: Price[];
  /** BS month our team last reviewed their photos, past work, social pages and documents. */
  verifiedIn: string;
  /** Placeholder photo until the vendor uploads real ones: an illustration, or the category icon on lokta. */
  photo: PhotoKey | { bg: string; fg: string };
  /** A short sample film, shown as a badge on the photo. */
  film?: string;
  /** Availability the vendor has told us about. Other dates fall back to a sample guess. */
  availability: Record<DateKey, Availability>;
  /** Photos the vendor uploaded, cover first. When there are none, `photo` stands in. */
  photoUrls?: string[];
  /** A short description for the profile. */
  about?: string;
  /** Neighbourhood line on the profile, e.g. "Jhamsikhel, Lalitpur". Defaults to the area. */
  place?: string;
  /** For venues: what kind of place it is (used by the filters). */
  kind?: VenueKind;
  /** Weddings booked through Sayapatri. */
  weddings?: number;
  /** Tiers to choose from. When there are packages, prices hold the extras. */
  packages?: Package[];
  /** Where they're based (ISO code) and how far they go. Nepal and "local" when not given. */
  country?: string;
  reach?: Reach;
  /** What they price in: rupees unless they're abroad. */
  currency?: string;
  /** Cards, clothes, jewellery or gifts they'll post abroad. */
  shipsAbroad?: boolean;
  /** Languages they work in, e.g. ['ne', 'en']. */
  languages?: string[];
  /** What couples said after their weddings: the average out of 5, and how many reviews. */
  rating?: number;
  reviewCount?: number;
  /** SAMPLE ONLY: the sample this listing was seeded from, so its demo photos and offers follow it. Gone once the samples are archived. */
  sampleOf?: string;
  /** The ceremonies this vendor works. Empty or missing: whatever their category usually does. */
  events?: EventKind[];
  /**
   * False for a business we listed ourselves that hasn't signed up yet. Nobody is behind it, so
   * it shows no price, no calendar and no promise of a reply, and a family asks them to join
   * instead of sending a request. True for everyone who runs their own listing.
   */
  joined?: boolean;
  /** How many families have asked this business to join. Shown on its card once a few have. */
  asks?: number;
  /** Trades it's also found under, past its main one (a venue that caters). Premium and Business. */
  also?: CategoryId[];
  /** Other places it works from, past `area`. Business. */
  branches?: { area: string; place?: string }[];
  /** Halls, lawns or teams with their own calendars. `availability` is already their best day. Business. */
  spaces?: { name: string; capacity?: number }[];
  /** When they last touched their calendar (ISO): fresher calendars rank first and say so. */
  calendarUpdatedAt?: string;
  /** Vendors they say they work with. Families who book them see these first. */
  partners?: string[];
};

/** "Updated 3 days ago", or nothing for a calendar we know nothing about. */
export function calendarFreshness(v: Pick<Vendor, 'calendarUpdatedAt'>, now = Date.now()): { days: number; label: string } | undefined {
  if (!v.calendarUpdatedAt) return undefined;
  const days = Math.max(0, Math.floor((now - new Date(v.calendarUpdatedAt).getTime()) / 86400000));
  return { days, label: days === 0 ? 'Calendar updated today' : days === 1 ? 'Calendar updated yesterday' : `Calendar updated ${days} days ago` };
}
/** A calendar touched in the last fortnight. Unknown counts as not fresh. */
export const freshCalendar = (v: Pick<Vendor, 'calendarUpdatedAt'>, now = Date.now()) => (calendarFreshness(v, now)?.days ?? Infinity) <= 14;

/** Whether a vendor is found under a trade: its main one, or one it added. */
export const offers = (v: Pick<Vendor, 'category' | 'also'>, id: string) => v.category === id || Boolean(v.also?.includes(id as CategoryId));
/** Every area a vendor works from: its own and its branches'. */
export const areasOf = (v: Pick<Vendor, 'area' | 'branches'>) => [v.area, ...(v.branches ?? []).map((b) => b.area)];

export const vendorCurrency = (v: Pick<Vendor, 'currency'>) => v.currency ?? 'NPR';

/** Whether this listing has somebody behind it: a price, a calendar and a reply all depend on it. */
export const joined = (v: Pick<Vendor, 'joined'>) => v.joined !== false;

/** How many of these our team has actually checked. The ones we listed ourselves are not among them. */
export const countVerified = (list: Pick<Vendor, 'joined'>[]) => list.filter(joined).length;

/**
 * The line a listing shows in place of its price: what the family can do about it, and that they
 * wouldn't be the first. `mine` is the count the family's own ask returned.
 */
export function askLine(v: Pick<Vendor, 'asks'>, mine?: number): string {
  if (mine) return mine < 2 ? 'You asked them to join' : `You and ${mine - 1} ${mine === 2 ? 'other family' : 'other families'} asked`;
  const n = v.asks ?? 0;
  if (!n) return 'Ask them to join';
  return n === 1 ? '1 family asked them to join' : `${n} families asked them to join`;
}

export const VENUE_KINDS = ['Party palace', 'Garden', 'Hotel', 'Heritage', 'Resort'] as const;
export type VenueKind = (typeof VENUE_KINDS)[number];

/** Areas the filters offer, with their Nepali names. */

const FALGUN_11 = '2083-11-11';
const FALGUN_16 = '2083-11-16';
const FALGUN_20 = '2083-11-20';
/** The demo couple's engagement in Dallas: Saturday 9 January 2027. */
const POUSH_25 = '2083-09-25';

const TINT = {
  rose: { bg: '#F3DDD6', fg: '#8A2A22' },
  marigold: { bg: '#FBE7C6', fg: '#7A4A06' },
  sage: { bg: '#DCE7DD', fg: '#2C5A3F' },
  sky: { bg: '#DFE6EE', fg: '#2D4766' },
  sand: { bg: '#EFE3CF', fg: '#6E5233' },
};

/** SAMPLE ONLY: the vendors demo mode shows, and the source of supabase/seed.sql. */
export const SAMPLE_VENDORS: Vendor[] = [
  {
    id: 'garden-lawn',
    name: 'Garden lawn banquet',
    category: 'venue',
    area: 'Lalitpur',
    capacity: 600,
    prices: [
      { label: 'Per plate', amount: 1800, unit: 'plate' },
      { label: 'Hall + lawn booking', amount: 150000 },
    ],
    place: 'Jhamsikhel, Lalitpur',
    kind: 'Garden',
    weddings: 32,
    packages: [
      { id: 'lawn', name: 'Lawn', price: 1500, unit: 'plate', includes: ['The lawn for one evening', 'Veg buffet, 3 mains', 'Basic stage and lights'] },
      { id: 'classic', name: 'Classic', price: 1800, unit: 'plate', popular: true, events: ['wedding'], includes: ['Lawn and covered hall', 'Veg and non-veg buffet', 'Mandap and bridal room', 'Parking for 80 cars'] },
      { id: 'royal', name: 'Royal', price: 2400, unit: 'plate', includes: ['Everything in Classic', 'Newari bhoj counter', 'Stage and entrance decor', 'Valet parking'] },
    ],
    verifiedIn: 'Kartik 2083',
    photo: 'lawn',
    about: 'A walled garden lawn with a covered hall. Mandap setups, a bridal room and parking for 80 cars. Catering is included in the per-plate price.',
    availability: { [FALGUN_11]: 'booked', [FALGUN_16]: 'free', [FALGUN_20]: 'free' },
    rating: 4.7,
    reviewCount: 3,
  },
  {
    id: 'candid-cinematic',
    name: 'Candid & cinematic studio',
    category: 'photo',
    area: 'Kathmandu',
    prices: [
      { label: 'Per day', amount: 60000, unit: 'day' },
      { label: 'Full wedding, 3 days', amount: 165000 },
    ],
    weddings: 58,
    packages: [
      { id: 'photos', name: 'Photos', price: 60000, unit: 'event', includes: ['One photographer, the whole day', '400 edited photos', 'Online gallery in 3 weeks'] },
      { id: 'photo-film', name: 'Photo + film', price: 120000, unit: 'event', popular: true, includes: ['Two people, two days', '600 edited photos', 'A 4-minute film'] },
      { id: 'full-story', name: 'Full story', price: 220000, unit: 'event', includes: ['Three people, three days', 'Drone and same-day edit', 'Printed album and 10-minute film'] },
    ],
    verifiedIn: 'Ashwin 2083',
    photo: 'bokeh',
    film: '0:48',
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'booked' },
  },
  {
    id: 'bridal-makeup',
    name: 'Rupa bridal studio',
    category: 'makeup',
    area: 'Kathmandu',
    prices: [
      { label: 'Bridal look', amount: 29000 },
      { label: 'Family, per person', amount: 4000, unit: 'person' },
    ],
    weddings: 44,
    packages: [
      { id: 'bride', name: 'Bride', price: 25000, unit: 'event', events: ['wedding'], includes: ['Bridal makeup and hair', 'Saree draping', 'Touch-ups for 4 hours'] },
      { id: 'bride-family', name: 'Bride + family', price: 45000, unit: 'event', popular: true, events: ['wedding'], includes: ['Everything in Bride', 'Makeup for 4 family members', 'A trial a week before'] },
      { id: 'full-day', name: 'Full day', price: 65000, unit: 'event', events: ['wedding'], includes: ['Two looks: ceremony and reception', 'Artist stays all day', 'Family of 6'] },
    ],
    verifiedIn: 'Kartik 2083',
    photo: 'studio',
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'free' },
  },
  {
    id: 'henna-studio',
    name: 'Henna studio',
    category: 'mehendi',
    area: 'Kathmandu',
    prices: [
      { label: 'Bride and family', amount: 15000 },
      { label: 'Guests, per hand', amount: 800, unit: 'hand' },
    ],
    verifiedIn: 'Kartik 2083',
    photo: TINT.sage,
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'free' },
  },
  {
    id: 'mandap-floral',
    name: 'Mandap floral decor',
    category: 'decor',
    area: 'Lalitpur',
    prices: [
      { label: 'Simple mandap + stage', amount: 180000 },
      { label: 'Venue florals', amount: 60000 },
    ],
    verifiedIn: 'Bhadra 2083',
    photo: TINT.marigold,
    availability: { [FALGUN_11]: 'pending', [FALGUN_16]: 'free', [FALGUN_20]: 'free' },
  },
  {
    id: 'panche-baja',
    name: 'Shree panche baja',
    category: 'band',
    area: 'Bhaktapur',
    prices: [
      { label: 'Janti procession', amount: 35000 },
      { label: 'Janti + ceremony', amount: 50000 },
    ],
    verifiedIn: 'Kartik 2083',
    photo: TINT.sky,
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'pending' },
  },
  {
    id: 'riverside-palace',
    name: 'Riverside party palace',
    category: 'venue',
    area: 'Kathmandu',
    capacity: 900,
    prices: [
      { label: 'Per plate', amount: 1500, unit: 'plate' },
      { label: 'Hall booking', amount: 120000 },
    ],
    place: 'Sinamangal, Kathmandu',
    kind: 'Party palace',
    weddings: 41,
    verifiedIn: 'Ashwin 2083',
    photo: 'palace',
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'free' },
  },
  {
    id: 'frames-sujan',
    name: 'Frames by Sujan',
    category: 'photo',
    area: 'Lalitpur',
    prices: [
      { label: 'Per day', amount: 47500, unit: 'day' },
      { label: 'Full wedding, 3 days', amount: 130000 },
    ],
    verifiedIn: 'Kartik 2083',
    photo: TINT.sky,
    availability: { [FALGUN_11]: 'booked', [FALGUN_16]: 'free', [FALGUN_20]: 'free' },
  },
  {
    id: 'himal-films',
    name: 'Himal wedding films',
    category: 'photo',
    area: 'Kathmandu',
    prices: [
      { label: 'Per day', amount: 72000, unit: 'day' },
      { label: 'Same-day edit', amount: 25000 },
    ],
    film: '1:12',
    verifiedIn: 'Bhadra 2083',
    photo: 'lake',
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'free' },
    rating: 4.9,
    reviewCount: 42,
  },
  {
    id: 'patan-light',
    name: 'Patan light studio',
    category: 'photo',
    area: 'Lalitpur',
    prices: [{ label: 'Per day', amount: 38000, unit: 'day' }],
    verifiedIn: 'Ashwin 2083',
    photo: TINT.sand,
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'pending', [FALGUN_20]: 'free' },
  },
  {
    id: 'glow-bridal',
    name: 'Glow bridal lounge',
    category: 'makeup',
    area: 'Lalitpur',
    prices: [
      { label: 'Bridal look', amount: 24000 },
      { label: 'Family, per person', amount: 3500, unit: 'person' },
    ],
    verifiedIn: 'Bhadra 2083',
    photo: 'studio',
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'booked' },
    rating: 4.9,
    reviewCount: 31,
  },
  {
    id: 'phool-decor',
    name: 'Phool decor house',
    category: 'decor',
    area: 'Kathmandu',
    prices: [
      { label: 'Simple mandap + stage', amount: 120000 },
      { label: 'Venue florals', amount: 45000 },
    ],
    verifiedIn: 'Kartik 2083',
    photo: 'bokeh',
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'free' },
    rating: 4.7,
    reviewCount: 24,
  },
  {
    id: 'newari-feast',
    name: 'Newari feast caterers',
    category: 'catering',
    area: 'Bhaktapur',
    prices: [
      { label: 'Per plate', amount: 1200, unit: 'plate' },
      { label: 'Live counter', amount: 30000 },
    ],
    verifiedIn: 'Bhadra 2083',
    photo: 'hall',
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'booked' },
    rating: 4.8,
    reviewCount: 57,
  },
  {
    // SAMPLE: every ceremony needs a pandit, a jyotishi and someone for the flowers and samagri,
    // not just a wedding. Without these a puja or a shraddha had almost nobody to show.
    id: 'ganesh-jyotish',
    name: 'Ganesh jyotish kendra',
    category: 'astrologer',
    area: 'Kathmandu',
    about: 'Saait and china from the patro, read in person or over the phone. Pasni, bratabandha, griha pravesh, vivah and shraddha tithi.',
    prices: [
      { label: 'Saait for one ceremony', amount: 2500 },
      { label: 'China reading, with the printout', amount: 4000 },
    ],
    verifiedIn: 'Mangsir 2083',
    photo: 'courtyard',
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'free' },
    rating: 4.9,
    reviewCount: 34,
  },
  {
    id: 'sayapatri-phool',
    name: 'Sayapatri phool pasal',
    category: 'flowers',
    area: 'Kathmandu',
    about: 'Marigold and makhamali by the mala, and the puja samagri with it. Delivered the morning of, anywhere in the valley.',
    prices: [
      { label: 'Sayapatri mala, each', amount: 350 },
      { label: 'Puja samagri, full set', amount: 2200 },
      { label: 'Gate and doorway flowers', amount: 7500 },
    ],
    verifiedIn: 'Mangsir 2083',
    photo: 'bokeh',
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'free' },
    rating: 4.7,
    reviewCount: 22,
  },
  {
    // SAMPLE ONLY: a business we listed ourselves that hasn't signed up. Here so the demo shows
    // what a family really sees on one — no price, no calendar, nothing it never agreed to.
    id: 'ason-phool',
    name: 'Ason phool pasal',
    category: 'flowers',
    area: 'Kathmandu',
    place: 'Ason, Kathmandu',
    about: 'Marigold, makhamali and sayapatri malas from the Ason market. We found them while looking for people who do this work well — everything beyond that is theirs to tell you.',
    prices: [],
    verifiedIn: '',
    photo: { bg: '#F3E9DC', fg: '#A51C24' },
    availability: {},
    joined: false,
    asks: 3,
  },
  {
    id: 'pandit-ramesh',
    name: 'Pandit Ramesh Sharma',
    category: 'pandit',
    area: 'Lalitpur',
    about: 'Thirty years of pasni, bratabandha, griha pravesh and shraddha. Brings his own samagri list, and explains each step as it goes.',
    prices: [
      { label: 'Pasni or bratabandha', amount: 7000, events: ['pasni', 'bratabandha'] },
      { label: 'Griha pravesh with havan', amount: 11000, events: ['housewarming', 'puja'] },
      { label: 'Shraddha', amount: 5500, events: ['rites'] },
    ],
    verifiedIn: 'Mangsir 2083',
    photo: 'hall',
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'free' },
    rating: 4.9,
    reviewCount: 41,
  },
  {
    id: 'vedic-pandit',
    name: 'Vedic pandit services',
    category: 'pandit',
    area: 'Kathmandu',
    about: 'A team of three pandits for weddings, pasni, bratabandha and pujas at home. The samagri list comes a week before.',
    prices: [
      { label: 'Full vivah ceremony', amount: 21000, events: ['wedding'] },
      { label: 'Swayambar + tika', amount: 9000, events: ['wedding'] },
      { label: 'Pasni or bratabandha', amount: 8500, events: ['pasni', 'bratabandha'] },
      { label: 'Griha pravesh or a puja at home', amount: 9500, events: ['housewarming', 'puja', 'birthday', 'other'] },
      { label: 'Shraddha', amount: 6000, events: ['rites'] },
    ],
    verifiedIn: 'Kartik 2083',
    photo: 'courtyard',
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'free' },
    rating: 4.8,
    reviewCount: 19,
  },
  {
    id: 'lakeside-resort',
    name: 'Lakeside resort',
    category: 'venue',
    area: 'Pokhara',
    capacity: 300,
    prices: [
      { label: 'Per plate', amount: 2200, unit: 'plate' },
      { label: 'Lawn booking', amount: 200000 },
    ],
    place: 'Lakeside, Pokhara',
    kind: 'Resort',
    weddings: 12,
    verifiedIn: 'Ashwin 2083',
    photo: 'lake',
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'free' },
  },
  {
    id: 'heritage-courtyard',
    name: 'Heritage courtyard',
    category: 'venue',
    area: 'Bhaktapur',
    capacity: 400,
    prices: [
      { label: 'Per plate', amount: 2000, unit: 'plate' },
      { label: 'Courtyard booking', amount: 180000 },
    ],
    place: 'Durbar Square, Bhaktapur',
    kind: 'Heritage',
    weddings: 9,
    verifiedIn: 'Kartik 2083',
    photo: 'courtyard',
    about: 'A restored Newari courtyard with carved windows, a pagoda roof and a stage for panche baja. Newari feast caterers on request.',
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'booked', [FALGUN_20]: 'free' },
  },
  {
    id: 'annapurna-hall',
    name: 'Hotel Annapurna hall',
    category: 'venue',
    area: 'Kathmandu',
    capacity: 700,
    prices: [
      { label: 'Per plate', amount: 2600, unit: 'plate' },
      { label: 'Ballroom booking', amount: 250000 },
    ],
    place: 'Durbar Marg, Kathmandu',
    kind: 'Hotel',
    weddings: 27,
    verifiedIn: 'Ashwin 2083',
    photo: 'hall',
    availability: { [FALGUN_11]: 'booked', [FALGUN_16]: 'free', [FALGUN_20]: 'booked' },
  },
  // ---------- Nepali vendors abroad (demo: around Dallas, plus one in London) ----------
  {
    id: 'himal-lens',
    name: 'Himal Lens Studio',
    category: 'photo',
    area: 'Dallas–Fort Worth',
    place: 'Irving, Texas',
    country: 'US',
    reach: 'abroad',
    currency: 'USD',
    languages: ['ne', 'en'],
    prices: [{ label: 'Per day', amount: 1400, unit: 'day' }],
    packages: [
      { id: 'hl-engagement', name: 'Engagement, 4 hours', price: 1200, unit: 'event', events: ['wedding'], includes: ['Photos, edited in 3 weeks', 'A 3-minute film'] },
      { id: 'hl-wedding', name: 'Wedding day', price: 2800, unit: 'event', popular: true, events: ['wedding'], includes: ['Photo + film, two shooters', '10 hours', 'An album of 40 pages'] },
      { id: 'hl-both', name: 'Both, with Nepal travel', price: 4900, unit: 'event', events: ['wedding'], includes: ['Dallas engagement and Kathmandu wedding', 'Flights are extra'] },
    ],
    verifiedIn: 'Kartik 2083',
    photo: 'bokeh',
    about: 'Nepali-speaking photographers in Irving. Engagements around Dallas, and weddings back home in Nepal.',
    availability: { [POUSH_25]: 'free', [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'booked' },
  },
  {
    id: 'sabina-bridal',
    name: 'Sabina Bridal Studio',
    category: 'makeup',
    area: 'Dallas–Fort Worth',
    place: 'Plano, Texas',
    country: 'US',
    reach: 'local',
    currency: 'USD',
    languages: ['ne', 'en', 'hi'],
    prices: [
      { label: 'Bridal look', amount: 350 },
      { label: 'Family, per person', amount: 60, unit: 'person' },
    ],
    verifiedIn: 'Kartik 2083',
    photo: TINT.rose,
    about: 'Nepali bridal makeup in Plano: tilahari, pote and the red sari look, done the way your mother remembers.',
    availability: { [POUSH_25]: 'free' },
  },
  {
    id: 'pandit-hari',
    name: 'Pandit Hari Prasad',
    category: 'pandit',
    area: 'Houston',
    place: 'Houston, Texas',
    country: 'US',
    reach: 'country',
    currency: 'USD',
    languages: ['ne', 'en'],
    prices: [{ label: 'Engagement puja, dakshina from', amount: 251 }],
    verifiedIn: 'Kartik 2083',
    photo: TINT.marigold,
    about: 'Engagement puja, swayambar and the full wedding ceremony, anywhere in the US.',
    availability: { [POUSH_25]: 'free' },
  },
  {
    id: 'london-mehendi',
    name: 'Mehendi by Anjana',
    category: 'mehendi',
    area: 'Aldershot & Farnborough',
    place: 'Aldershot, Hampshire',
    country: 'GB',
    reach: 'country',
    currency: 'GBP',
    languages: ['ne', 'en'],
    prices: [{ label: 'Bride, both hands and feet', amount: 180 }],
    verifiedIn: 'Kartik 2083',
    photo: TINT.sage,
    availability: {},
  },
  // ---------- New kinds of vendor in Nepal ----------
  {
    id: 'lokta-press',
    name: 'Lokta Press',
    category: 'cards',
    area: 'Kathmandu',
    place: 'Thamel, Kathmandu',
    shipsAbroad: true,
    prices: [{ label: 'Per card, handmade lokta', amount: 180, unit: 'piece' }],
    verifiedIn: 'Kartik 2083',
    photo: TINT.sand,
    about: 'Handmade lokta-paper nimto with dhaka borders, in Devanagari and English. Ships to the US, UK and Australia; samples first.',
    availability: {},
  },
  {
    id: 'dhaka-ink',
    name: 'Dhaka & Ink',
    category: 'cards',
    area: 'Lalitpur',
    place: 'Mangal Bazaar, Lalitpur',
    shipsAbroad: true,
    prices: [{ label: 'Per card', amount: 95, unit: 'piece' }],
    verifiedIn: 'Kartik 2083',
    photo: TINT.rose,
    availability: {},
  },
  {
    id: 'nimto-motion',
    name: 'Nimto Motion',
    category: 'video_invites',
    area: 'Kathmandu',
    prices: [{ label: 'Video invite, English + नेपाली', amount: 4500 }],
    verifiedIn: 'Kartik 2083',
    photo: TINT.sky,
    about: 'Video invites for WhatsApp, Viber and Instagram, made online and delivered in a week.',
    availability: {},
  },
  {
    id: 'koseli-house',
    name: 'Koseli House',
    category: 'gifts',
    area: 'Kathmandu',
    shipsAbroad: true,
    prices: [{ label: 'Per family, dhaka pouch + sel roti box', amount: 650, unit: 'piece' }],
    verifiedIn: 'Kartik 2083',
    photo: TINT.marigold,
    availability: {},
  },
  {
    id: 'sangeet-steps',
    name: 'Sangeet Steps',
    category: 'choreography',
    area: 'Kathmandu',
    prices: [{ label: 'Family sangeet, 6 sessions', amount: 35000 }],
    verifiedIn: 'Kartik 2083',
    photo: TINT.sky,
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'free' },
  },
];

// ---------- The vendors this app knows about ----------
// Demo mode starts with the samples. Otherwise it starts empty and fills from the database
// (see data/catalog.ts), and screens that subscribe with useVendors() re-render when it does.

type Catalog = { vendors: Vendor[]; byId: Map<string, Vendor>; loaded: boolean; activeKind?: EventKind };
const index = (vendors: Vendor[]): Catalog => ({ vendors, byId: new Map(vendors.map((v) => [v.id, v])), loaded: true });

export const useCatalog = create<Catalog>(() => (DEMO ? index(SAMPLE_VENDORS) : { vendors: [], byId: new Map(), loaded: false }));

/** Replace the catalog, e.g. after loading from the database. Merges by id so a vendor opened from a link stays known. */
export function setVendors(vendors: Vendor[], { merge = false } = {}) {
  const current = useCatalog.getState().vendors;
  const next = merge ? [...current.filter((v) => !vendors.some((n) => n.id === v.id)), ...vendors] : vendors;
  useCatalog.setState(index(next));
}

/** Every known vendor, for code outside components. */
export const allVendors = () => useCatalog.getState().vendors;
/** Every known vendor, re-rendering when the list changes. */
/**
 * The vendors worth showing for the ceremony being planned. Every screen that lists vendors uses
 * this, so switching from a wedding to a shraddha quietly empties the mandap makers out of
 * Discover, search and browse without any screen knowing why. Pass `all` where the ceremony
 * genuinely doesn't matter.
 */
export const useVendors = (opts?: { all?: boolean }) => {
  const listed = useCatalog((s) => s.vendors);
  const kind = useCatalog((s) => s.activeKind);
  // Businesses outside Nepal stay unlisted while ceremonies abroad are off.
  const vendors = useMemo(() => (CEREMONIES_ABROAD ? listed : listed.filter((v) => (v.country ?? 'NP') === 'NP')), [listed]);
  if (opts?.all) return vendors;
  return vendors.filter((v) => servesEvent(v, kind));
};

/**
 * Which ceremony the catalogue is being read for. The planner keeps this in step (see the bottom
 * of store/planner.ts); the catalogue holds it itself so this file stays free of the app's stores
 * and can be tested on its own.
 */
export const setActiveKind = (kind: EventKind | undefined) => useCatalog.setState({ activeKind: kind });
/** The ceremony being planned, read once — for choosing which of a vendor's photos leads. */
export const activeKind = () => useCatalog.getState().activeKind;
/** One vendor, re-rendering when it arrives. */
export const useVendor = (id: string | undefined) => useCatalog((s) => (id ? s.byId.get(id) : undefined));

export function getVendor(id: string | undefined): Vendor | undefined {
  return id ? useCatalog.getState().byId.get(id) : undefined;
}

export const isVendor = (v: Vendor | undefined): v is Vendor => v !== undefined;

/** Looks up ids, drops unknown ones, and orders them the way the category grid does. */
export function vendorsByIds(ids: string[]): Vendor[] {
  return ids
    .map(getVendor)
    .filter(isVendor)
    .sort((a, b) => categoryRank(a.category) - categoryRank(b.category));
}

/** Days booked through Sayapatri. Sample vendors get a made-up number; real ones show only a real count. */
export const weddingsFor = (v: Vendor): number | undefined =>
  v.weddings ?? (DEMO ? 6 + ([...v.id].reduce((n, c) => n + c.charCodeAt(0), 0) % 30) : undefined);

/**
 * The package a vendor shows first: one named for the celebration (an "Engagement" package for an
 * engagement), else the most booked one, else the first.
 */
export const defaultPackage = (v: Vendor, kind?: string, event?: string) => {
  const list = packagesFor(v, event);
  return (
    (kind && kind !== 'wedding' ? list?.find((p) => p.name.toLowerCase().includes(kind)) : undefined) ??
    list?.find((p) => p.popular) ??
    list?.[0]
  );
};

/** A vendor's packages for this ceremony: one made for a wedding isn't offered for a pasni. All of them if none fit. */
export function packagesFor(v: Vendor, event?: string): Package[] | undefined {
  if (!v.packages || !event) return v.packages;
  const fit = v.packages.filter((p) => !p.events?.length || p.events.includes(event as EventKind));
  return fit.length ? fit : v.packages;
}
export const getPackage = (v: Vendor, id?: string, kind?: string) => (id && v.packages?.find((p) => p.id === id)) || defaultPackage(v, kind);

/** The headline "From …" price: the cheapest package, or the first price. */
export function fromLabel(v: Vendor): string {
  const cheapest = v.packages?.length ? [...v.packages].sort((a, b) => a.price - b.price)[0] : undefined;
  const unitWord = (u?: string) => (u === 'plate' ? 'plate' : u === 'piece' ? (v.category === 'cards' ? 'card' : 'piece') : undefined);
  const price = cheapest ? { amount: cheapest.price, unit: unitWord(cheapest.unit) } : { amount: v.prices[0]?.amount ?? 0, unit: unitWord(v.prices[0]?.unit) ?? v.prices[0]?.unit };
  return `From ${money(price.amount, vendorCurrency(v))}${price.unit ? ` / ${price.unit}` : ''}`;
}

/** The vendors the family's booked vendors say they work with: shown first in every list. */
export function teamOf(vendors: Pick<Vendor, 'id' | 'partners'>[], bookedIds: string[]): Set<string> {
  const booked = new Set(bookedIds);
  return new Set(vendors.filter((v) => booked.has(v.id)).flatMap((v) => v.partners ?? []).filter((id) => !booked.has(id)));
}
