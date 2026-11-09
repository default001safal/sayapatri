/** True once `.env` has the project URL and publishable key. */
export const hasBackend = Boolean(process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

/**
 * Demo mode: sample vendors, simulated replies, any six digits sign you in. On only when asked
 * for (EXPO_PUBLIC_DEMO=1) or when there is no backend configured at all — never as a fallback
 * when something fails, so a real outage can't pass for a working app.
 */
export const DEMO = process.env.EXPO_PUBLIC_DEMO === '1' || !hasBackend;
