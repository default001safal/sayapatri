/**
 * SAMPLE ONLY — couples "reply" on the device so every request can be tried end to end.
 * Replace with Supabase Realtime on `messages` once the backend is live.
 */
import { useBusiness } from '@/store/business';

export function coupleReplies(id: string, text: string, delay = 2600) {
  setTimeout(() => useBusiness.getState().receive(id, text), delay);
}
