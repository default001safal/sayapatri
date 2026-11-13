import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';

import { DEMO } from '@/lib/mode';
import { supabase } from '@/lib/supabase';

export type AuthResult = { ok: true } | { ok: false; message: string };

/**
 * Ways to sign in, from EXPO_PUBLIC_SIGN_IN ("google,email" unless set). Texted codes need an SMS
 * provider, so the phone only appears once it's listed ("google,email,phone"). Demo shows all three.
 */
const LISTED = (process.env.EXPO_PUBLIC_SIGN_IN ?? 'google,email').split(',').map((m: string) => m.trim());
export const SIGN_IN = {
  google: DEMO || LISTED.includes('google'),
  email: DEMO || LISTED.includes('email'),
  phone: DEMO || LISTED.includes('phone'),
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

/** What went wrong, in words a couple can act on. */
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
 * Text a sign-in code. Couples sign up as "couple", so the database gives them a couple profile.
 * In demo mode nothing is sent and any six digits will do.
 */
export async function sendCode(phone: string): Promise<AuthResult> {
  if (DEMO) return { ok: true };
  const { error } = await supabase.auth.signInWithOtp({ phone, options: { data: { role: 'couple' } } });
  return error ? { ok: false, message: explain(error.message) } : { ok: true };
}

export async function verifyCode(phone: string, token: string): Promise<AuthResult> {
  if (DEMO) return { ok: true };
  const { error } = await supabase.auth.verifyOtp({ phone, token, type: 'sms' });
  return error ? { ok: false, message: explain(error.message) } : { ok: true };
}

/** Email a sign-in code. New accounts are made as "couple". */
export async function sendEmailCode(email: string): Promise<AuthResult> {
  if (DEMO) return { ok: true };
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { data: { role: 'couple' } } });
  return error ? { ok: false, message: explain(error.message) } : { ok: true };
}

export async function verifyEmailCode(email: string, token: string): Promise<AuthResult> {
  if (DEMO) return { ok: true };
  const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token, type: 'email' });
  return error ? { ok: false, message: explain(error.message) } : { ok: true };
}

const GOOGLE_DOWN = 'Google sign-in didn’t work just now. Try again, or get a code by email.';

/** Where Google sends the browser back to: the app's own link, which the browser hands over. */
export const GOOGLE_RETURN = () => Linking.createURL('onboarding/auth');

/**
 * Sign in with Google in the browser; Supabase sends the session back on the app's link.
 * `cancelled` when they closed the browser, so the screen can say nothing.
 */
export async function signInWithGoogle(): Promise<AuthResult | { ok: false; cancelled: true }> {
  if (DEMO) return { ok: true };
  const redirectTo = GOOGLE_RETURN();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  });
  if (error || !data?.url) return { ok: false, message: GOOGLE_DOWN };
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return { ok: false, cancelled: true };
  // The session comes back in the link: tokens after "#", or a code to swap for them.
  const params = new URLSearchParams(result.url.replace(/^[^?#]*[?#]/, '').replace('#', '&'));
  if (params.get('error_description')) return { ok: false, message: GOOGLE_DOWN };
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

/** Digits only, with the country code: "+9779801234567". */
export const toE164 = (dial: string, local: string) => `${dial}${local.replace(/\D/g, '').replace(/^0+/, '')}`;
