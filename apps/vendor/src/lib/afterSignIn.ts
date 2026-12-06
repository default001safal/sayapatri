import { router } from 'expo-router';

import { claimListing, completeOnboarding, hasBusiness } from '@/data/sync';
import { DEMO } from '@/lib/mode';
import { sendForReview } from '@/lib/review';
import { track } from '@/lib/track';
import { readyToSubmit, useBusiness } from '@/store/business';

/**
 * What happens once a vendor is signed in, however they signed in (a texted code, an emailed
 * code, Google): claim the listing they were invited to, go back to their business, or finish
 * signing up and send it for review.
 */
export async function afterSignIn({ returning, claim, by }: { returning?: string; claim?: string; by: 'phone' | 'email' | 'google' }) {
  track('signed_in', { returning: Boolean(returning), claim: Boolean(claim), with: by });
  const b = useBusiness.getState();
  if (claim) {
    const claimed = await claimListing(claim);
    if (claimed === 'ok') router.replace('/');
    // Signed in now, so another try at the code claims straight away.
    else router.replace({ pathname: '/onboarding/claim', params: { code: claim, error: claimed === 'nomatch' ? 'nomatch' : undefined } });
    return;
  }
  if (returning) {
    if (!(await hasBusiness())) {
      b.showToast({ text: 'There’s no business on this account yet. Tell us about yours.', icon: 'information-circle' });
      router.replace('/onboarding/business');
      return;
    }
    if (DEMO) b.finishOnboarding();
    const owner = useBusiness.getState().owner;
    b.showToast({ text: owner ? `Welcome back, ${owner}.` : 'Welcome back.', icon: 'checkmark-badge-01' });
    router.replace('/');
    return;
  }
  const send = readyToSubmit(b.verification);
  const ok = await completeOnboarding(send);
  if (!ok) return;
  if (send && DEMO) sendForReview(9000);
  b.showToast({
    text: send ? 'Sent for review. We’ll tell you here within two working days.' : 'You’re in. Finish verification from Business when you’re ready.',
    icon: 'checkmark-badge-01',
  });
  router.replace('/');
}
