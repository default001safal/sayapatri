/**
 * SAMPLE ONLY — vendors "reply" on the device so every conversation can be tried end to end.
 * Replace with real messages from the vendor app (push + server) before launch.
 */
import { getVendor } from '@/data/vendors';
import { dateLabel, type DateKey } from '@/lib/bs-calendar';
import { DEMO } from '@/lib/mode';
import { usePlanner } from '@/store/planner';

/** A vendor's reply, a moment after the couple writes. */
export function replyLater(vendorId: string, text: string, delay = 2200) {
  // Real vendors answer from their own app; their replies arrive through data/sync.ts.
  if (!DEMO) return;
  setTimeout(() => usePlanner.getState().receive(vendorId, text), delay);
}

/** The first reply to a new request. */
export function firstReply(vendorId: string, dateKey: DateKey, guests: number) {
  if (!DEMO) return;
  const name = usePlanner.getState().brideName || 'there';
  const v = getVendor(vendorId);
  const what = v?.category === 'venue' ? `for ${guests} guests` : 'for you';
  replyLater(vendorId, `नमस्ते ${name}! Yes, ${dateLabel(dateKey)} is open ${what}. Shall we hold it for you while you decide?`, 4000);
}
