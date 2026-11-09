// The shapes Mala works with. Mirrors the couple app's `src/data/vendors.ts` and the database,
// so a mala built here renders unchanged in the app.

export type Category = 'venue' | 'photo' | 'makeup' | 'mehendi' | 'catering' | 'decor' | 'pandit' | 'band';

export const CATEGORIES: Category[] = ['venue', 'photo', 'makeup', 'mehendi', 'catering', 'decor', 'pandit', 'band'];

export const CATEGORY_LABEL: Record<Category, string> = {
  venue: 'Venue',
  photo: 'Photo & video',
  makeup: 'Makeup',
  mehendi: 'Mehendi',
  catering: 'Catering',
  decor: 'Decor',
  pandit: 'Pandit',
  band: 'Panche baja',
};

export type Package = {
  id: string;
  name: string;
  /** Rupees, per `unit`. */
  price: number;
  /** "plate" multiplies by the guest count; "event" is the whole wedding. */
  unit: 'plate' | 'event';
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
  /** Cheapest this vendor comes to for this wedding's guest count, worked out in the database. */
  from_amount: number;
  packages: Package[];
  prices: Price[];
};

export type LaganDate = { date_bs: string; label: string };

/** The couple's wedding, as Mala is told about it. */
export type Wedding = {
  id: string;
  city: string;
  guests: number;
  /** A band id from the app: 'u10', '10-20', '20-35', '35-50', '50+', 'unsure'. */
  budget: string;
  needs: Category[];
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
  amount: number;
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
  total: number;
  reply: string;
  /** Anything Mala couldn't do: a category with nobody free, a total over budget. */
  notes: string[];
  follow_ups: string[];
  source: 'model' | 'fallback';
};

export type Turn = { role: 'user' | 'assistant'; content: string };
