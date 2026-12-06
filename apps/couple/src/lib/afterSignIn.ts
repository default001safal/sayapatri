import { router } from 'expo-router';

import { loadEverything } from '@/data/sync';
import { track } from '@/lib/track';
import { useFamily } from '@/store/family';
import { usePlanner } from '@/store/planner';

/**
 * What happens once a couple is signed in, however they got there: their saved plan loads, and
 * either the app opens on it or they carry on to the last step of the plan they were making.
 * `replace` when the sign-in screen itself is gone (the web comes back from Google on a page of
 * its own), so Back doesn't lead to a sign-in that's already done.
 */
export async function afterSignIn({ by, replace = false }: { by: 'google' | 'email' | 'phone'; replace?: boolean }) {
  track('signed_in', { with: by });
  await loadEverything();
  // Signing back in on a plan that's already saved: loadEverything has it, and the app's own
  // screens take over from onboarding on their own.
  if (usePlanner.getState().onboarded) return void router.replace('/');
  const next = useFamily.getState().joining ? '/onboarding/join' : '/onboarding/ready';
  if (replace) router.replace(next);
  else router.push(next);
}
