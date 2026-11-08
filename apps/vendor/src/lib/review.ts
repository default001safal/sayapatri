import { monthLabel, todayBs } from '@/lib/bs-calendar';
import { useBusiness } from '@/store/business';

/**
 * Send the vendor's work for review.
 * SAMPLE ONLY: until submissions are saved to `vendor_verifications` and reviewed by the team, the review
 * "approves" on the device after a few seconds so the flow can be tried end to end.
 */
export function sendForReview(delay = 5000) {
  useBusiness.getState().submitVerification();
  setTimeout(() => {
    const s = useBusiness.getState();
    if (s.verification.status !== 'submitted') return;
    const now = todayBs();
    s.approveVerification(monthLabel(now.year, now.month));
    s.showToast({ text: 'You’re verified. Couples can find you now.', icon: 'checkmark-badge-01' });
  }, delay);
}
