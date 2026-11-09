import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { IconName } from '@/components/Icon';
import type { CategoryId } from '@/data/vendors';
import { dateLabel, type DateKey } from '@/lib/bs-calendar';
import { packageFrom, type MalaRequest, type MalaTurn } from '@/lib/mala';
import { DEMO } from '@/lib/mode';
import * as api from '@/data/api';

export const ROLES = ['Bride', 'Groom', 'Parent', 'Sibling', 'Other relative', 'Friend or planner'] as const;
export type Role = (typeof ROLES)[number];

/** Budget bands in rupees. `max` is used to say whether a package is within budget. */
export const BUDGETS = [
  { id: 'u10', label: 'Under 10 lakh', min: 0, max: 1_000_000 },
  { id: '10-20', label: '10–20 lakh', min: 1_000_000, max: 2_000_000 },
  { id: '20-35', label: '20–35 lakh', min: 2_000_000, max: 3_500_000 },
  { id: '35-50', label: '35–50 lakh', min: 3_500_000, max: 5_000_000 },
  { id: '50+', label: '50 lakh +', min: 5_000_000, max: Infinity },
  { id: 'unsure', label: 'Not sure yet', min: 0, max: Infinity },
] as const;
export type BudgetId = (typeof BUDGETS)[number]['id'];
export const getBudget = (id: BudgetId) => BUDGETS.find((b) => b.id === id) ?? BUDGETS[2];

export type BookingRequest = {
  id: string;
  dateKey: DateKey;
  vendorIds: string[];
  sentAt: number;
  /** Where it was sent from, e.g. "Garden mala". */
  from: string;
};

export type Message = { id: string; from: 'me' | 'vendor'; text: string; time: string };

/** One conversation with a vendor, opened by a request. */
export type Thread = { vendorId: string; dateKey: DateKey; guests: number; messages: Message[]; unread: boolean; time: string; /** The package asked about, when the vendor offers packages. */ packageId?: string };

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
};

export type Toast = { id: number; text: string; icon?: IconName; action?: { label: string; onPress: () => void } };

export type Lang = 'en' | 'ne';
export type NotifyKey = 'replies' | 'mala' | 'saait';

/** The message a request opens with. */
export const requestMessage = (dateLabelText: string, guests: number) =>
  `नमस्ते! We’re planning our wedding on ${dateLabelText} for about ${guests} guests. Are you free that day?`;

type PlannerState = {
  /** True once the couple has finished onboarding (and, outside demo mode, their wedding is saved). */
  onboarded: boolean;
  /** Their wedding in the database. Unset in demo mode and until onboarding saves it. */
  weddingId?: string;
  /** The database request behind each conversation, by vendor id. */
  requestIds: Record<string, string>;
  role: Role;
  brideName: string;
  groomName: string;
  city: string;
  abroad: boolean;
  livesIn: string;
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
  /** Every mala Mala has strung, newest first. */
  malas: SavedMala[];
  /** The open Mala conversation. Kept here so it survives leaving the tab. */
  malaTurns: MalaTurn[];
  /** Text waiting in Mala's composer, e.g. from a search with no results. */
  malaDraft: string;
  lang: Lang;
  notify: Record<NotifyKey, boolean>;
  toast: Toast | null;

  update: (patch: Partial<Pick<PlannerState, 'role' | 'brideName' | 'groomName' | 'city' | 'abroad' | 'livesIn' | 'guests' | 'budget' | 'phone' | 'needs'>>) => void;
  toggleLaganDate: (key: DateKey) => void;
  toggleNeed: (id: CategoryId) => void;
  toggleShortlist: (vendorId: string) => void;
  addToShortlist: (vendorIds: string[]) => void;
  sendRequests: (dateKey: DateKey, vendorIds: string[], from: string, message?: string, guests?: number, packageId?: string) => void;
  sendMessage: (vendorId: string, text: string) => void;
  markRead: (vendorId: string) => void;
  /** A vendor's reply arriving in a thread. */
  receive: (vendorId: string, text: string) => void;
  holdDate: (vendorId: string, hold: Hold) => void;
  setVisit: (vendorId: string, visit: string) => void;
  /** Resolves true once it's booked; false (with a toast saying why) if the vendor's day is gone. */
  confirmBooking: (vendorId: string) => Promise<boolean>;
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
  brideName: 'Aasha',
  groomName: 'Rohan',
  city: 'Kathmandu',
  abroad: true,
  livesIn: 'United States',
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
  malas: SAMPLE_MALAS,
  malaTurns: [],
  malaDraft: '',
  lang: 'en',
  notify: { replies: true, mala: true, saait: false },
};

/** Everyone else starts with nothing, and onboarding fills it in. */
const BLANK_START: StartingPoint = {
  ...DEMO_START,
  brideName: '',
  groomName: '',
  abroad: false,
  livesIn: '',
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
  malas: [],
};

const START = DEMO ? DEMO_START : BLANK_START;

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
      /** The wedding as the database wants it. */
      const weddingFields = (): api.WeddingFields => {
        const w = get();
        return { role: w.role, brideName: w.brideName, groomName: w.groomName, city: w.city, abroad: w.abroad, livesIn: w.livesIn, guests: w.guests, budget: w.budget, needs: w.needs, laganDates: w.laganDates };
      };
      /** Edits to a saved wedding are saved a moment later, so typing a name isn't a write per letter. */
      let saveTimer: ReturnType<typeof setTimeout> | undefined;
      const saveWeddingSoon = () => {
        const id = get().weddingId;
        if (DEMO || !id) return;
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => remote(() => api.saveWedding(weddingFields(), id)), 800);
      };

      return {
  ...START,
  toast: null,

  update: (patch) => {
    set(patch);
    saveWeddingSoon();
  },
  toggleLaganDate: (key) => {
    set((s) => ({
      laganDates: s.laganDates.includes(key)
        ? s.laganDates.filter((k) => k !== key)
        : [...s.laganDates, key].sort(),
    }));
    saveWeddingSoon();
  },
  toggleNeed: (id) => {
    set((s) => ({ needs: s.needs.includes(id) ? s.needs.filter((n) => n !== id) : [...s.needs, id] }));
    saveWeddingSoon();
  },
  toggleShortlist: (vendorId) => {
    const before = get().shortlist;
    const on = !before.includes(vendorId);
    set({ shortlist: on ? [...before, vendorId] : before.filter((id) => id !== vendorId) });
    const weddingId = get().weddingId;
    if (weddingId) remote(() => api.setShortlisted(weddingId, vendorId, on), () => set({ shortlist: before }));
  },
  addToShortlist: (vendorIds) => {
    const before = get().shortlist;
    const added = vendorIds.filter((id) => !before.includes(id));
    set({ shortlist: [...before, ...added] });
    const weddingId = get().weddingId;
    if (weddingId) remote(() => Promise.all(added.map((id) => api.setShortlisted(weddingId, id, true))), () => set({ shortlist: before }));
  },
  sendRequests: (dateKey, vendorIds, from, message, guests, packageId) => {
    set((s) => {
      const now = new Date();
      const time = clock();
      const threads = { ...s.threads };
      for (const vendorId of vendorIds) {
        const text = message ?? requestMessage(dateLabel(dateKey), guests ?? s.guests);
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
      const text = message ?? requestMessage(dateLabel(dateKey), guests ?? get().guests);
      remote(async () => {
        const ids = await api.sendRequests({ weddingId, dateKey, vendorIds, guests: guests ?? get().guests, source: from, message: text, packageId });
        set((s) => ({ requestIds: { ...s.requestIds, ...ids } }));
      });
    }
  },
  sendMessage: (vendorId, text) => {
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
    return true;
  },
  setMalaTurns: (fn) => set((s) => ({ malaTurns: fn(s.malaTurns) })),
  setMalaDraft: (malaDraft) => set({ malaDraft }),
  rememberMala: (mala) =>
    set((s) => ({ malas: [mala, ...s.malas.filter((m) => m.id !== mala.id)] })),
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
  signOut: () => {
    clearTimeout(saveTimer);
    // Back to a clean slate: nothing of this couple's stays on the device for the next person.
    set({ ...BLANK_START, ...(DEMO ? DEMO_START : {}), onboarded: false, weddingId: undefined, toast: null });
    if (!DEMO) api.signOut().catch(() => undefined);
  },
      };
    },
    {
      name: 'sayapatri-planner',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Toasts and the open Mala conversation are for this session only.
      partialize: ({ toast, malaTurns, ...rest }) => rest,
    },
  ),
);

/** The name we greet: the bride's or groom's, depending on who is planning. */
export const greetName = (s: Pick<PlannerState, 'role' | 'brideName' | 'groomName'>) =>
  (s.role === 'Groom' ? s.groomName : s.brideName).trim() || 'there';

/** A saved mala as a package, priced for the current guest count. */
export const malaPackage = (m: SavedMala, guests: number) => packageFrom(m.title, m.dateKey, m.vendorIds, guests);
