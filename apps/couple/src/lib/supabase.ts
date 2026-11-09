import 'expo-sqlite/localStorage/install';

import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export { hasBackend } from '@/lib/mode';

/**
 * The Supabase client, typed from the migrations (see database.types.ts). The session is kept on
 * the device (expo-sqlite's localStorage) so couples stay signed in. Only the publishable key
 * belongs in the app.
 */
export const supabase = createClient<Database>(url ?? 'https://placeholder.supabase.co', key ?? 'placeholder', {
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});
