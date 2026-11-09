import { DEMO } from '@/lib/mode';
import { supabase } from '@/lib/supabase';

export type AuthResult = { ok: true } | { ok: false; message: string };

/** What went wrong, in words a couple can act on. */
function explain(message: string): string {
  if (/rate|too many|seconds/i.test(message)) return 'Too many tries. Wait a minute, then try again.';
  if (/invalid.*phone|phone.*invalid/i.test(message)) return 'That number doesn’t look right. Check it and try again.';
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

/** Digits only, with the country code: "+9779801234567". */
export const toE164 = (dial: string, local: string) => `${dial}${local.replace(/\D/g, '').replace(/^0+/, '')}`;
