/**
 * Every plan this person has on the go, and which one they're looking at.
 *
 * One plan is one ceremony. The planner store always holds the ACTIVE one, so every screen that
 * already reads the planner — Home, Discover, the mala, the chats — follows the switch without
 * knowing anything about events. Switching live reloads from the database; in a demo build each
 * plan is kept as a snapshot here so it really does switch.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/lib/storage';

import type { EventSummary } from '@/data/api';
import { eventTitle, getEvent, type EventKind } from '@/data/events';
import { DEMO } from '@/lib/mode';
import { usePlanner } from '@/store/planner';

type EventsState = {
  events: EventSummary[];
  activeId?: string;
  /** Demo builds only: each plan's whole planner state, so switching isn't a lie. */
  snapshots: Record<string, unknown>;
  /**
   * While a second ceremony is being set up: the plan to go back to if they change their mind.
   * Unset the rest of the time.
   */
  pendingFrom?: string;
  hydrate: (patch: Partial<Pick<EventsState, 'events' | 'activeId' | 'snapshots' | 'pendingFrom'>>) => void;
  reset: () => void;
};

export const useEvents = create<EventsState>()(
  persist(
    (set) => ({
      events: [],
      activeId: undefined,
      snapshots: {},
      pendingFrom: undefined,
      hydrate: (patch) => set(patch),
      reset: () => set({ events: [], activeId: undefined, snapshots: {}, pendingFrom: undefined }),
    }),
    { name: 'sayapatri-events', version: 1, storage: createJSONStorage(kv) },
  ),
);

/** What the planner holds right now, as a row for the list. */
export function summaryOfPlanner(id: string): EventSummary {
  const p = usePlanner.getState();
  return {
    id,
    kind: p.kind,
    title: p.title,
    subjectName: p.subjectName,
    brideName: p.brideName,
    groomName: p.groomName,
    role: p.role,
    city: p.city,
    dates: p.laganDates,
    needs: p.needs,
    booked: Object.keys(p.booked ?? {}).length,
    createdAt: new Date().toISOString(),
  };
}

/** The plan on screen, named and counted, for the Home ribbon and the switcher. */
export function useActiveEvent() {
  const kind = usePlanner((s) => s.kind);
  const laganDates = usePlanner((s) => s.laganDates);
  const needs = usePlanner((s) => s.needs);
  const booked = usePlanner((s) => s.booked);
  const title = usePlanner((s) => eventTitle(s));
  const count = useEvents((s) => s.events.length);
  return {
    kind,
    title,
    spec: getEvent(kind),
    dates: laganDates,
    booked: Object.keys(booked ?? {}).length,
    /** What they set out to book, so "4 of 9" means something. */
    total: Math.max((needs.length ? needs : getEvent(kind).needs).length, Object.keys(booked ?? {}).length),
    /** More than one plan on the go: Home's ribbon becomes a switcher. */
    several: count > 1,
  };
}

/** The other plans, for the switcher. */
export function useOtherEvents(): EventSummary[] {
  const events = useEvents((s) => s.events);
  const activeId = useEvents((s) => s.activeId);
  return events.filter((e) => e.id !== activeId);
}

/** "Aarav's bratabandha" for a row in the switcher. */
export const summaryTitle = (e: EventSummary) => eventTitle(e);

/** Demo builds: keep the planner's whole state under this id, so we can come back to it. */
export function snapshotPlanner(id: string) {
  if (!DEMO || !id) return;
  const { toast, ...rest } = usePlanner.getState() as Record<string, unknown> & { toast?: unknown };
  useEvents.setState((s) => ({
    snapshots: { ...s.snapshots, [id]: JSON.parse(JSON.stringify(rest)) },
    events: s.events.map((e) => (e.id === id ? summaryOfPlanner(id) : e)),
  }));
}

/** Demo builds: put a snapshot back. */
export function restorePlanner(id: string): boolean {
  const snap = useEvents.getState().snapshots[id];
  if (!DEMO || !snap) return false;
  usePlanner.setState(snap as never);
  return true;
}

let seq = 0;
export const newEventId = () => `ev-${Date.now().toString(36)}-${seq++}`;

/**
 * Demo builds have no database to list plans from, so the plan already in the planner is written
 * into the list the first time something asks for it.
 */
export function rememberDemoEvent() {
  if (!DEMO) return;
  const s = useEvents.getState();
  const id = s.activeId ?? newEventId();
  const row = summaryOfPlanner(id);
  useEvents.setState({ events: [...s.events.filter((e) => e.id !== id), row], activeId: id, pendingFrom: undefined });
  snapshotPlanner(id);
}

/** A name for a plan with nothing filled in yet, so the switcher never shows an empty row. */
export const placeholderTitle = (kind: EventKind) => `New ${getEvent(kind).noun}`;
