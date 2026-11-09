/**
 * DEMO ONLY — couples "reply" on the device so every request can be tried end to end.
 * With a backend, real replies arrive through data/sync.ts and this does nothing.
 */
import { DEMO } from '@/lib/mode';
import { useBusiness } from '@/store/business';

export function coupleReplies(id: string, text: string, delay = 2600) {
  if (!DEMO) return;
  setTimeout(() => useBusiness.getState().receive(id, text), delay);
}
