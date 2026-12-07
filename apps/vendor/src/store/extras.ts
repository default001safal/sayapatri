/**
 * What a business has past its main listing: more trades, spaces with their own calendars, and
 * branches. Loaded from the database when a screen needs it, not kept on the device: the plan
 * can change on the server, and the database decides what fits.
 */
import { create } from 'zustand';

import * as api from '@/data/api';
import type { Extras, Space } from '@/data/api';
import type { CategoryId } from '@/data/categories';
import type { DateKey } from '@/lib/bs-calendar';
import { DEMO } from '@/lib/mode';
import { useBusiness, type DayState } from '@/store/business';

type ExtrasState = Extras & {
  loaded: boolean;
  load: () => Promise<void>;
  addTrade: (c: CategoryId) => Promise<boolean>;
  removeTrade: (c: CategoryId) => Promise<void>;
  addSpace: (name: string, capacity?: number) => Promise<boolean>;
  removeSpace: (id: string) => Promise<void>;
  addBranch: (area: string, place?: string) => Promise<boolean>;
  removeBranch: (id: string) => Promise<void>;
  setSpaceDay: (spaceId: string, key: DateKey, state: DayState) => void;
};

const say = (err: unknown) => useBusiness.getState().showToast({ text: err instanceof Error ? err.message : 'Something went wrong. Please try again.', icon: 'information-circle' });
const vendor = () => useBusiness.getState().vendorId;
let demoId = 0;

export const useExtras = create<ExtrasState>((set, get) => {
  /** Runs a write; on failure says why and loads the truth again. */
  const write = async (fn: (vendorId: string) => Promise<unknown>): Promise<boolean> => {
    const id = vendor();
    if (DEMO || !id) return true;
    try {
      await fn(id);
      await get().load();
      return true;
    } catch (err) {
      say(err);
      await get().load();
      return false;
    }
  };
  return {
    // DEMO ONLY: the sample garden venue also caters, and has a lawn and a banquet hall.
    trades: DEMO ? ['catering'] : [],
    spaces: DEMO
      ? [{ id: 'demo-lawn', name: 'Garden lawn', capacity: 600, days: {} }, { id: 'demo-hall', name: 'Banquet hall', capacity: 250, days: {} }]
      : [],
    branches: [],
    loaded: false,
    load: async () => {
      const id = vendor();
      if (DEMO || !id) return set({ loaded: true });
      try {
        set({ ...(await api.loadExtras(id)), loaded: true });
      } catch (err) {
        set({ loaded: true });
        say(err);
      }
    },
    addTrade: async (c) => {
      if (DEMO) set({ trades: [...get().trades, c] });
      return write((id) => api.addTrade(id, c));
    },
    removeTrade: async (c) => {
      set({ trades: get().trades.filter((t) => t !== c) });
      await write((id) => api.removeTrade(id, c));
    },
    addSpace: async (name, capacity) => {
      if (DEMO) set({ spaces: [...get().spaces, { id: `demo-${++demoId}`, name, capacity, days: {} }] });
      return write((id) => api.addSpace(id, name, capacity));
    },
    removeSpace: async (spaceId) => {
      set({ spaces: get().spaces.filter((s) => s.id !== spaceId) });
      await write(() => api.removeSpace(spaceId));
    },
    addBranch: async (area, place) => {
      if (DEMO) set({ branches: [...get().branches, { id: `demo-${++demoId}`, area, place }] });
      return write((id) => api.addBranch(id, area, place));
    },
    removeBranch: async (branchId) => {
      set({ branches: get().branches.filter((b) => b.id !== branchId) });
      await write(() => api.removeBranch(branchId));
    },
    setSpaceDay: (spaceId, key, state) => {
      const before = get().spaces;
      const spaces = before.map<Space>((s) => {
        if (s.id !== spaceId) return s;
        const days = { ...s.days };
        if (state === 'free') delete days[key];
        else days[key] = state;
        return { ...s, days };
      });
      set({ spaces });
      if (DEMO || !vendor()) return;
      api.setSpaceDay(spaceId, key, state).catch((err) => {
        set({ spaces: before });
        say(err);
      });
    },
  };
});
