import type { Plan } from '@/lib/launch';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/lib/storage';

import type { IconName } from '@/components/Icon';
import { defaultEvents, type EventKind } from '@/data/events';
import type { CategoryId } from '@/data/categories';
import * as api from '@/data/api';
import type { WaitingAsk } from '@/data/api';
import type { DateKey } from '@/lib/bs-calendar';
import { DEMO } from '@/lib/mode';
import { track } from '@/lib/track';
import { money, type Reach } from '@/data/world';
import { defaultHoldUntil, sayDay, usesAD } from '@/data/pricing';

export * from '@/data/pricing';

export type DayState = 'free' | 'booked' | 'held' | 'closed';
export type RequestStatus = 'new' | 'replied' | 'quoted' | 'held' | 'booked' | 'declined' | 'cancelled';
/** Closed: nothing more will happen with it. */
export const isClosed = (s: RequestStatus) => s === 'declined' || s === 'cancelled';
export type Message = { id: string; from: 'couple' | 'me'; text: string; time: string };
export type QuoteLine = { label: string; amount: number; note?: string };
export type Quote = { lines: QuoteLine[]; advancePct: number; holdUntil: string; total: number; packageId?: string };

/** A family's request for one date. Mirrors `public.requests` + its messages. */
export type CoupleRequest = {
  id: string;
  /** The names on the plan. The second is empty when the day isn't a wedding. */
  couple: [string, string];
  /** Which ceremony the day is: "Pasni", "Bratabandha". Empty for a wedding. */
  eventLabel?: string;
  side: string;
  livesIn?: string;
  dateKey: DateKey;
  guests: number;
  budget: string;
  city: string;
  /** Which celebration it's for and where, when the couple has more than one (an engagement in Dallas). */
  celebration?: { kind: string; country: string; city: string };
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

/** Per plate (food), per piece (one per family: cards, gifts), or for the whole event. */
export type PriceUnit = 'plate' | 'event' | 'piece';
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
  /** What the review team asked for, when they need more. */
  note?: string;
};

export type Toast = { id: number; text: string; icon?: IconName; action?: { label: string; onPress: () => void } };

type BusinessState = {
  onboarded: boolean;
  /** The business in the database, once it's been made. Undefined in demo mode. */
  vendorId?: string;
  owner: string;
  phone: string;
  name: string;
  category: CategoryId;
  /** The ceremonies this business works. */
  events: EventKind[];
  area: string;
  place: string;
  /** Where the business is: 'NP', or a country abroad ('US'). `area` is then a metro ("Dallas–Fort Worth"). */
  country: string;
  /** What prices are in. Follows the country. */
  currency: string;
  /** Just their area, anywhere in their country, or they travel (abroad vendors: to Nepal too). */
  reach: Reach;
  /** Cards, outfits, jewellery and gifts sent to couples abroad. */
  shipsAbroad: boolean;
  languages: string[];
  capacity: number;
  about: string;
  /** What couples said after their weddings: the average, out of 5, and how many. */
  rating: number | null;
  /** Free, Pro or Premium, and when it ends; the founding number for the first 1,000. Set by the server. */
  plan: Plan;
  planUntil?: string;
  foundingNo?: number;
  reviewCount: number;
  photos: string[];
  packages: VendorPackage[];
  prices: PriceItem[];
  verification: Verification;
  calendar: Record<DateKey, DayState>;
  requests: CoupleRequest[];
  /** Whether the listing is up for families to find. True from the start for one we listed ourselves. */
  live: boolean;
  /**
   * Families who asked for this business while we had it listed and nobody had claimed it. They
   * were waiting before the vendor arrived, so the home screen leads with them.
   */
  asks: WaitingAsk[];
  notify: { requests: boolean; reminders: boolean };
  toast: Toast | null;

  update: (patch: Partial<Pick<BusinessState, 'owner' | 'phone' | 'name' | 'category' | 'area' | 'place' | 'country' | 'currency' | 'reach' | 'shipsAbroad' | 'languages' | 'capacity' | 'about' | 'events'>>) => void;
  finishOnboarding: () => void;
  signOut: () => void;
  setDay: (key: DateKey, state: DayState) => void;
  markRead: (id: string) => void;
  reply: (id: string, text: string) => void;
  hold: (id: string) => void;
  sendQuote: (id: string, quote: Quote) => void;
  decline: (id: string) => void;
  /** `at` is the visit's time as an ISO timestamp, for the database. */
  inviteVisit: (id: string, when: string, short: string, at: string) => void;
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
  /** Fills the store from the database (data/sync.ts). */
  hydrate: (patch: Partial<BusinessState>) => void;
};

const clock = () => {
  const d = new Date();
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};
let seq = 1;
const nextId = () => `m${Date.now().toString(36)}${seq++}`;

/** DEMO ONLY — a garden venue in Lalitpur, three new requests for Falgun, and a season calendar. */
/**
 * DEMO ONLY: families who asked for this business while we had it listed and nobody had claimed
 * it, so the home screen shows what a business finds waiting on the day it signs up.
 */
const SAMPLE_ASKS: WaitingAsk[] = [
  { id: 'ask-1', dateKey: '2083-11-11', guests: 120, note: 'Aarav’s bratabandha — we want the mandap flowers too', kind: 'bratabandha', city: 'Kathmandu', askedAt: '2026-11-21T10:12:00Z' },
  { id: 'ask-2', dateKey: '2083-11-16', guests: 300, kind: 'wedding', city: 'Kathmandu', askedAt: '2026-11-24T16:40:00Z' },
];

const SAMPLE_REQUESTS: CoupleRequest[] = [
  {
    id: 'r-aasha', couple: ['Aasha', 'Rohan'], side: 'Bride’s side', livesIn: 'Dallas–Fort Worth, US', celebration: { kind: 'wedding', country: 'NP', city: 'Kathmandu' }, dateKey: '2083-11-16', guests: 300, budget: 'Rs 20–35 lakh', city: 'Kathmandu', source: 'Garden mala', packageId: 'classic',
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

type Data = Omit<BusinessState, 'update' | 'finishOnboarding' | 'signOut' | 'setDay' | 'markRead' | 'reply' | 'hold' | 'sendQuote' | 'decline' | 'inviteVisit' | 'markBooked' | 'receive' | 'savePackage' | 'removePackage' | 'savePrice' | 'removePrice' | 'addPhotos' | 'removePhoto' | 'makeCover' | 'setVerification' | 'submitVerification' | 'approveVerification' | 'toggleNotify' | 'showToast' | 'hideToast' | 'hydrate'>;

const BLANK_VERIFICATION: Verification = { status: 'draft', photos: 0, instagram: '', facebook: '', tiktok: '', website: '', pastWeddings: [], registration: '' };

/** DEMO ONLY: Suman's garden venue, so every screen has something in it. */
const DEMO_START: Data = {
  onboarded: false,
  vendorId: undefined,
  owner: 'Suman',
  phone: '980 123 4567',
  name: 'Garden lawn banquet',
  category: 'venue',
  events: defaultEvents('venue'),
  area: 'Lalitpur',
  place: 'Jhamsikhel, Lalitpur',
  country: 'NP',
  currency: 'NPR',
  reach: 'local',
  shipsAbroad: false,
  languages: ['ne', 'en'],
  capacity: 600,
  about: 'A walled garden lawn with a covered hall. Mandap setups, a bridal room and parking for 80 cars.',
  rating: 4.7,
  reviewCount: 3,
  // DEMO ONLY: a founding venue, on the free Business months.
  plan: 'business',
  planUntil: '2027-07-17',
  foundingNo: 12,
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
  verification: BLANK_VERIFICATION,
  calendar: SAMPLE_CALENDAR,
  requests: SAMPLE_REQUESTS,
  asks: SAMPLE_ASKS,
  live: true,
  notify: { requests: true, reminders: true },
  toast: null,
};

/** A new vendor: nothing yet but what they tell us. */
const BLANK_START: Data = {
  ...DEMO_START,
  owner: '', phone: '', name: '', area: 'Kathmandu', place: '', country: 'NP', currency: 'NPR', reach: 'local', shipsAbroad: false, languages: ['ne'], capacity: 0, about: '', rating: null, reviewCount: 0, plan: 'free', planUntil: undefined, foundingNo: undefined,
  packages: [], prices: [], calendar: {}, requests: [], asks: [], live: false,
};

const START = DEMO ? DEMO_START : BLANK_START;

const message = (text: string, from: Message['from'] = 'me'): Message => ({ id: nextId(), from, text, time: clock() });

/**
 * The vendor's business and the requests sent to it, kept on the device between launches.
 * Outside demo mode it is a cache of the database: data/sync.ts fills it after sign-in, and the
 * actions below write through, undoing themselves and saying why if the database refuses.
 */
export const useBusiness = create<BusinessState>()(
  persist(
    (set, get) => {
      /** Run a database write; if it fails, undo the local change and tell the vendor. */
      const remote = (write: () => Promise<unknown>, undo?: () => void) => {
        if (DEMO) return;
        write().catch((err: Error) => {
          undo?.();
          get().showToast({ text: err.message, icon: 'information-circle' });
        });
      };
      /** Writes that need the business to exist first. Before it does, they stay on the device. */
      const withVendor = (write: (vendorId: string) => Promise<unknown>, undo?: () => void) => {
        const id = get().vendorId;
        if (id) remote(() => write(id), undo);
      };
      /** Listing edits are saved a moment later, so typing isn't a write per letter. */
      let saveTimer: ReturnType<typeof setTimeout> | undefined;
      const saveSoon = (ownerChanged: boolean) => {
        if (DEMO || !get().onboarded) return;
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
          const b = get();
          if (ownerChanged) remote(() => api.saveOwner(b.owner));
          withVendor((id) => api.saveBusiness(b, id));
        }, 800);
      };
      let verifyTimer: ReturnType<typeof setTimeout> | undefined;
      /** Swap an id the app made for the one the database gave. */
      const swapId = <K extends 'packages' | 'prices'>(key: K, from: string, to: string) =>
        set((s) => ({ [key]: (s[key] as { id: string }[]).map((x) => (x.id === from ? { ...x, id: to } : x)) }) as Partial<BusinessState>);
      const updateRequest = (id: string, fn: (r: CoupleRequest) => CoupleRequest) =>
        set((s) => ({ requests: s.requests.map((r) => (r.id === id ? fn(r) : r)) }));
      /** Requests and the calendar as they were, to put back if a write fails. */
      const snapshot = () => {
        const { requests, calendar } = get();
        return () => set({ requests, calendar });
      };

      return {
        ...START,

        update: (patch) => {
          set(patch);
          saveSoon('owner' in patch);
        },
        finishOnboarding: () => set({ onboarded: true }),
        signOut: () => {
          clearTimeout(saveTimer);
          clearTimeout(verifyTimer);
          // Nothing of this business stays on the device for the next person.
          set({ ...START, onboarded: false, vendorId: undefined, toast: null });
          if (!DEMO) api.signOut().catch(() => undefined);
        },
        setDay: (key, state) => {
          const before = get().calendar;
          const calendar = { ...before };
          if (state === 'free') delete calendar[key];
          else calendar[key] = state;
          set({ calendar });
          withVendor((id) => api.setDay(id, key, state), () => set({ calendar: before }));
        },
        markRead: (id) => {
          if (!get().requests.find((r) => r.id === id)?.unread) return;
          updateRequest(id, (r) => ({ ...r, unread: false }));
          remote(() => api.markRead(id));
        },
        reply: (id, text) => {
          const undo = snapshot();
          updateRequest(id, (r) => ({ ...r, status: r.status === 'new' ? 'replied' : r.status, time: clock(), messages: [...r.messages, message(text)] }));
          remote(() => api.sendMessage(id, text), undo);
        },
        hold: (id) => {
          const r = get().requests.find((x) => x.id === id);
          if (!r) return;
          const undo = snapshot();
          const ad = usesAD(get().country, r);
          const text = `Yes, ${sayDay(r.dateKey, ad)} is free. I’ve held it for you until ${defaultHoldUntil(ad)}.`;
          set((s) => ({
            calendar: { ...s.calendar, [r.dateKey]: 'held' },
            requests: s.requests.map((x) => (x.id === id ? { ...x, status: 'held', time: clock(), messages: [...x.messages, message(text)] } : x)),
          }));
          remote(async () => {
            await api.holdDate(id);
            await api.sendMessage(id, text);
            track('quote_sent');
          }, undo);
        },
        sendQuote: (id, quote) => {
          const s = get();
          const r = s.requests.find((x) => x.id === id);
          if (!r) return;
          const undo = snapshot();
          const advance = Math.round((quote.total * quote.advancePct) / 100);
          const pkg = quote.packageId ? s.packages.find((p) => p.id === quote.packageId) : undefined;
          const text = `Here’s our quote for ${sayDay(r.dateKey, usesAD(s.country, r))}${pkg ? `, ${pkg.name} package` : ''}: ${money(quote.total, s.currency)} for ${r.guests} guests. An advance of ${money(advance, s.currency)} confirms the date; I’ll hold it until ${quote.holdUntil}.`;
          set({
            calendar: { ...s.calendar, [r.dateKey]: s.calendar[r.dateKey] === 'booked' ? 'booked' : 'held' },
            requests: s.requests.map((x) => (x.id === id ? { ...x, status: 'quoted', quote, packageId: quote.packageId ?? x.packageId, time: clock(), messages: [...x.messages, message(text)] } : x)),
          });
          remote(async () => {
            await api.sendQuote(id, quote);
            if (r.status !== 'held' && r.status !== 'quoted') await api.holdDate(id);
            await api.sendMessage(id, text);
          }, undo);
        },
        decline: (id) => {
          const r = get().requests.find((x) => x.id === id);
          if (!r) return;
          const undo = snapshot();
          const text = `I’m sorry, ${sayDay(r.dateKey, usesAD(get().country, r))} is already taken. I hope you find the perfect place.`;
          updateRequest(id, (x) => ({ ...x, status: 'declined', time: clock(), messages: [...x.messages, message(text)] }));
          remote(async () => {
            // The message first: once declined, the conversation is closed.
            await api.sendMessage(id, text);
            await api.decline(id);
          }, undo);
        },
        inviteVisit: (id, when, short, at) => {
          const undo = snapshot();
          const text = `Come and see the place: ${when} works for us. Bring family if you like.`;
          updateRequest(id, (x) => ({ ...x, visit: short, status: x.status === 'new' ? 'replied' : x.status, time: clock(), messages: [...x.messages, message(text)] }));
          remote(async () => {
            await api.setVisit(id, at);
            await api.sendMessage(id, text);
          }, undo);
        },
        markBooked: (id) => {
          const r = get().requests.find((x) => x.id === id);
          if (!r) return;
          const undo = snapshot();
          set((s) => ({ calendar: { ...s.calendar, [r.dateKey]: 'booked' }, requests: s.requests.map((x) => (x.id === id ? { ...x, status: 'booked' } : x)) }));
          remote(() => api.confirmBooking(id, r.quote?.total), undo);
        },
        receive: (id, text) => updateRequest(id, (x) => ({ ...x, unread: true, time: clock(), messages: [...x.messages, message(text, 'couple')] })),
        savePackage: (pkg) => {
          const before = get().packages;
          const list = before.some((p) => p.id === pkg.id) ? before.map((p) => (p.id === pkg.id ? pkg : p)) : [...before, pkg];
          // Only one package can be "Most booked".
          const packages = pkg.popular ? list.map((p) => (p.id === pkg.id ? p : { ...p, popular: false })) : list;
          set({ packages });
          withVendor(async (vid) => {
            const id = await api.savePackage(vid, pkg, packages.findIndex((p) => p.id === pkg.id));
            if (id !== pkg.id) swapId('packages', pkg.id, id);
          }, () => set({ packages: before }));
        },
        removePackage: (id) => {
          const before = get().packages;
          set({ packages: before.filter((p) => p.id !== id) });
          withVendor(() => api.removePackage(id), () => set({ packages: before }));
        },
        savePrice: (item) => {
          const before = get().prices;
          const prices = before.some((p) => p.id === item.id) ? before.map((p) => (p.id === item.id ? item : p)) : [...before, item];
          set({ prices });
          withVendor(async (vid) => {
            const id = await api.savePrice(vid, item, prices.findIndex((p) => p.id === item.id));
            if (id !== item.id) swapId('prices', item.id, id);
          }, () => set({ prices: before }));
        },
        removePrice: (id) => {
          const before = get().prices;
          set({ prices: before.filter((p) => p.id !== id) });
          withVendor(() => api.removePrice(id), () => set({ prices: before }));
        },
        addPhotos: (uris) => {
          const s = get();
          const added = uris.filter((u) => !s.photos.includes(u));
          const photos = [...s.photos, ...added];
          set({ photos, verification: { ...s.verification, photos: photos.length } });
          // Each photo shows straight away from the device, then swaps for its uploaded copy.
          withVendor(async (vid) => {
            let failed = 0;
            for (const [i, uri] of added.entries()) {
              try {
                const url = await api.uploadPhoto(vid, uri, s.photos.length + i);
                set((x) => ({ photos: x.photos.map((p) => (p === uri ? url : p)) }));
              } catch {
                failed++;
                set((x) => ({ photos: x.photos.filter((p) => p !== uri), verification: { ...x.verification, photos: x.photos.length - 1 } }));
              }
            }
            if (failed) throw new Error(failed === 1 ? 'One photo didn’t upload. Try adding it again.' : `${failed} photos didn’t upload. Try adding them again.`);
          });
        },
        removePhoto: (uri) => {
          const before = get().photos;
          const photos = before.filter((p) => p !== uri);
          set((s) => ({ photos, verification: { ...s.verification, photos: photos.length } }));
          withVendor((vid) => api.removePhoto(vid, uri), () => set((s) => ({ photos: before, verification: { ...s.verification, photos: before.length } })));
        },
        makeCover: (uri) => {
          const before = get().photos;
          const photos = [uri, ...before.filter((p) => p !== uri)];
          set({ photos });
          withVendor((vid) => api.orderPhotos(vid, photos), () => set({ photos: before }));
        },
        setVerification: (patch) => {
          set((s) => ({ verification: { ...s.verification, ...patch } }));
          if (DEMO || !get().vendorId) return;
          clearTimeout(verifyTimer);
          verifyTimer = setTimeout(() => withVendor((vid) => api.saveVerification(vid, get().verification)), 800);
        },
        submitVerification: () => {
          const before = get().verification;
          clearTimeout(verifyTimer);
          set({ verification: { ...before, status: 'submitted', note: undefined } });
          withVendor((vid) => api.saveVerification(vid, before, true).then(() => track('verification_sent')), () => set({ verification: before }));
        },
        approveVerification: (badge) => set((s) => ({ verification: { ...s.verification, status: 'approved', badge } })),
        toggleNotify: (key) => {
          const before = get().notify;
          const notify = { ...before, [key]: !before[key] };
          set({ notify });
          remote(() => api.saveNotify(notify), () => set({ notify: before }));
        },
        showToast: (t) => set({ toast: { ...t, id: seq++ } }),
        hideToast: () => set({ toast: null }),
        hydrate: (patch) => set(patch),
      };
    },
    {
      name: 'sayapatri-business',
      version: 1,
      storage: createJSONStorage(kv),
      partialize: ({ toast, ...rest }) => rest,
    },
  ),
);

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

export const initials = (couple: [string, string]) => `${couple[0][0]}${couple[1][0]}`;
export const coupleName = (couple: [string, string]) => (couple[1] ? `${couple[0]} & ${couple[1]}` : couple[0]);
