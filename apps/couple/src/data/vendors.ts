/**
 * SAMPLE DATA — invented vendors, prices and availability for the prototype.
 * Replace with real, verified vendors before showing this to anyone as live listings.
 */
import { create } from 'zustand';

import type { IconName } from '@/components/Icon';
import type { DateKey } from '@/lib/bs-calendar';
import { DEMO } from '@/lib/mode';

export type CategoryId =
  | 'venue'
  | 'photo'
  | 'makeup'
  | 'mehendi'
  | 'catering'
  | 'decor'
  | 'pandit'
  | 'band';

export type Category = { id: CategoryId; label: string; short: string; icon: IconName; /** Nepali name, for the red line over titles. */ ne: string };

/** Order here is the order of the category grid on Home and the tiles in onboarding. */
export const CATEGORIES: Category[] = [
  { id: 'venue', label: 'Venues', short: 'Venue', icon: 'china-temple', ne: 'विवाह स्थल' },
  { id: 'photo', label: 'Photo & video', short: 'Photo & video', icon: 'camera-01', ne: 'फोटो र भिडियो' },
  { id: 'makeup', label: 'Makeup', short: 'Makeup', icon: 'makeup', ne: 'मेकअप' },
  { id: 'mehendi', label: 'Mehendi', short: 'Mehendi', icon: 'henna-leaf', ne: 'मेहन्दी' },
  { id: 'catering', label: 'Catering', short: 'Catering', icon: 'dish-01', ne: 'खानपान' },
  { id: 'decor', label: 'Decor', short: 'Decor', icon: 'flower', ne: 'सजावट' },
  { id: 'pandit', label: 'Pandit', short: 'Pandit', icon: 'diyo', ne: 'पण्डित' },
  { id: 'band', label: 'Panche baja', short: 'Panche baja', icon: 'drum', ne: 'पञ्चे बाजा' },
];

export const getCategory = (id: CategoryId) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];

/** Areas as they're written in Nepali. */
export const AREA_NE: Record<string, string> = { Kathmandu: 'काठमाडौं', Lalitpur: 'ललितपुर', Bhaktapur: 'भक्तपुर', Pokhara: 'पोखरा' };
export const categoryRank = (id: CategoryId) => CATEGORIES.findIndex((c) => c.id === id);

/** free = can take the booking, booked = already taken, pending = hasn't confirmed yet. */
export type Availability = 'free' | 'booked' | 'pending';

export type Price = { label: string; amount: number; unit?: string };

/** A tier a vendor offers: a name, a price, what's in it. Mirrors `public.vendor_packages`. */
export type Package = {
  id: string;
  name: string;
  /** Rupees, per `unit`. */
  price: number;
  /** "plate" prices multiply by guests; "event" is the whole wedding. */
  unit: 'plate' | 'event';
  includes: string[];
  /** Shown as "Most booked". */
  popular?: boolean;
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
};

export const VENUE_KINDS = ['Party palace', 'Garden', 'Hotel', 'Heritage', 'Resort'] as const;
export type VenueKind = (typeof VENUE_KINDS)[number];

/** Areas the filters offer, with their Nepali names. */
export const AREAS = ['Kathmandu', 'Lalitpur', 'Bhaktapur', 'Pokhara'] as const;

const FALGUN_11 = '2083-11-11';
const FALGUN_16 = '2083-11-16';
const FALGUN_20 = '2083-11-20';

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
      { id: 'classic', name: 'Classic', price: 1800, unit: 'plate', popular: true, includes: ['Lawn and covered hall', 'Veg and non-veg buffet', 'Mandap and bridal room', 'Parking for 80 cars'] },
      { id: 'royal', name: 'Royal', price: 2400, unit: 'plate', includes: ['Everything in Classic', 'Newari bhoj counter', 'Stage and entrance decor', 'Valet parking'] },
    ],
    verifiedIn: 'Kartik 2083',
    photo: 'lawn',
    about: 'A walled garden lawn with a covered hall. Mandap setups, a bridal room and parking for 80 cars. Catering is included in the per-plate price.',
    availability: { [FALGUN_11]: 'booked', [FALGUN_16]: 'free', [FALGUN_20]: 'free' },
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
      { id: 'photos', name: 'Photos', price: 60000, unit: 'event', includes: ['One photographer, wedding day', '400 edited photos', 'Online gallery in 3 weeks'] },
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
      { id: 'bride', name: 'Bride', price: 25000, unit: 'event', includes: ['Bridal makeup and hair', 'Saree draping', 'Touch-ups for 4 hours'] },
      { id: 'bride-family', name: 'Bride + family', price: 45000, unit: 'event', popular: true, includes: ['Everything in Bride', 'Makeup for 4 family members', 'A trial a week before'] },
      { id: 'full-day', name: 'Full day', price: 65000, unit: 'event', includes: ['Two looks: ceremony and reception', 'Artist stays all day', 'Family of 6'] },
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
    photo: TINT.sky,
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'free' },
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
    photo: TINT.rose,
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'booked' },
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
    photo: TINT.marigold,
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'free' },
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
    photo: TINT.marigold,
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'booked' },
  },
  {
    id: 'vedic-pandit',
    name: 'Vedic pandit services',
    category: 'pandit',
    area: 'Kathmandu',
    prices: [
      { label: 'Full vivah ceremony', amount: 21000 },
      { label: 'Swayambar + tika', amount: 9000 },
    ],
    verifiedIn: 'Kartik 2083',
    photo: TINT.sand,
    availability: { [FALGUN_11]: 'free', [FALGUN_16]: 'free', [FALGUN_20]: 'free' },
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
];

// ---------- The vendors this app knows about ----------
// Demo mode starts with the samples. Otherwise it starts empty and fills from the database
// (see data/catalog.ts), and screens that subscribe with useVendors() re-render when it does.

type Catalog = { vendors: Vendor[]; byId: Map<string, Vendor>; loaded: boolean };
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
export const useVendors = () => useCatalog((s) => s.vendors);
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

export const vendorsIn = (category: CategoryId) => allVendors().filter((v) => v.category === category);

/** Weddings booked through Sayapatri. Sample vendors get a made-up number; real ones show only a real count. */
export const weddingsFor = (v: Vendor): number | undefined =>
  v.weddings ?? (DEMO ? 6 + ([...v.id].reduce((n, c) => n + c.charCodeAt(0), 0) % 30) : undefined);

/** The package a vendor shows first: the most booked one, or the first. */
export const defaultPackage = (v: Vendor) => v.packages?.find((p) => p.popular) ?? v.packages?.[0];
export const getPackage = (v: Vendor, id?: string) => (id && v.packages?.find((p) => p.id === id)) || defaultPackage(v);

/** The headline "From …" price: the cheapest package, or the first price. */
export function fromLabel(v: Vendor): string {
  const cheapest = v.packages?.length ? [...v.packages].sort((a, b) => a.price - b.price)[0] : undefined;
  const price = cheapest ? { amount: cheapest.price, unit: cheapest.unit === 'plate' ? 'plate' : undefined } : v.prices[0];
  return `From Rs ${price.amount.toLocaleString('en-IN')}${price.unit ? ` / ${price.unit}` : ''}`;
}
