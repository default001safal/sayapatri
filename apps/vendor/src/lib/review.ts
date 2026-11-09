import { monthLabel, todayBs } from '@/lib/bs-calendar';
import { DEMO } from '@/lib/mode';
import { useBusiness } from '@/store/business';

/**
 * Send the vendor's work for review. It's saved to `vendor_verifications` and the team reviews it
 * (review_queue / review_vendor); the answer comes back as a notification.
 * In demo mode the review "approves" on the device after a few seconds so the flow can be tried.
 */
export function sendForReview(delay = 5000) {
  useBusiness.getState().submitVerification();
  if (!DEMO) return;
  setTimeout(() => {
    const s = useBusiness.getState();
    if (s.verification.status !== 'submitted') return;
    const now = todayBs();
    s.approveVerification(monthLabel(now.year, now.month));
    s.showToast({ text: 'You’re verified. Couples can find you now.', icon: 'checkmark-badge-01' });
  }, delay);
}
