import 'expo-sqlite/localStorage/install';

import { kv } from '@/lib/storage';

import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export { hasBackend } from '@/lib/mode';

/** For the few calls the client can't make, like reading Mala's reply as it streams. */
export const SUPABASE_URL = url ?? 'https://placeholder.supabase.co';
export const SUPABASE_KEY = key ?? 'placeholder';

/**
 * The Supabase client, typed from the migrations (see database.types.ts). The session is kept on
 * the device (expo-sqlite's localStorage) so couples stay signed in. Only the publishable key
 * belongs in the app.
 */
export const supabase = createClient<Database>(url ?? 'https://placeholder.supabase.co', key ?? 'placeholder', {
  auth: {
    storage: kv(),
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});
