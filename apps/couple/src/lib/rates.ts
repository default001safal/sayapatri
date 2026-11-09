import { create } from 'zustand';

import { FX } from '@/data/world';

/** Rupees per unit of each currency. Built-in until the database's fx_rates load (data/sync.ts). */
export const useRates = create<{ rates: Record<string, number> }>(() => ({ rates: FX }));
