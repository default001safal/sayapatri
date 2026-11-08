import { create } from 'zustand';

import type { IconName } from '@/components/Icon';
import type { CategoryId } from '@/data/categories';
import { addDaysBs, dateLabel, toKey, todayBs, type DateKey } from '@/lib/bs-calendar';

export type DayState = 'free' | 'booked' | 'held' | 'closed';
export type RequestStatus = 'new' | 'replied' | 'quoted' | 'held' | 'booked' | 'declined';
export type Message = { id: string; from: 'couple' | 'me'; text: string; time: string };
export type QuoteLine = { label: string; amount: number; note?: string };
export type Quote = { lines: QuoteLine[]; advancePct: number; holdUntil: string; total: number; packageId?: string };

/** A couple's request for one date. Mirrors `public.requests` + its messages. */
export type CoupleRequest = {
  id: string;
  couple: [string, string];
  side: string;
  livesIn?: string;
  dateKey: DateKey;
  guests: number;
  budget: string;
  city: string;
  /** "Garden mala" when it came from Mala, otherwise the couple found you directly. */
  source?: string;
  /** The package the couple picked when they asked, if you offer packages. */
  packageId?: string;
  /** "Sat 11:00" once you've invited them to see the place. */
  visit?: string;
  status: RequestStatus;
  unread: boolean;
  time: string;
  messages: Message[];
  quote?: Quote;
};

export type PriceUnit = 'plate' | 'event';
/** An extra on top of a package, or a plain price when you offer no packages. Mirrors `public.vendor_prices`. */
export type PriceItem = { id: string; label: string; amount: number; unit: PriceUnit; note?: string };
/** A tier couples choose from: a name, a price and what's in it. Mirrors `public.vendor_packages`. */
export type VendorPackage = { id: string; name: string; price: number; unit: PriceUnit; includes: string[]; popular?: boolean };

export type PastWedding = { couple: string; date: string; photos: number };
export type Verification = {
  status: 'draft' | 'submitted' | 'needs_more' | 'approved';
  photos: number;
  instagram: string;
  facebook: string;
  tiktok: string;
  website: string;
  pastWeddings: PastWedding[];
  registration: string;
  /** BS month shown on the badge once approved. */
  badge?: string;
};

export type Toast = { id: number; text: string; icon?: IconName; action?: { label: string; onPress: () => void } };

type BusinessState = {
  onboarded: boolean;
  owner: string;
  phone: string;
  name: string;
  category: CategoryId;
  area: string;
  place: string;
  capacity: number;
  about: string;
  photos: string[];
  packages: VendorPackage[];
  prices: PriceItem[];
  verification: Verification;
  calendar: Record<DateKey, DayState>;
  requests: CoupleRequest[];
  notify: { requests: boolean; reminders: boolean };
  toast: Toast | null;

  update: (patch: Partial<Pick<BusinessState, 'owner' | 'phone' | 'name' | 'category' | 'area' | 'place' | 'capacity' | 'about'>>) => void;
  finishOnboarding: () => void;
  signOut: () => void;
  setDay: (key: DateKey, state: DayState) => void;
  markRead: (id: string) => void;
  reply: (id: string, text: string) => void;
  hold: (id: string) => void;
  sendQuote: (id: string, quote: Quote) => void;
  decline: (id: string) => void;
  inviteVisit: (id: string, when: string, short: string) => void;
  markBooked: (id: string) => void;
  /** A couple's message arriving. SAMPLE: simulated in lib/replies.ts until the backend is live. */
  receive: (id: string, text: string) => void;
  savePackage: (pkg: VendorPackage) => void;
  removePackage: (id: string) => void;
  savePrice: (item: PriceItem) => void;
  removePrice: (id: string) => void;
  addPhotos: (uris: string[]) => void;
  removePhoto: (uri: string) => void;
  makeCover: (uri: string) => void;
  setVerification: (patch: Partial<Verification>) => void;
  submitVerification: () => void;
  /** SAMPLE: stands in for the review team approving you. */
  approveVerification: (badge: string) => void;
  toggleNotify: (key: 'requests' | 'reminders') => void;
  showToast: (t: Omit<Toast, 'id'>) => void;
  hideToast: () => void;
};

const clock = () => {
  const d = new Date();
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};
let seq = 1;
const nextId = () => `m${Date.now().toString(36)}${seq++}`;

/** Two weeks from today, as a BS label: how long a held date stays held by default. */
export const defaultHoldUntil = () => dateLabel(toKey(addDaysBs(todayBs(), 14)));

/** SAMPLE ONLY — a garden venue in Lalitpur, three new requests for Falgun, and a season calendar. */
const SAMPLE_REQUESTS: CoupleRequest[] = [
  {
    id: 'r-aasha', couple: ['Aasha', 'Rohan'], side: 'Bride’s side', livesIn: 'United States', dateKey: '2083-11-16', guests: 300, budget: 'Rs 20–35 lakh', city: 'Kathmandu', source: 'Garden mala', packageId: 'classic',
    status: 'new', unread: true, time: '9:40',
    messages: [{ id: 'a1', from: 'couple', text: 'नमस्ते! We’re planning our wedding on Falgun 16 for about 300 guests. Is the garden lawn free that day?', time: '9:40' }],
  },
  {
    id: 'r-priya', couple: ['Priya', 'Bibek'], side: 'Groom’s side', dateKey: '2083-11-20', guests: 450, budget: 'Rs 35–50 lakh', city: 'Lalitpur', packageId: 'royal',
    status: 'new', unread: true, time: '8:15',
    messages: [{ id: 'p1', from: 'couple', text: 'Hi! Do you have parking for 100 cars? We’re looking at Falgun 20 for 450 guests.', time: '8:15' }],
  },
  {
    id: 'r-sneha', couple: ['Sneha', 'Kiran'], side: 'Bride’s side', livesIn: 'Australia', dateKey: '2083-11-20', guests: 250, budget: 'Rs 10–20 lakh', city: 'Lalitpur',
    status: 'new', unread: true, time: 'Yesterday',
    messages: [{ id: 's1', from: 'couple', text: 'Hi! Is the lawn free on Falgun 20? We’re in Sydney, so evenings work best for a call.', time: 'Yesterday' }],
  },
  {
    id: 'r-maya', couple: ['Maya', 'Dipesh'], side: 'Bride’s side', dateKey: '2083-11-26', guests: 200, budget: 'Rs 10–20 lakh', city: 'Lalitpur', packageId: 'classic',
    status: 'quoted', unread: false, time: 'Mon',
    messages: [
      { id: 'y1', from: 'couple', text: 'Could you send a full quote for 200 guests on Falgun 26?', time: 'Mon' },
      { id: 'y2', from: 'me', text: 'Of course. Classic package: Rs 3,60,000 for 200 guests, all in. An advance of Rs 36,000 holds the date.', time: 'Mon' },
    ],
    quote: { lines: [{ label: 'Classic package', amount: 360000, note: 'Rs 1,800 × 200 guests' }], advancePct: 10, holdUntil: 'Mangsir 5', total: 360000, packageId: 'classic' },
  },
  {
    id: 'r-sita', couple: ['Sita', 'Nabin'], side: 'Bride’s side', dateKey: '2083-11-11', guests: 350, budget: 'Rs 20–35 lakh', city: 'Lalitpur',
    status: 'booked', unread: false, time: 'Kartik 2',
    messages: [{ id: 'n1', from: 'couple', text: 'We’d like to confirm Falgun 11. Thank you!', time: 'Kartik 2' }],
  },
];

const SAMPLE_CALENDAR: Record<DateKey, DayState> = {
  '2083-11-04': 'closed', '2083-11-05': 'closed', '2083-11-11': 'booked', '2083-11-15': 'booked',
};

export const useBusiness = create<BusinessState>((set) => ({
  onboarded: false,
  owner: 'Suman',
  phone: '980 123 4567',
  name: 'Garden lawn banquet',
  category: 'venue',
  area: 'Lalitpur',
  place: 'Jhamsikhel, Lalitpur',
  capacity: 600,
  about: 'A walled garden lawn with a covered hall. Mandap setups, a bridal room and parking for 80 cars.',
  photos: [],
  // Same three tiers the couple app shows for this venue (apps/couple/src/data/vendors.ts).
  packages: [
    { id: 'lawn', name: 'Lawn', price: 1500, unit: 'plate', includes: ['The lawn for one evening', 'Veg buffet, 3 mains', 'Basic stage and lights'] },
    { id: 'classic', name: 'Classic', price: 1800, unit: 'plate', popular: true, includes: ['Lawn and covered hall', 'Veg and non-veg buffet', 'Mandap and bridal room', 'Parking for 80 cars'] },
    { id: 'royal', name: 'Royal', price: 2400, unit: 'plate', includes: ['Everything in Classic', 'Newari bhoj counter', 'Stage and entrance decor', 'Valet parking'] },
  ],
  prices: [
    { id: 'p2', label: 'Hall + lawn booking', amount: 150000, unit: 'event', note: 'Free with 250+ guests' },
    { id: 'p3', label: 'Mandap setup', amount: 35000, unit: 'event', note: 'Optional' },
  ],
  verification: { status: 'draft', photos: 0, instagram: '', facebook: '', tiktok: '', website: '', pastWeddings: [], registration: '' },
  calendar: SAMPLE_CALENDAR,
  requests: SAMPLE_REQUESTS,
  notify: { requests: true, reminders: true },
  toast: null,

  update: (patch) => set(patch),
  finishOnboarding: () => set({ onboarded: true }),
  signOut: () => set({ onboarded: false }),
  setDay: (key, state) => set((s) => {
    const calendar = { ...s.calendar };
    if (state === 'free') delete calendar[key];
    else calendar[key] = state;
    return { calendar };
  }),
  markRead: (id) => set((s) => ({ requests: s.requests.map((r) => (r.id === id && r.unread ? { ...r, unread: false } : r)) })),
  reply: (id, text) => set((s) => ({
    requests: s.requests.map((r) => r.id === id ? { ...r, status: r.status === 'new' ? 'replied' : r.status, time: clock(), messages: [...r.messages, { id: nextId(), from: 'me', text, time: clock() }] } : r),
  })),
  hold: (id) => set((s) => {
    const r = s.requests.find((x) => x.id === id);
    if (!r) return {};
    return {
      calendar: { ...s.calendar, [r.dateKey]: 'held' },
      requests: s.requests.map((x) => x.id === id ? { ...x, status: 'held', time: clock(), messages: [...x.messages, { id: nextId(), from: 'me', text: `Yes, ${dateLabel(x.dateKey)} is free. I’ve held it for you until ${defaultHoldUntil()}.`, time: clock() }] } : x),
    };
  }),
  sendQuote: (id, quote) => set((s) => {
    const r = s.requests.find((x) => x.id === id);
    if (!r) return {};
    const advance = Math.round((quote.total * quote.advancePct) / 100);
    const pkg = quote.packageId ? s.packages.find((p) => p.id === quote.packageId) : undefined;
    const text = `Here’s our quote for ${dateLabel(r.dateKey)}${pkg ? `, ${pkg.name} package` : ''}: Rs ${quote.total.toLocaleString('en-IN')} for ${r.guests} guests. An advance of Rs ${advance.toLocaleString('en-IN')} confirms the date; I’ll hold it until ${quote.holdUntil}.`;
    return {
      calendar: { ...s.calendar, [r.dateKey]: s.calendar[r.dateKey] === 'booked' ? 'booked' : 'held' },
      requests: s.requests.map((x) => x.id === id ? { ...x, status: 'quoted', quote, packageId: quote.packageId ?? x.packageId, time: clock(), messages: [...x.messages, { id: nextId(), from: 'me', text, time: clock() }] } : x),
    };
  }),
  decline: (id) => set((s) => ({
    requests: s.requests.map((x) => x.id === id ? { ...x, status: 'declined', time: clock(), messages: [...x.messages, { id: nextId(), from: 'me', text: `I’m sorry, ${dateLabel(x.dateKey)} is already taken. I hope you find the perfect place.`, time: clock() }] } : x),
  })),
  inviteVisit: (id, when, short) => set((s) => ({
    requests: s.requests.map((x) => x.id === id ? { ...x, visit: short, status: x.status === 'new' ? 'replied' : x.status, time: clock(), messages: [...x.messages, { id: nextId(), from: 'me', text: `Come and see the place: ${when} works for us. Bring family if you like.`, time: clock() }] } : x),
  })),
  markBooked: (id) => set((s) => {
    const r = s.requests.find((x) => x.id === id);
    if (!r) return {};
    return { calendar: { ...s.calendar, [r.dateKey]: 'booked' }, requests: s.requests.map((x) => (x.id === id ? { ...x, status: 'booked' } : x)) };
  }),
  receive: (id, text) => set((s) => ({
    requests: s.requests.map((x) => x.id === id ? { ...x, unread: true, time: clock(), messages: [...x.messages, { id: nextId(), from: 'couple', text, time: clock() }] } : x),
  })),
  savePackage: (pkg) => set((s) => {
    const list = s.packages.some((p) => p.id === pkg.id) ? s.packages.map((p) => (p.id === pkg.id ? pkg : p)) : [...s.packages, pkg];
    // Only one package can be "Most booked".
    return { packages: pkg.popular ? list.map((p) => (p.id === pkg.id ? p : { ...p, popular: false })) : list };
  }),
  removePackage: (id) => set((s) => ({ packages: s.packages.filter((p) => p.id !== id) })),
  savePrice: (item) => set((s) => ({ prices: s.prices.some((p) => p.id === item.id) ? s.prices.map((p) => (p.id === item.id ? item : p)) : [...s.prices, item] })),
  removePrice: (id) => set((s) => ({ prices: s.prices.filter((p) => p.id !== id) })),
  addPhotos: (uris) => set((s) => ({ photos: [...s.photos, ...uris.filter((u) => !s.photos.includes(u))], verification: { ...s.verification, photos: s.photos.length + uris.length } })),
  removePhoto: (uri) => set((s) => ({ photos: s.photos.filter((p) => p !== uri), verification: { ...s.verification, photos: Math.max(0, s.photos.length - 1) } })),
  makeCover: (uri) => set((s) => ({ photos: [uri, ...s.photos.filter((p) => p !== uri)] })),
  setVerification: (patch) => set((s) => ({ verification: { ...s.verification, ...patch } })),
  submitVerification: () => set((s) => ({ verification: { ...s.verification, status: 'submitted' } })),
  approveVerification: (badge) => set((s) => ({ verification: { ...s.verification, status: 'approved', badge } })),
  toggleNotify: (key) => set((s) => ({ notify: { ...s.notify, [key]: !s.notify[key] } })),
  showToast: (t) => set({ toast: { ...t, id: seq++ } }),
  hideToast: () => set({ toast: null }),
}));

/** What still has to happen before the listing goes live. */
export function verificationSteps(v: Verification) {
  return {
    photos: v.photos >= 8,
    social: Boolean(v.instagram || v.facebook || v.tiktok),
    past: v.pastWeddings.length >= 3,
    website: Boolean(v.website),
    registration: Boolean(v.registration),
  };
}
export const readyToSubmit = (v: Verification) => {
  const s = verificationSteps(v);
  return s.photos && s.social && s.past;
};

/** The package a couple asked about, or your most booked one. */
export const packageFor = (packages: VendorPackage[], id?: string) => (id && packages.find((p) => p.id === id)) || packages.find((p) => p.popular) || packages[0];

/** What a package costs for a wedding: per-plate prices multiply by guests. */
export const packageTotal = (p: VendorPackage, guests: number) => (p.unit === 'plate' ? p.price * guests : p.price);

/** "From Rs 1,500 / plate": the cheapest package, else the first price. What couples see on your card. */
export function fromLabel(packages: VendorPackage[], prices: PriceItem[]): string {
  const cheapest = [...packages].sort((a, b) => a.price - b.price)[0];
  const p = cheapest ? { amount: cheapest.price, unit: cheapest.unit } : prices[0];
  if (!p) return 'No prices yet';
  return `From Rs ${p.amount.toLocaleString('en-IN')}${p.unit === 'plate' ? ' / plate' : ''}`;
}

/** The top of a couple's budget, in rupees: "Rs 20–35 lakh" → 35,00,000. */
export function budgetCeiling(budget: string): number | undefined {
  const m = budget.match(/([\d.]+)\s*lakh/i);
  return m ? Math.round(parseFloat(m[1]) * 100000) : undefined;
}

export const initials = (couple: [string, string]) => `${couple[0][0]}${couple[1][0]}`;
export const coupleName = (couple: [string, string]) => `${couple[0]} & ${couple[1]}`;
