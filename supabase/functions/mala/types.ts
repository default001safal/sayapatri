// The shapes Mala works with. Mirrors the couple app's `src/data/vendors.ts` and the database,
// so a mala built here renders unchanged in the app.

/** Every kind of vendor, in the order a mala lists them. Mirrors `public.category`. */
export const CATEGORIES = [
  'venue', 'photo', 'makeup', 'mehendi', 'catering', 'decor', 'pandit', 'band',
  'planner', 'astrologer', 'mandap', 'flowers', 'bridal_wear', 'groom_wear', 'jewellery',
  'cards', 'video_invites', 'gifts', 'dj', 'singers', 'choreography', 'emcee', 'sweets',
  'photo_booth', 'transport', 'stays', 'reels',
] as const;
export type Category = (typeof CATEGORIES)[number];

/** What Mala plans when the couple hasn't said what they need. */
export const ESSENTIALS: Category[] = ['venue', 'photo', 'makeup', 'mehendi', 'catering', 'decor', 'pandit', 'band'];

export const CATEGORY_LABEL: Record<Category, string> = {
  venue: 'Venue', photo: 'Photo & video', makeup: 'Makeup', mehendi: 'Mehendi', catering: 'Catering', decor: 'Decor',
  pandit: 'Pandit', band: 'Panche baja', planner: 'Planner', astrologer: 'Astrologer', mandap: 'Mandap & tent',
  flowers: 'Flowers & garlands', bridal_wear: 'Bridal wear', groom_wear: 'Daura & suits', jewellery: 'Jewellery',
  cards: 'Wedding cards', video_invites: 'Video invite', gifts: 'Return gifts', dj: 'DJ & sound', singers: 'Live singers',
  choreography: 'Sangeet dance', emcee: 'Emcee', sweets: 'Cake & mithai', photo_booth: 'Photo booth',
  transport: 'Wedding car & doli', stays: 'Guest stays', reels: 'Reels creator',
};

export type Package = {
  id: string;
  name: string;
  /** In the vendor's currency, per `unit`. */
  price: number;
  /** "plate" multiplies by the guest count, "piece" by families (guests ÷ 3); "event" is the whole celebration. */
  unit: 'plate' | 'event' | 'piece';
  popular?: boolean;
  includes?: string[];
};

export type Price = { label: string; amount: number; unit?: string | null };

/** One vendor the model may choose: everything it is allowed to know about them. */
export type Candidate = {
  id: string;
  name: string;
  category: Category;
  area: string;
  kind?: string | null;
  capacity?: number | null;
  about?: string | null;
  /** Cheapest this vendor comes to for this wedding's guest count, in their currency. */
  from_amount: number;
  /** What they price in, and rupees per unit of it. Rupees when not given. */
  currency?: string;
  npr_rate?: number;
  country?: string;
  reach?: string;
  packages: Package[];
  prices: Price[];
  /** What couples thought, out of 5, and how many said. */
  rating?: number | null;
  review_count?: number | null;
};

export type LaganDate = { date_bs: string; label: string };

/** Where this mala's celebration happens. */
export type Place = { kind: string; country: string; city: string; currency: string };

/** The couple's wedding, as Mala is told about it: one celebration of it at a time. */
export type Wedding = {
  id: string;
  city: string;
  /** The celebration being planned. Missing means the wedding at home in Nepal. */
  place?: Place;
  guests: number;
  /** A band id from the app: 'u10', '10-20', '20-35', '35-50', '50+', 'unsure'. */
  budget: string;
  needs: Category[];
  /** The dates Mala may use: the pandit's lagan dates, or the one date of a celebration abroad. */
  lagan: LaganDate[];
};

/** What the model is asked to return. Nothing here is trusted until it's been checked. */
export type ModelReply = {
  title?: string;
  date_bs?: string;
  reply?: string;
  picks?: { category?: string; vendor_id?: string; package_id?: string | null; why?: string }[];
  notes?: string[];
  follow_ups?: string[];
};

/** One priced line of a mala. Every rupee here was worked out here, not by the model. */
export type Item = {
  category: Category;
  vendor_id: string;
  vendor_name: string;
  package_id?: string | null;
  package_name?: string | null;
  /** In `currency`, the vendor's own. */
  amount: number;
  currency: string;
  /** "300 guests × Rs 1,800" — how the amount was reached. */
  detail: string;
  /** One line from Mala on why this vendor. */
  why?: string;
}

/** A finished mala, ready for the app. */
export type Mala = {
  title: string;
  date_bs: string;
  items: Item[];
  /** Everything added up in `currency`, the celebration's. */
  total: number;
  currency: string;
  reply: string;
  /** Anything Mala couldn't do: a category with nobody free, a total over budget. */
  notes: string[];
  follow_ups: string[];
  source: 'model' | 'fallback';
};

export type Turn = { role: 'user' | 'assistant'; content: string };
