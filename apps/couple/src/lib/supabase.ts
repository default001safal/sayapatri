import 'expo-sqlite/localStorage/install';

import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** True once `.env.local` has the project URL and publishable key. Until then the app runs on sample data. */
export const hasBackend = Boolean(url && key);

/**
 * The Supabase client. The session is kept on the device (expo-sqlite's localStorage) so couples
 * and vendors stay signed in. Only the publishable key belongs in the app.
 */
export const supabase = createClient(url ?? 'https://placeholder.supabase.co', key ?? 'placeholder', {
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});
