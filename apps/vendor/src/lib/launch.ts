// The launch, as both apps see it: when vendors and couples open, the founding offer, and the
// three plans. The dates live in the database (public.launch) so they can move without an app
// update; the values below are what the apps fall back to until it answers, and what demo builds use.
import { useEffect } from 'react';
import { create } from 'zustand';

import { fromAD, monthName } from '@/lib/bs-calendar';
import { DEMO } from '@/lib/mode';
import { supabase } from '@/lib/supabase';

export type Plan = 'free' | 'pro' | 'premium';

export type Launch = {
  /** ISO dates (AD). Magh 1, 2083 · Falgun 1, 2083 · Shrawan 1, 2084. */
  vendorsOpen: string;
  couplesOpen: string;
  foundingUntil: string;
  foundingCap: number;
  /** Rupees a month. */
  foundingProPrice: number;
  proPrice: number;
  premiumPrice: number;
  /** Founding places still open; unknown until the database answers. */
  foundingLeft?: number;
};

export const LAUNCH_DEFAULTS: Launch = {
  vendorsOpen: '2027-01-15',
  couplesOpen: '2027-02-13',
  foundingUntil: '2027-07-17',
  foundingCap: 1000,
  foundingProPrice: 750,
  proPrice: 1500,
  premiumPrice: 4500,
};

/** Where vendors sign up, for links from the couple app and the posts. Temporary, until there's a domain. */
export const VENDOR_WEB = 'https://default001safal.github.io/sayapatri/vendor/';

/** The ten cities Sayapatri opens in, in the order they're shown. */
export const LAUNCH_CITIES = ['Kathmandu', 'Lalitpur', 'Bhaktapur', 'Pokhara', 'Chitwan', 'Butwal', 'Biratnagar', 'Birgunj', 'Dharan', 'Janakpur'] as const;

type LaunchState = Launch & { loaded: boolean };
export const useLaunch = create<LaunchState>(() => ({ ...LAUNCH_DEFAULTS, loaded: DEMO }));

let asked = false;
/** Reads the launch row once per app run. Safe to call from any screen. */
export function loadLaunch() {
  if (DEMO || asked) return;
  asked = true;
  Promise.all([supabase.from('launch').select('*').eq('id', 1).maybeSingle(), supabase.rpc('founding_left')])
    .then(([row, left]) => {
      const l = row.data;
      useLaunch.setState({
        ...(l
          ? {
              vendorsOpen: l.vendors_open,
              couplesOpen: l.couples_open,
              foundingUntil: l.founding_until,
              foundingCap: l.founding_cap,
              foundingProPrice: l.founding_pro_price,
              proPrice: l.pro_price,
              premiumPrice: l.premium_price,
            }
          : {}),
        foundingLeft: typeof left.data === 'number' ? left.data : undefined,
        loaded: true,
      });
    })
    .catch(() => useLaunch.setState({ loaded: true }));
}

/** The launch settings, loading them on first use. */
export function useLaunchInfo(): LaunchState {
  useEffect(() => loadLaunch(), []);
  return useLaunch();
}

const today = () => new Date().toISOString().slice(0, 10);
/** Whether a date (ISO) has come. */
export const hasCome = (iso: string, now = today()) => now >= iso;

/** "Shrawan 1, 2084 (17 Jul 2027)": both calendars, the way families say a date. */
export function bothCalendars(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  const bs = fromAD(d);
  const ad = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return `${monthName(bs.month)} ${bs.day}, ${bs.year} (${ad})`;
}

/** The plan in force today: a plan past its end date counts as Free until it's renewed. */
export function planNow(plan: Plan, until?: string, now = today()): Plan {
  return plan !== 'free' && until && until < now ? 'free' : plan;
}

/** What each plan allows. Infinity = no limit. */
export const LIMITS: Record<Plan, { photos: number; packages: number; offers: boolean; featured: boolean; logins: number }> = {
  free: { photos: 8, packages: 2, offers: false, featured: false, logins: 1 },
  pro: { photos: Infinity, packages: Infinity, offers: true, featured: false, logins: 2 },
  premium: { photos: Infinity, packages: Infinity, offers: true, featured: true, logins: 5 },
};

export const PLAN_NAME: Record<Plan, string> = { free: 'Free', pro: 'Pro', premium: 'Premium' };

/** The three plans side by side, as the plan screen and the sign-up pages show them. */
export const PLAN_ROWS: { label: string; free: string; pro: string; premium: string; soon?: boolean }[] = [
  { label: 'Your page, prices and calendar', free: 'Yes', pro: 'Yes', premium: 'Yes' },
  { label: 'Requests and chat, no commission', free: 'Yes', pro: 'Yes', premium: 'Yes' },
  { label: 'A reminder when a request waits 2 hours', free: 'Yes', pro: 'Yes', premium: 'Yes' },
  { label: 'Reviews and the Verified badge', free: 'Yes', pro: 'Yes', premium: 'Yes' },
  { label: 'Photos', free: 'Up to 8', pro: 'No limit', premium: 'No limit' },
  { label: 'Packages', free: 'Up to 2', pro: 'Up to 4', premium: 'Up to 4' },
  { label: 'Seasonal offers on Discover', free: '—', pro: 'Yes', premium: 'Shown first' },
  { label: 'Mala writes your page, in Nepali and English', free: 'Yes', pro: 'Yes', premium: 'Yes' },
  { label: 'Mala drafts your replies and quotes', free: '—', pro: 'Yes', premium: 'Yes' },
  { label: 'Mala explains your month and writes Instagram captions', free: '—', pro: '—', premium: 'Yes' },
  { label: 'Calendar sync with Google or your phone', free: '—', pro: 'Yes', premium: 'Yes', soon: true },
  { label: 'What Sayapatri brought you', free: 'Views and requests', pro: 'Full report each month', premium: 'Report, and a call to go through it' },
  { label: 'Demand calendar: the dates families in your city are planning', free: '—', pro: '—', premium: 'Yes', soon: true },
  { label: 'Featured in your city', free: '—', pro: '—', premium: 'Every month, more in lagan season' },
  { label: 'Spotlight on Sayapatri’s Instagram', free: '—', pro: '—', premium: 'Once a season' },
  { label: 'Follow-up on quotes families haven’t answered', free: '—', pro: '—', premium: 'A person at Sayapatri does it' },
  { label: 'Help', free: 'Help centre and chat', pro: 'Priority chat, same day', premium: 'A named contact at Sayapatri' },
  { label: 'Team logins', free: '1', pro: '2', premium: 'Up to 5' },
  { label: 'New features', free: '—', pro: '—', premium: 'First to try them' },
];
