import { router } from 'expo-router';

import { OnboardingScreen } from '@/components/onboarding';
import { WhereForm } from '@/components/where';
import { useBusiness } from '@/store/business';

/** Step 2: where you work and how far you go. Nepali vendors abroad are found by couples near them. */
export default function WhereStep() {
  const area = useBusiness((s) => s.area);
  return (
    <OnboardingScreen
      step={2}
      eyebrow="कहाँ काम गर्नुहुन्छ?"
      title="Where do you work?"
      lead="In Nepal or abroad. Couples see you when you serve the place their celebration is."
      cta="Continue"
      ctaDisabled={!area}
      onNext={() => router.push('/onboarding/verify')}>
      <WhereForm />
    </OnboardingScreen>
  );
}
