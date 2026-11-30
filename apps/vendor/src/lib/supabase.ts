import 'expo-sqlite/localStorage/install';

import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';
import { kv } from '@/lib/storage';

export { hasBackend } from '@/lib/mode';

/**
 * The Supabase client, typed from the migrations (see database.types.ts). The session is kept on
 * the device (expo-sqlite's localStorage) so vendors stay signed in. Only the publishable key
 * belongs in the app.
 */
export const supabase = createClient<Database>(
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://placeholder.supabase.co',
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? 'placeholder',
  { auth: { storage: kv(), persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } },
);
