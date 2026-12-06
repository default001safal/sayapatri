import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { DEMO } from '@/lib/mode';
import { supabase } from '@/lib/supabase';

export type AuthResult = { ok: true } | { ok: false; message: string };

/**
 * Ways to sign in, from EXPO_PUBLIC_SIGN_IN. Google only, unless set: one tap, no code to wait for,
 * and every Android phone already has an account on it. Texted and emailed codes are still here —
 * "google,email" or "google,email,phone" brings them back, with no other change needed.
 * The demo follows the same list, so it shows what the real app shows.
 */
const LISTED = (process.env.EXPO_PUBLIC_SIGN_IN ?? 'google').split(',').map((m: string) => m.trim());
export const SIGN_IN = {
  google: DEMO || LISTED.includes('google'),
  email: LISTED.includes('email'),
  phone: LISTED.includes('phone'),
};

/**
 * Whether Google is switched on in Supabase (Authentication › Sign In / Providers), from the
 * project's public auth settings. Until it is, the button stays hidden instead of failing.
 */
let googleOn: Promise<boolean> | undefined;
function googleEnabled(): Promise<boolean> {
  if (DEMO) return Promise.resolve(SIGN_IN.google);
  googleOn ??= fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '' } })
    .then((r) => r.json())
    .then((settings: { external?: { google?: boolean } }) => SIGN_IN.google && Boolean(settings?.external?.google))
    .catch(() => {
      googleOn = undefined;
      return false;
    });
  return googleOn;
}

export function useGoogleSignIn(): boolean {
  const [on, setOn] = useState(DEMO && SIGN_IN.google);
  useEffect(() => {
    let live = true;
    googleEnabled().then((v) => live && setOn(v));
    return () => {
      live = false;
    };
  }, []);
  return on;
}

/** How many digits the email code has (Supabase › Authentication › Email OTP length). */
export const EMAIL_CODE_LENGTH = Number(process.env.EXPO_PUBLIC_EMAIL_CODE_LENGTH ?? 6) || 6;

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());

/** What went wrong, in words a vendor can act on. */
function explain(message: string): string {
  if (/rate|too many|seconds/i.test(message)) return 'Too many tries. Wait a minute, then try again.';
  if (/invalid.*phone|phone.*invalid/i.test(message)) return 'That number doesn’t look right. Check it and try again.';
  if (/invalid.*email|email.*invalid|unable to validate email/i.test(message)) return 'That email doesn’t look right. Check it and try again.';
  if (/error sending|smtp|email.*(provider|disabled)/i.test(message)) return 'We can’t send emails right now. Please try again a little later.';
  if (/provider|sms|disabled|unsupported/i.test(message)) return 'We can’t send texts right now. Please try again a little later.';
  if (/expired/i.test(message)) return 'That code has expired. Send a new one.';
  if (/token|otp|code/i.test(message)) return 'That code didn’t match. Check the text and try again.';
  if (/network|fetch|connect/i.test(message)) return 'No connection. Check your internet and try again.';
  return 'Something went wrong. Please try again.';
}

/**
 * Text a sign-in code. Vendors sign up as "vendor", so the database gives them a vendor profile.
 * In demo mode nothing is sent and any six digits will do.
 */
export async function sendCode(phone: string): Promise<AuthResult> {
  if (DEMO) return { ok: true };
  const { error } = await supabase.auth.signInWithOtp({ phone, options: { data: { role: 'vendor' } } });
  return error ? { ok: false, message: explain(error.message) } : { ok: true };
}

export async function verifyCode(phone: string, token: string): Promise<AuthResult> {
  if (DEMO) return { ok: true };
  const { error } = await supabase.auth.verifyOtp({ phone, token, type: 'sms' });
  return error ? { ok: false, message: explain(error.message) } : { ok: true };
}

/** Email a sign-in code. New accounts are made as "vendor". */
export async function sendEmailCode(email: string): Promise<AuthResult> {
  if (DEMO) return { ok: true };
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { data: { role: 'vendor' } } });
  return error ? { ok: false, message: explain(error.message) } : { ok: true };
}

export async function verifyEmailCode(email: string, token: string): Promise<AuthResult> {
  if (DEMO) return { ok: true };
  const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token, type: 'email' });
  return error ? { ok: false, message: explain(error.message) } : { ok: true };
}

const GOOGLE_DOWN = SIGN_IN.email
  ? 'Google sign-in didn’t work just now. Try again, or get a code by email.'
  : 'Google sign-in didn’t work just now. Please try again.';

/** Where Google sends a phone back to: the app's own link, which the browser hands over. */
export const GOOGLE_RETURN = () => Linking.createURL('onboarding/auth');

/**
 * Where Google sends a browser back to: this site's own sign-in page. The site may live under a
 * path (/sayapatri/app on the temporary site), which the build knows as EXPO_BASE_URL.
 */
const webReturn = () => `${window.location.origin}${process.env.EXPO_BASE_URL ?? ''}/onboarding/auth`;

/**
 * On the web the whole page goes to Google and comes back, so whatever the sign-in screen meant to
 * do next has to survive the trip. It's small and only lives for the round trip.
 */
const AFTER_KEY = 'sayapatri-google-after';
let taken: { value?: Record<string, string> } | undefined;
/** Read once and remembered: the return page can mount twice while its address is tidied. */
export function takeGoogleAfter(): Record<string, string> | undefined {
  if (taken) return taken.value;
  taken = {};
  try {
    const raw = window.sessionStorage.getItem(AFTER_KEY);
    window.sessionStorage.removeItem(AFTER_KEY);
    taken.value = raw ? (JSON.parse(raw) as Record<string, string>) : undefined;
  } catch {
    // Storage refused (private browsing): carry on without knowing what came next.
  }
  return taken.value;
}

/**
 * Sign in with Google.
 *
 * On a phone, Google opens in an in-app browser and the session comes back on the app's link.
 * `cancelled` when they closed it, so the screen can say nothing.
 *
 * On the web, this page leaves for Google and /onboarding/auth picks up where it left off — a
 * popup would be blocked, because it can only open after Supabase has answered. `after` is what
 * that page should do next (which listing to claim, say); the promise only settles if leaving
 * failed, since on success there is no page left to settle it on.
 */
export async function signInWithGoogle(after?: Record<string, string | undefined>): Promise<AuthResult | { ok: false; cancelled: true }> {
  if (DEMO) return { ok: true };
  if (Platform.OS === 'web') {
    try {
      const keep = Object.fromEntries(Object.entries(after ?? {}).filter(([, v]) => v));
      window.sessionStorage.setItem(AFTER_KEY, JSON.stringify(keep));
    } catch {
      // Private browsing can refuse storage. Signing in still works; only the "what next" is lost.
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: webReturn(), queryParams: { prompt: 'select_account' } },
    });
    return error ? { ok: false, message: GOOGLE_DOWN } : { ok: false, cancelled: true };
  }
  const redirectTo = GOOGLE_RETURN();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  });
  if (error || !data?.url) return { ok: false, message: GOOGLE_DOWN };
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return { ok: false, cancelled: true };
  return finishGoogle(result.url);
}

/**
 * The session Google sent back, from the link it came back on: tokens after "#", or a code to
 * swap for them. Used by the phone flow above and by the web's /onboarding/auth page.
 */
export async function finishGoogle(url: string): Promise<AuthResult> {
  const params = new URLSearchParams(url.replace(/^[^?#]*[?#]/, '').replace('#', '&'));
  if (params.get('error_description') || params.get('error')) return { ok: false, message: GOOGLE_DOWN };
  const code = params.get('code');
  const access = params.get('access_token');
  const refresh = params.get('refresh_token');
  const done = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : access && refresh
      ? await supabase.auth.setSession({ access_token: access, refresh_token: refresh })
      : { error: { message: 'no session' } };
  return done.error ? { ok: false, message: GOOGLE_DOWN } : { ok: true };
}

/**
 * Whether this address is Google handing a session back. Only ever on /onboarding/auth: other
 * pages carry a `code` of their own (a vendor's invite link), which is nothing to do with Google.
 */
export const isGoogleReturn = (url: string) => /\/onboarding\/auth\/?([?#]|$)/.test(url) && /[?#&](access_token|code|error)=/.test(url);

/**
 * On the web the session arrives in the address. It's kept here the moment this file loads, so
 * /onboarding/auth can move the router to the bare address (the router holds its own copy of the
 * address, so tidying the bar by hand doesn't last) and still finish signing in with it.
 */
const returned: string | undefined =
  Platform.OS === 'web' && typeof window !== 'undefined' && isGoogleReturn(window.location.href) ? window.location.href : undefined;
export const googleReturnUrl = () => returned;

/**
 * Finishing happens once, however many times the return page mounts while the address is being
 * tidied: a session can only be swapped for tokens once.
 */
let finishing: Promise<AuthResult> | undefined;
export const finishGoogleOnce = (url: string) => (finishing ??= finishGoogle(url));

/** Digits only, with the country code: "+9779801234567". */
export const toE164 = (dial: string, local: string) => `${dial}${local.replace(/\D/g, '').replace(/^0+/, '')}`;
