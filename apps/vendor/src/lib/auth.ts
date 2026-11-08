import { hasBackend, supabase } from '@/lib/supabase';

export type AuthResult = { ok: true; demo: boolean } | { ok: false; message: string };

/**
 * Text a sign-in code. Vendors sign up with role "vendor" so the database gives them a vendor profile.
 * Without a backend (or before SMS is set up in Supabase), the app carries on in demo mode.
 */
export async function sendCode(phone: string): Promise<AuthResult> {
  if (!hasBackend) return { ok: true, demo: true };
  const { error } = await supabase.auth.signInWithOtp({ phone, options: { data: { role: 'vendor' } } });
  if (error) return { ok: true, demo: true };
  return { ok: true, demo: false };
}

export async function verifyCode(phone: string, token: string, demo: boolean): Promise<AuthResult> {
  if (demo || !hasBackend) return { ok: true, demo: true };
  const { error } = await supabase.auth.verifyOtp({ phone, token, type: 'sms' });
  return error ? { ok: false, message: 'That code didn’t match. Check the text and try again.' } : { ok: true, demo: false };
}

/** Digits only, with the country code: "+9779801234567". */
export const toE164 = (dial: string, local: string) => `${dial}${local.replace(/\D/g, '').replace(/^0+/, '')}`;
