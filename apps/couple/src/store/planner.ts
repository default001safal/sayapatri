import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/lib/storage';

import type { IconName } from '@/components/Icon';
import { getVendor, setActiveKind, type CategoryId } from '@/data/vendors';
import { celebrationsFor, newCelebrationId, type Celebration, type Plan } from '@/data/celebrations';
import { countryByCode, type CelebrationKind, CEREMONIES_ABROAD } from '@/data/world';
import { dateLabel, type DateKey } from '@/lib/bs-calendar';
import { packageFrom, type MalaRequest, type MalaTurn } from '@/lib/mala';
import { DEMO } from '@/lib/mode';
import * as api from '@/data/api';
import { track } from '@/lib/track';
import { getEvent, type EventKind } from '@/data/events';
import { refusal } from '@/store/access';

export const ROLES = ['Bride', 'Groom', 'Parent', 'Sibling', 'Other relative', 'Friend or planner'] as const;
/** Who's doing the planning. The words differ by ceremony — a bratabandha has a Mama, not a Bride. */
export type Role = string;

/**
 * Budget bands in rupees, to the size of the ceremony. `max` says whether a package is within
 * budget. A wedding runs to tens of lakhs; a pasni is a hall, a pandit and lunch, so asking
 * whether it's over 50 lakh is a silly question.
 */
const UNSURE = { id: 'unsure', label: 'Not sure yet', min: 0, max: Infinity } as const;

/** A wedding. */
export const BUDGETS = [
  { id: 'u10', label: 'Under 10 lakh', min: 0, max: 1_000_000 },
  { id: '10-20', label: '10–20 lakh', min: 1_000_000, max: 2_000_000 },
  { id: '20-35', label: '20–35 lakh', min: 2_000_000, max: 3_500_000 },
  { id: '35-50', label: '35–50 lakh', min: 3_500_000, max: 5_000_000 },
  { id: '50+', label: '50 lakh +', min: 5_000_000, max: Infinity },
  UNSURE,
] as const;

/** A bratabandha or a griha pravesh: a day, a feast, a houseful. */
const MEDIUM_BUDGETS = [
  { id: 'm-u1', label: 'Under 1 lakh', min: 0, max: 100_000 },
  { id: 'm-1-3', label: '1–3 lakh', min: 100_000, max: 300_000 },
  { id: 'm-3-5', label: '3–5 lakh', min: 300_000, max: 500_000 },
  { id: 'm-5-10', label: '5–10 lakh', min: 500_000, max: 1_000_000 },
  { id: 'm-10+', label: '10 lakh +', min: 1_000_000, max: Infinity },
  UNSURE,
] as const;

/** A pasni, a puja, a shraddha, a birthday. */
const SMALL_BUDGETS = [
  { id: 's-u50', label: 'Under 50 thousand', min: 0, max: 50_000 },
  { id: 's-50-1', label: '50 thousand – 1 lakh', min: 50_000, max: 100_000 },
  { id: 's-1-2', label: '1–2 lakh', min: 100_000, max: 200_000 },
  { id: 's-2-5', label: '2–5 lakh', min: 200_000, max: 500_000 },
  { id: 's-5+', label: '5 lakh +', min: 500_000, max: Infinity },
  UNSURE,
] as const;

type Band = { id: string; label: string; min: number; max: number };
const ALL_BANDS: readonly Band[] = [...BUDGETS, ...MEDIUM_BUDGETS, ...SMALL_BUDGETS];

/** The bands to offer for a ceremony. */
export function budgetsFor(kind: EventKind): readonly Band[] {
  if (kind === 'wedding') return BUDGETS;
  if (kind === 'bratabandha' || kind === 'housewarming' || kind === 'other') return MEDIUM_BUDGETS;
  return SMALL_BUDGETS;
}

export type BudgetId = string;
export const getBudget = (id: BudgetId) => ALL_BANDS.find((b) => b.id === id) ?? ALL_BANDS[2];

export type BookingRequest = {
  id: string;
  dateKey: DateKey;
  vendorIds: string[];
  sentAt: number;
  /** Where it was sent from, e.g. "Garden mala". */
  from: string;
};

/** A message in a vendor chat: from me, from the vendor, or from someone else in the family (with their name). */
export type Message = { id: string; from: 'me' | 'vendor' | 'family'; by?: string; text: string; time: string };

/** One conversation with a vendor, opened by a request. */
export type Thread = {
  vendorId: string; dateKey: DateKey; guests: number; messages: Message[]; unread: boolean; time: string;
  /** The package asked about, when the vendor offers packages. */
  packageId?: string;
  /** Who in the family asked this vendor (a user id), so nobody asks twice. */
  askedBy?: string;
};

/** A date a vendor is holding for the couple while they decide. */
export type Hold = { dateKey: DateKey; until: string; visit?: string };

/** A mala in the history list. */
export type SavedMala = {
  id: string;
  title: string;
  dateKey: DateKey;
  vendorIds: string[];
  request: MalaRequest;
  status: 'sent' | 'saved' | 'draft';
  when: 'Today' | 'Earlier';
  /** In the celebration's money, when known. */
  total?: number;
};

export type Toast = { id: number; text: string; icon?: IconName; action?: { label: string; onPress: () => void } };

export { celebrationsFor, newCelebrationId, type Celebration, type Plan } from '@/data/celebrations';

export type Lang = 'en' | 'ne';
export type NotifyKey = 'replies' | 'mala' | 'saait';

/**
 * The message a request opens with. It names the ceremony, because this is what the vendor reads:
 * a caterer quoting for a shraddha should never be told it's a wedding.
 */
export const requestMessage = (dateLabelText: string, guests: number, kind: EventKind = 'wedding') => {
  const what = kind === 'wedding' ? 'our wedding' : `a ${getEvent(kind).label.toLowerCase()}`;
  return `नमस्ते! We’re planning ${what} on ${dateLabelText} for about ${guests} guests. Are you free that day?`;
};

type PlannerState = {
  /** True once the couple has finished onboarding (and, outside demo mode, their wedding is saved). */
  onboarded: boolean;
  /** Their wedding in the database. Unset in demo mode and until onboarding saves it. */
  weddingId?: string;
  /** The database request behind each conversation, by vendor id. */
  requestIds: Record<string, string>;
  role: Role;
  /** Which ceremony this plan is for. */
  kind: EventKind;
  /** Whose it is, when it isn't a wedding. */
  subjectName: string;
  /** What the family renamed it to, if they did. */
  title: string;
  /** Set once they tap a ceremony in setup, so the first step can't be walked past. */
  pickedKind?: EventKind;
  brideName: string;
  groomName: string;
  /** The home city in Nepal, for the wedding there. */
  city: string;
  /** True when they live outside Nepal (prices in their money too, both clocks in chat). */
  abroad: boolean;
  /** The country they live in, by name ("United States"), and its code and metro. */
  livesIn: string;
  livesCountry: string;
  livesCity: string;
  plan: Plan;
  /** Their celebrations, in the order they happen. Home switches between their places. */
  celebrations: Celebration[];
  /** The celebration Home, browsing and Mala are showing. Defaults to the first. */
  activeCelebration?: string;
  /** The pandit's lagan dates, sorted. Every vendor's availability is shown against these. */
  laganDates: DateKey[];
  guests: number;
  budget: BudgetId;
  needs: CategoryId[];
  phone: string;
  /** Vendors the couple is considering (the heart on cards). */
  shortlist: string[];
  requests: BookingRequest[];
  /** Conversations by vendor id. */
  threads: Record<string, Thread>;
  /** Dates vendors are holding, by vendor id. */
  holds: Record<string, Hold>;
  /** Confirmed bookings: vendor id → date. */
  booked: Record<string, DateKey>;
  /** Reviews written after the wedding: vendor id → stars given. */
  reviewed: Record<string, number>;
  /**
   * Businesses we listed that the family has asked to join: vendor id → how many families have
   * asked in all, theirs included. Nothing to answer, so this is all there is to show.
   */
  asked: Record<string, number>;
  /** Every mala Mala has strung, newest first. */
  malas: SavedMala[];
  /** The open Mala conversation. Kept here so it survives leaving the tab. */
  malaTurns: MalaTurn[];
  /** Text waiting in Mala's composer, e.g. from a search with no results. */
  malaDraft: string;
  lang: Lang;
  notify: Record<NotifyKey, boolean>;
  toast: Toast | null;

  update: (patch: Partial<Pick<PlannerState, 'role' | 'brideName' | 'groomName' | 'city' | 'abroad' | 'livesIn' | 'guests' | 'budget' | 'phone' | 'needs' | 'subjectName' | 'title'>>) => void;
  /** Nepal, abroad or both; rebuilds the celebrations, keeping what still fits. */
  setPlan: (plan: Plan) => void;
  /** Where they live: a country code (NP for Nepal) and a metro abroad. */
  setLivesIn: (country: string, city?: string) => void;
  updateCelebration: (id: string, patch: Partial<Omit<Celebration, 'id'>>) => void;
  addCelebration: (kind: CelebrationKind) => void;
  removeCelebration: (id: string) => void;
  setActiveCelebration: (id: string) => void;
  toggleLaganDate: (key: DateKey) => void;
  toggleNeed: (id: CategoryId) => void;
  toggleShortlist: (vendorId: string) => void;
  addToShortlist: (vendorIds: string[]) => void;
  sendRequests: (dateKey: DateKey, vendorIds: string[], from: string, message?: string, guests?: number, packageId?: string) => void;
  /** "Ask them to join" on a listing nobody has claimed. */
  askVendor: (vendorId: string, note?: string) => void;
  sendMessage: (vendorId: string, text: string) => void;
  markRead: (vendorId: string) => void;
  /** A vendor's reply arriving in a thread. */
  receive: (vendorId: string, text: string) => void;
  holdDate: (vendorId: string, hold: Hold) => void;
  setVisit: (vendorId: string, visit: string) => void;
  /** Resolves true once it's booked; false (with a toast saying why) if the vendor's day is gone. */
  confirmBooking: (vendorId: string) => Promise<boolean>;
  /** After the wedding: one to five stars and a few words. Resolves false (with a toast) if it didn't save. */
  leaveReview: (vendorId: string, rating: number, body: string) => Promise<boolean>;
  setMalaTurns: (fn: (turns: MalaTurn[]) => MalaTurn[]) => void;
  setMalaDraft: (text: string) => void;
  /** Adds a mala to the history, or updates it if it's already there. */
  rememberMala: (mala: SavedMala) => void;
  setLang: (lang: Lang) => void;
  toggleNotify: (key: NotifyKey) => void;
  showToast: (toast: Omit<Toast, 'id'>) => void;
  hideToast: () => void;
  finishOnboarding: () => void;
  /** Fills the store from the database after sign-in (see data/sync.ts). */
  hydrate: (patch: Partial<PlannerState>) => void;
  /** Forgets everything on this device: answers, chats, the lot. */
  /** Empty the planner for another ceremony, keeping where they are and where they live. */
  startEvent: (kind: EventKind, needs: CategoryId[], guests: number) => void;
  signOut: () => void;
};

/** SAMPLE ONLY — a Garden mala already sent for Falgun 16, with three replies, so Inbox has something to show. */
const F14 = '2083-11-16';
const SAMPLE_REQUESTS: BookingRequest[] = [
  { id: 'sample-garden-mala', dateKey: F14, vendorIds: ['garden-lawn', 'candid-cinematic', 'mandap-floral', 'bridal-makeup', 'henna-studio', 'panche-baja'], sentAt: 0, from: 'Garden mala' },
];
const opener = (vendorId: string, time: string): Message => ({ id: `${vendorId}-0`, from: 'me', text: requestMessage('Falgun 16', 300), time });
const SAMPLE_THREADS: Record<string, Thread> = {
  'garden-lawn': {
    vendorId: 'garden-lawn', dateKey: F14, guests: 300, unread: true, time: '10:24',
    messages: [opener('garden-lawn', '9:40'), { id: 'garden-lawn-1', from: 'vendor', text: 'नमस्ते Aasha! Yes, Falgun 16 is open for 300 guests. Shall we hold it for you while you decide?', time: '10:24' }],
  },
  'candid-cinematic': {
    vendorId: 'candid-cinematic', dateKey: F14, guests: 300, unread: true, time: '9:02',
    messages: [opener('candid-cinematic', '8:15'), { id: 'candid-1', from: 'vendor', text: 'Here are our film packages for two days.', time: '9:02' }],
  },
  'mandap-floral': {
    vendorId: 'mandap-floral', dateKey: F14, guests: 300, unread: false, time: 'Yesterday',
    messages: [opener('mandap-floral', 'Yesterday'), { id: 'mandap-1', from: 'vendor', text: 'Can we see the venue on Magh 30?', time: 'Yesterday' }],
  },
  'bridal-makeup': { vendorId: 'bridal-makeup', dateKey: F14, guests: 300, unread: false, time: 'Yesterday', messages: [opener('bridal-makeup', 'Yesterday')] },
  'henna-studio': { vendorId: 'henna-studio', dateKey: F14, guests: 300, unread: false, time: 'Yesterday', messages: [opener('henna-studio', 'Yesterday')] },
  'panche-baja': { vendorId: 'panche-baja', dateKey: F14, guests: 300, unread: false, time: 'Mon', messages: [opener('panche-baja', 'Mon')] },
};

/** SAMPLE ONLY — three malas in the history: the one sent above, one saved, one draft. */
const SAMPLE_MALAS: SavedMala[] = [
  {
    id: 'sample-garden-mala', title: 'Garden mala', dateKey: F14, status: 'sent', when: 'Today',
    vendorIds: SAMPLE_REQUESTS[0].vendorIds,
    request: { dateKey: F14, categories: ['venue', 'photo', 'makeup', 'mehendi', 'decor', 'band'], prefer: ['garden-lawn', 'candid-cinematic', 'mandap-floral'], cheaper: [], title: 'Garden mala' },
  },
  {
    id: 'sample-newari-mala', title: 'Newari bhoj mala', dateKey: '2083-11-20', status: 'saved', when: 'Earlier',
    vendorIds: ['heritage-courtyard', 'newari-feast', 'phool-decor', 'panche-baja', 'vedic-pandit'],
    request: { dateKey: '2083-11-20', categories: ['venue', 'catering', 'decor', 'pandit', 'band'], prefer: ['heritage-courtyard', 'newari-feast'], cheaper: [], title: 'Newari bhoj mala' },
  },
  {
    id: 'sample-simple-mala', title: 'Small and simple', dateKey: '2083-11-11', status: 'draft', when: 'Earlier',
    vendorIds: ['riverside-palace', 'frames-sujan', 'glow-bridal', 'vedic-pandit'],
    request: { dateKey: '2083-11-11', categories: ['venue', 'photo', 'makeup', 'pandit'], prefer: [], cheaper: ['venue', 'photo', 'makeup', 'pandit'], title: 'Small and simple' },
  },
];

const clock = () => {
  const now = new Date();
  return `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`;
};
let nextToast = 1;

/** The store's data, without its actions. */
type PlannerData = { [K in keyof PlannerState as PlannerState[K] extends (...args: never[]) => unknown ? never : K]: PlannerState[K] };
type StartingPoint = Omit<PlannerData, 'toast' | 'weddingId'>;

/** Demo mode starts with the answers from the canvas (Aasha and Rohan, three Falgun dates, 300 guests). */
const DEMO_START: StartingPoint = {
  onboarded: false,
  role: 'Bride',
  kind: 'wedding',
  subjectName: '',
  title: '',
  pickedKind: undefined,
  brideName: 'Aasha',
  groomName: 'Rohan',
  city: 'Kathmandu',
  abroad: true,
  livesIn: 'United States',
  livesCountry: 'US',
  livesCity: 'Dallas–Fort Worth',
  plan: 'both',
  celebrations: [
    { id: 'demo-engagement', kind: 'engagement', country: 'US', city: 'Dallas–Fort Worth', dateKey: '2083-09-25', guests: 80 },
    { id: 'demo-wedding', kind: 'wedding', country: 'NP', city: 'Kathmandu' },
  ],
  activeCelebration: 'demo-wedding',
  laganDates: ['2083-11-11', '2083-11-16', '2083-11-20'],
  guests: 300,
  budget: '20-35',
  needs: ['venue', 'photo', 'makeup', 'mehendi', 'decor', 'band'],
  phone: '415 555 0132',
  shortlist: ['candid-cinematic', 'bridal-makeup', 'mandap-floral', 'panche-baja'],
  requestIds: {} as Record<string, string>,
  requests: SAMPLE_REQUESTS,
  threads: SAMPLE_THREADS,
  holds: {},
  booked: {},
  reviewed: {},
  asked: {},
  malas: SAMPLE_MALAS,
  malaTurns: [],
  malaDraft: '',
  lang: 'en',
  notify: { replies: true, mala: true, saait: false },
};

/** Everyone else starts with nothing, and onboarding fills it in. */
const BLANK_START: StartingPoint = {
  ...DEMO_START,
  // Nobody's picked a ceremony yet: Discover and Home talk about "a ceremony", not a wedding.
  kind: 'other',
  brideName: '',
  groomName: '',
  abroad: false,
  livesIn: '',
  livesCountry: 'NP',
  livesCity: '',
  plan: 'nepal',
  celebrations: [{ id: 'home-wedding', kind: 'wedding', country: 'NP', city: 'Kathmandu' }],
  activeCelebration: undefined,
  laganDates: [],
  budget: 'unsure',
  needs: [],
  phone: '',
  shortlist: [],
  requestIds: {},
  requests: [],
  threads: {},
  holds: {},
  booked: {},
  reviewed: {},
  asked: {},
  malas: [],
};

// Everyone starts with nothing, demo builds too: the first screen is for looking around, and a
// plan's answers are whatever the person gives in setup.
const START = BLANK_START;

/**
 * SAMPLE ONLY: a demo build has no vendors to reply, so a wedding made in one gets the sample
 * conversations, a sent mala and a shortlist, so the Inbox and Profile have something to show.
 */
export function seedDemoActivity() {
  const s = usePlanner.getState();
  if (!DEMO || s.kind !== 'wedding' || Object.keys(s.threads).length) return;
  usePlanner.setState({
    requests: DEMO_START.requests,
    threads: DEMO_START.threads,
    malas: DEMO_START.malas,
    shortlist: s.shortlist.length ? s.shortlist : DEMO_START.shortlist,
  });
}

/**
 * Everything a couple has told us and done, kept on the device between launches. Outside demo
 * mode it is a cache of the database: data/sync.ts fills it after sign-in, and the actions below
 * write through, undoing themselves and saying why if the database refuses.
 */
export const usePlanner = create<PlannerState>()(
  persist(
    (set, get) => {
      /** Run a database write; if it fails, undo the local change and tell the couple. */
      const remote = (write: () => Promise<unknown>, undo?: () => void) => {
        if (DEMO) return;
        write().catch((err: Error) => {
          undo?.();
          get().showToast({ text: err.message, icon: 'information-circle' });
        });
      };
      /** Co-plan: true (with a toast saying why) when this person can't do that on this wedding. */
      const refuse = (need: 'plan' | 'book' | 'couple') => {
        const why = DEMO || get().weddingId ? refusal(need) : null;
        if (why) get().showToast({ text: why, icon: 'information-circle' });
        return !!why;
      };
      /** The wedding as the database wants it. */
      const weddingFields = (): api.WeddingFields => {
        const w = get();
        return {
          kind: w.kind, subjectName: w.subjectName, title: w.title,
          role: w.role, brideName: w.brideName, groomName: w.groomName, city: w.city, abroad: w.abroad, livesIn: w.livesIn,
          livesCountry: w.livesCountry, livesCity: w.livesCity, plan: w.plan, celebrations: w.celebrations,
          guests: w.guests, budget: w.budget, needs: w.needs, laganDates: w.laganDates,
        };
      };
      /** Edits to a saved wedding are saved a moment later, so typing a name isn't a write per letter. */
      let saveTimer: ReturnType<typeof setTimeout> | undefined;
      const saveWeddingSoon = () => {
        const id = get().weddingId;
        if (DEMO || !id) return;
        clearTimeout(saveTimer);
        saveTimer = setTimeout(
          () =>
            remote(() =>
              api.saveWedding(weddingFields(), id, (ids) =>
                set((s) => ({
                  celebrations: s.celebrations.map((c) => (ids[c.id] ? { ...c, id: ids[c.id] } : c)),
                  activeCelebration: s.activeCelebration && ids[s.activeCelebration] ? ids[s.activeCelebration] : s.activeCelebration,
                })),
              ),
            ),
          800,
        );
      };

      return {
  ...START,
  toast: null,

  update: (patch) => {
    if (Object.keys(patch).some((k) => k !== 'phone') && refuse('couple')) return;
    set(patch);
    // The wedding at home follows the home city.
    if (patch.city) set((s) => ({ celebrations: s.celebrations.map((c) => (c.country === 'NP' && !c.dateKey ? { ...c, city: patch.city! } : c)) }));
    saveWeddingSoon();
  },
  setPlan: (plan) => {
    if (refuse('couple')) return;
    const s = get();
    if (!CEREMONIES_ABROAD) plan = 'nepal';
    const celebrations = celebrationsFor(plan, s.city, s.livesCountry, s.livesCity, s.celebrations);
    const active = celebrations.find((c) => c.id === s.activeCelebration) ?? celebrations.find((c) => c.country === 'NP') ?? celebrations[0];
    set({ plan, celebrations, activeCelebration: active?.id });
    saveWeddingSoon();
  },
  setLivesIn: (country, city) => {
    if (refuse('couple')) return;
    const c = countryByCode(country);
    const livesCity = country === 'NP' ? '' : city ?? (c.metros.includes(get().livesCity) ? get().livesCity : c.metros[0] ?? '');
    const s = get();
    // Living in Nepal means there's nowhere "where we live" to have a wedding abroad.
    const plan: Plan = country === 'NP' || !CEREMONIES_ABROAD ? 'nepal' : s.plan;
    const celebrations = celebrationsFor(plan, s.city, country, livesCity, s.celebrations.map((x) => (x.country !== 'NP' ? { ...x, country, city: livesCity } : x)));
    set({ livesCountry: country, livesCity, livesIn: country === 'NP' ? '' : c.name, abroad: country !== 'NP', plan, celebrations });
    saveWeddingSoon();
  },
  updateCelebration: (id, patch) => {
    if (refuse('couple')) return;
    set((s) => ({ celebrations: s.celebrations.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
    saveWeddingSoon();
  },
  addCelebration: (kind) => {
    if (refuse('couple')) return;
    const s = get();
    // Pre-wedding events go where the wedding is; a party goes where they live.
    const home = s.celebrations.find((c) => c.kind === 'wedding') ?? s.celebrations[0];
    const abroadPlace = CEREMONIES_ABROAD && kind === 'party' && s.livesCountry !== 'NP' ? { country: s.livesCountry, city: s.livesCity } : undefined;
    const place = abroadPlace ?? { country: home?.country ?? 'NP', city: home?.city ?? s.city };
    const c: Celebration = { id: newCelebrationId(), kind, ...place, guests: kind === 'reception' ? s.guests : Math.min(s.guests, 120) };
    set({ celebrations: [...s.celebrations, c] });
    saveWeddingSoon();
  },
  removeCelebration: (id) => {
    if (refuse('couple')) return;
    const s = get();
    if (s.celebrations.length <= 1) return;
    const celebrations = s.celebrations.filter((c) => c.id !== id);
    set({ celebrations, activeCelebration: s.activeCelebration === id ? celebrations[0]?.id : s.activeCelebration });
    saveWeddingSoon();
  },
  setActiveCelebration: (id) => set({ activeCelebration: id }),
  toggleLaganDate: (key) => {
    if (refuse('couple')) return;
    set((s) => ({
      laganDates: s.laganDates.includes(key)
        ? s.laganDates.filter((k) => k !== key)
        : [...s.laganDates, key].sort(),
    }));
    saveWeddingSoon();
  },
  toggleNeed: (id) => {
    if (refuse('couple')) return;
    set((s) => ({ needs: s.needs.includes(id) ? s.needs.filter((n) => n !== id) : [...s.needs, id] }));
    saveWeddingSoon();
  },
  toggleShortlist: (vendorId) => {
    if (refuse('plan')) return;
    const before = get().shortlist;
    const on = !before.includes(vendorId);
    set({ shortlist: on ? [...before, vendorId] : before.filter((id) => id !== vendorId) });
    if (on) track('shortlisted');
    const weddingId = get().weddingId;
    if (weddingId) remote(() => api.setShortlisted(weddingId, vendorId, on), () => set({ shortlist: before }));
  },
  addToShortlist: (vendorIds) => {
    if (refuse('plan')) return;
    const before = get().shortlist;
    const added = vendorIds.filter((id) => !before.includes(id));
    set({ shortlist: [...before, ...added] });
    const weddingId = get().weddingId;
    if (weddingId) remote(() => Promise.all(added.map((id) => api.setShortlisted(weddingId, id, true))), () => set({ shortlist: before }));
  },
  askVendor: (vendorId, note) => {
    if (refuse('plan')) return;
    const s = get();
    if (s.asked[vendorId]) return;
    // Optimistic: at least this family, plus whoever had asked before.
    const guess = Math.max(1, (getVendor(vendorId)?.asks ?? 0) + 1);
    set({ asked: { ...s.asked, [vendorId]: guess } });
    s.showToast({ text: 'We’ll take your ask to them.', icon: 'checkmark-badge-01' });
    const weddingId = s.weddingId;
    if (!weddingId) return;
    remote(
      async () => {
        const n = await api.askVendor(vendorId, weddingId, s.laganDates[0], s.guests, note);
        set((now) => ({ asked: { ...now.asked, [vendorId]: n } }));
      },
      () => set((now) => ({ asked: Object.fromEntries(Object.entries(now.asked).filter(([id]) => id !== vendorId)) })),
    );
  },
  sendRequests: (dateKey, vendorIds, from, message, guests, packageId) => {
    if (refuse('plan')) return;
    // A request is a conversation, and a listing nobody has claimed has nobody on the other end.
    // The database refuses one outright; drop them here so a mala or a shortlist still sends to
    // everyone else, and say what happened.
    const unclaimed = vendorIds.filter((id) => getVendor(id)?.joined === false);
    if (unclaimed.length) {
      vendorIds = vendorIds.filter((id) => !unclaimed.includes(id));
      const text =
        unclaimed.length === 1
          ? `${getVendor(unclaimed[0])?.name ?? 'That business'} hasn’t joined Sayapatri yet — ask them to join instead.`
          : `${unclaimed.length} of them haven’t joined Sayapatri yet — ask them to join instead.`;
      get().showToast({ text, icon: 'information-circle' });
      if (!vendorIds.length) return;
    }
    set((s) => {
      const now = new Date();
      const time = clock();
      const threads = { ...s.threads };
      for (const vendorId of vendorIds) {
        const text = message ?? requestMessage(dateLabel(dateKey), guests ?? s.guests, s.kind);
        const prev = threads[vendorId];
        threads[vendorId] = {
          vendorId,
          dateKey,
          guests: guests ?? s.guests,
          packageId: packageId ?? prev?.packageId,
          unread: false,
          time,
          messages: [...(prev?.messages ?? []), { id: `${now.getTime()}-${vendorId}`, from: 'me', text, time }],
        };
      }
      return {
        threads,
        requests: [{ id: `${now.getTime()}`, dateKey, vendorIds, sentAt: now.getTime(), from }, ...s.requests],
      };
    });
    const weddingId = get().weddingId;
    if (weddingId) {
      const text = message ?? requestMessage(dateLabel(dateKey), guests ?? get().guests, get().kind);
      remote(async () => {
        const ids = await api.sendRequests({ weddingId, dateKey, vendorIds, guests: guests ?? get().guests, source: from, message: text, packageId });
        set((s) => ({ requestIds: { ...s.requestIds, ...ids } }));
        track('request_sent', { vendors: vendorIds.length });
      });
    }
  },
  sendMessage: (vendorId, text) => {
    if (refuse('plan')) return;
    set((s) => {
      const t = s.threads[vendorId];
      if (!t) return {};
      const now = new Date();
      const time = clock();
      return { threads: { ...s.threads, [vendorId]: { ...t, time, messages: [...t.messages, { id: `${now.getTime()}`, from: 'me', text, time }] } } };
    });
    const requestId = get().requestIds[vendorId];
    if (requestId) remote(() => api.sendMessage(requestId, text));
  },
  markRead: (vendorId) => {
    set((s) => (s.threads[vendorId]?.unread ? { threads: { ...s.threads, [vendorId]: { ...s.threads[vendorId], unread: false } } } : {}));
    const requestId = get().requestIds[vendorId];
    if (requestId) remote(() => api.markRead(requestId));
  },
  receive: (vendorId, text) =>
    set((s) => {
      const t = s.threads[vendorId];
      if (!t) return {};
      const time = clock();
      const msg: Message = { id: `${vendorId}-${t.messages.length}-${time}`, from: 'vendor', text, time };
      return { threads: { ...s.threads, [vendorId]: { ...t, time, unread: true, messages: [...t.messages, msg] } } };
    }),
  holdDate: (vendorId, hold) => set((s) => ({ holds: { ...s.holds, [vendorId]: hold } })),
  setVisit: (vendorId, visit) =>
    set((s) => (s.holds[vendorId] ? { holds: { ...s.holds, [vendorId]: { ...s.holds[vendorId], visit } } } : {})),
  confirmBooking: async (vendorId) => {
    if (refuse('book')) return false;
    const before = get().booked;
    const dateKey = get().holds[vendorId]?.dateKey ?? get().threads[vendorId]?.dateKey;
    if (!dateKey) return false;
    const requestId = get().requestIds[vendorId];
    if (!DEMO && requestId) {
      // Not optimistic: a booking is only a booking once the database agrees.
      try {
        await api.confirmBooking(requestId);
      } catch (err) {
        get().showToast({ text: err instanceof Error ? err.message : 'Couldn’t book it. Try again.', icon: 'information-circle' });
        return false;
      }
    }
    set({ booked: { ...before, [vendorId]: dateKey } });
    track('booked');
    return true;
  },
  leaveReview: async (vendorId, rating, body) => {
    const requestId = get().requestIds[vendorId];
    if (!DEMO) {
      try {
        if (!requestId) throw new Error('This booking isn’t saved yet. Try again in a moment.');
        await api.leaveReview(requestId, rating, body.trim());
      } catch (err) {
        get().showToast({ text: err instanceof Error ? err.message : 'That didn’t save. Try again.', icon: 'information-circle' });
        return false;
      }
    }
    set((s) => ({ reviewed: { ...s.reviewed, [vendorId]: rating } }));
    track('review_left', { rating });
    return true;
  },
  setMalaTurns: (fn) => set((s) => ({ malaTurns: fn(s.malaTurns) })),
  setMalaDraft: (malaDraft) => set({ malaDraft }),
  rememberMala: (mala) => {
    const before = get().malas.find((m) => m.id === mala.id);
    set((s) => ({ malas: [mala, ...s.malas.filter((m) => m.id !== mala.id)] }));
    // Malas Mala strung on the server are kept there too: a swap or a send survives a reload and
    // shows on the other phone. Ones strung on the phone have no server copy to update.
    const changed = before && (before.vendorIds.join() !== mala.vendorIds.join() || before.status !== mala.status || before.title !== mala.title || before.dateKey !== mala.dateKey);
    if (changed && api.isUuid(mala.id)) {
      remote(() => api.saveMala(mala.id, { title: mala.title, date_bs: mala.dateKey, vendor_ids: mala.vendorIds, status: mala.status, total: mala.total }));
    }
  },
  setLang: (lang) => set({ lang }),
  toggleNotify: (key) => {
    const before = get().notify;
    const next = { ...before, [key]: !before[key] };
    set({ notify: next });
    remote(() => api.saveNotify(next), () => set({ notify: before }));
  },
  showToast: (toast) => set({ toast: { ...toast, id: nextToast++ } }),
  hideToast: () => set({ toast: null }),
  finishOnboarding: () => set({ onboarded: true }),
  hydrate: (patch) => set(patch),
  startEvent: (kind, needs, guests) => {
    clearTimeout(saveTimer);
    // A clean plan for another ceremony. The one they had is kept elsewhere (store/events.ts);
    // where they live and which city they're in carry over, because those rarely change.
    const { city, abroad, livesIn, livesCountry, livesCity } = get();
    set({
      ...BLANK_START,
      kind, needs, guests, pickedKind: kind,
      city, abroad, livesIn, livesCountry, livesCity,
      role: '', subjectName: '', title: '', brideName: '', groomName: '',
      laganDates: [], shortlist: [], asked: {}, onboarded: false, weddingId: undefined, toast: null,
    });
  },
  signOut: () => {
    clearTimeout(saveTimer);
    // Back to a clean slate: nothing of this couple's stays on the device for the next person.
    set({ ...BLANK_START, onboarded: false, weddingId: undefined, toast: null });
    if (!DEMO) api.signOut().catch(() => undefined);
  },
      };
    },
    {
      name: 'sayapatri-planner',
      version: 3,
      // Version 1 had one wedding in one city; give it a plan and a celebration. Up to version 2
      // a demo build started everyone on the sample couple's plan; someone who hadn't made one of
      // their own starts clean now, as a visitor.
      migrate: (persisted, version) => {
        const p = persisted as Partial<PlannerData>;
        if (version < 3 && DEMO && !p.onboarded) return { ...p, ...BLANK_START } as PlannerState;
        if (version < 2) {
          const country = p.abroad ? 'US' : 'NP';
          return {
            ...p,
            plan: 'nepal',
            livesCountry: country,
            livesCity: '',
            celebrations: [{ id: newCelebrationId(), kind: 'wedding', country: 'NP', city: p.city ?? 'Kathmandu' }],
          } as PlannerState;
        }
        return p as PlannerState;
      },
      storage: createJSONStorage(kv),
      // Toasts and the open Mala conversation are for this session only.
      partialize: ({ toast, malaTurns, ...rest }) => rest,
    },
  ),
);

/** The name we greet: the bride's or groom's, depending on who is planning. */
export const greetName = (s: Pick<PlannerState, 'role' | 'brideName' | 'groomName' | 'kind'>) =>
  s.kind !== 'wedding'
    ? ''
    : (s.role === 'Groom' ? s.groomName : s.brideName).trim();

/** A saved mala as a package, priced for the current guest count. */
/** A saved mala, rebuilt at today's prices in the money of the place it was planned for. */
export const malaPackage = (m: SavedMala, guests: number) =>
  packageFrom(m.title, m.dateKey, m.vendorIds, guests, m.request.place, m.request.kind);

// The catalogue filters itself by the ceremony being planned, so every list in the app — Discover,
// search, browse, the mala — follows a switch without each screen knowing about events.
setActiveKind(usePlanner.getState().kind);
usePlanner.subscribe((s, prev) => {
  if (s.kind !== prev.kind) setActiveKind(s.kind);
});
