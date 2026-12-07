// The launch, as both apps see it: when vendors and couples open, the founding offer, and the
// four plans. The dates live in the database (public.launch) so they can move without an app
// update; the values below are what the apps fall back to until it answers, and what demo builds use.
import { useEffect } from 'react';
import { create } from 'zustand';

import { fromAD, monthName } from '@/lib/bs-calendar';
import { DEMO } from '@/lib/mode';
import { supabase } from '@/lib/supabase';

export type Plan = 'free' | 'pro' | 'premium' | 'business';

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
  /** Business, and each space, branch or trade bought on top of it. Rupees a month, VAT included. */
  businessPrice: number;
  spacePrice: number;
  branchPrice: number;
  categoryPrice: number;
  /** Where vendor links and invitations live (public.launch.site_url). */
  siteUrl: string;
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
  businessPrice: 9000,
  spacePrice: 3500,
  branchPrice: 6000,
  categoryPrice: 2500,
  siteUrl: 'https://sayapatri.vercel.app',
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
              businessPrice: l.business_price ?? LAUNCH_DEFAULTS.businessPrice,
              spacePrice: l.space_price ?? LAUNCH_DEFAULTS.spacePrice,
              branchPrice: l.branch_price ?? LAUNCH_DEFAULTS.branchPrice,
              categoryPrice: l.category_price ?? LAUNCH_DEFAULTS.categoryPrice,
              siteUrl: (l.site_url ?? LAUNCH_DEFAULTS.siteUrl).replace(/\/$/, ''),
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

const RANK: Record<Plan, number> = { free: 0, pro: 1, premium: 2, business: 3 };
/** Whether a plan includes everything another one does: Business has all of Premium. */
export const atLeast = (plan: Plan, needs: Plan) => RANK[plan] >= RANK[needs];

/**
 * What each plan allows. Infinity = no limit. The database keeps the same limits
 * (public.plan_limits) and refuses past them; these only shape what the app offers.
 * Spaces and branches count beyond the main ones; trades include the main one.
 */
export const LIMITS: Record<Plan, { photos: number; packages: number; offers: boolean; featured: boolean; logins: number; categories: number; spaces: number; branches: number }> = {
  free: { photos: 8, packages: 2, offers: false, featured: false, logins: 1, categories: 1, spaces: 0, branches: 0 },
  pro: { photos: Infinity, packages: 4, offers: true, featured: false, logins: 2, categories: 1, spaces: 0, branches: 0 },
  premium: { photos: Infinity, packages: 4, offers: true, featured: true, logins: 5, categories: 2, spaces: 0, branches: 0 },
  business: { photos: Infinity, packages: 4, offers: true, featured: true, logins: 10, categories: 3, spaces: 2, branches: 1 },
};

export const PLANS: Plan[] = ['free', 'pro', 'premium', 'business'];
export const PLAN_NAME: Record<Plan, string> = { free: 'Free', pro: 'Pro', premium: 'Premium', business: 'Business' };
/** Said under the English name, the way the plan screen and the posts show them. */
export const PLAN_NE: Record<Plan, string> = { free: 'निःशुल्क', pro: 'व्यावसायिक', premium: 'विशेष', business: 'संस्था' };

/** "plan_limit:photos:8" from the database, said for people. Undefined for any other error. */
export function planLimitMessage(error: string): string | undefined {
  const m = /plan_limit:(\w+):(\d+)/.exec(error);
  if (!m) return undefined;
  const n = Number(m[2]);
  const said: Record<string, string> = {
    photos: `Your plan holds ${n} photos. More with Pro`,
    packages: `Your plan holds ${n} packages`,
    categories: n ? `Your plan adds ${n} more ${n === 1 ? 'trade' : 'trades'}. More with Business` : 'More trades come with Premium and Business',
    spaces: n ? `Your plan has ${n} ${n === 1 ? 'space' : 'spaces'}. Ask us to add one` : 'Spaces with their own calendars come with Business',
    branches: n ? `Your plan has ${n} ${n === 1 ? 'branch' : 'branches'}. Ask us to add one` : 'Branches come with Business',
    logins: n === 1 ? 'Free has one login. Teammates come with Pro' : `Your plan has ${n} logins, you included`,
  };
  return said[m[1]] ?? 'That’s past what your plan holds';
}

/** The four plans side by side, as the plan screen and the sign-up pages show them. Nothing here needs a person at Sayapatri. */
export const PLAN_ROWS: { label: string; free: string; pro: string; premium: string; business: string; soon?: boolean }[] = [
  { label: 'Your page, prices and calendar', free: 'Yes', pro: 'Yes', premium: 'Yes', business: 'Yes' },
  { label: 'Requests and chat, no commission', free: 'Yes', pro: 'Yes', premium: 'Yes', business: 'Yes' },
  { label: 'A reminder when a request waits 2 hours', free: 'Yes', pro: 'Yes', premium: 'Yes', business: 'Yes' },
  { label: 'Reviews and the Verified badge', free: 'Yes', pro: 'Yes', premium: 'Yes', business: 'Yes' },
  { label: 'Photos', free: 'Up to 8', pro: 'No limit', premium: 'No limit', business: 'No limit' },
  { label: 'Packages', free: 'Up to 2', pro: 'Up to 4', premium: 'Up to 4', business: 'Up to 4' },
  { label: 'Trades you’re found under', free: '1', pro: '1', premium: '2', business: '3, more at extra cost' },
  { label: 'Halls, lawns or teams with their own calendars', free: '—', pro: '—', premium: '—', business: '2, more at extra cost' },
  { label: 'Branches in other areas or cities', free: '—', pro: '—', premium: '—', business: '1, more at extra cost' },
  { label: 'Team logins, you included', free: '1', pro: '2', premium: '5', business: '10' },
  { label: 'Seasonal offers on Discover', free: '—', pro: 'Yes', premium: 'Shown first', business: 'Shown first' },
  { label: 'Mala writes your page, in Nepali and English', free: 'Yes', pro: 'Yes', premium: 'Yes', business: 'Yes' },
  { label: 'Mala drafts your replies and quotes', free: '—', pro: 'Yes', premium: 'Yes', business: 'Yes' },
  { label: 'Mala explains your month and writes Instagram captions', free: '—', pro: '—', premium: 'Yes', business: 'Yes' },
  { label: 'A nudge to families who haven’t answered your quote', free: '—', pro: '—', premium: 'After 3 days', business: 'After 3 days' },
  { label: 'What Sayapatri brought you', free: 'Views and requests', pro: 'Full report each month', premium: 'Report, with Mala’s read of it', business: 'Report, with Mala’s read of it' },
  { label: 'Featured in your city', free: '—', pro: '—', premium: 'Every month, more in lagan season', business: 'Every month, more in lagan season' },
  { label: 'Calendar sync with Google or your phone', free: '—', pro: 'Yes', premium: 'Yes', business: 'Yes', soon: true },
  { label: 'Demand calendar: the dates families in your city are planning', free: '—', pro: '—', premium: 'Yes', business: 'Yes', soon: true },
  { label: 'Help', free: 'Help centre', pro: 'Help centre and email', premium: 'Email, answered first', business: 'Email, answered first' },
  { label: 'New features', free: '—', pro: '—', premium: 'First to try them', business: 'First to try them' },
];
