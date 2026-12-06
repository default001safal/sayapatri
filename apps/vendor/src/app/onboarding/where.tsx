import { router } from 'expo-router';

import { OnboardingScreen } from '@/components/onboarding';
import { WhereForm } from '@/components/where';
import { useBusiness } from '@/store/business';

/** Step 2: where you work and how far you go. Nepal only for now (see VENDORS_ABROAD). */
export default function WhereStep() {
  const area = useBusiness((s) => s.area);
  return (
    <OnboardingScreen
      step={2}
      eyebrow="कहाँ काम गर्नुहुन्छ?"
      title="Where do you work?"
      lead="Families see you when you work where their ceremony is. Families abroad planning a ceremony in Nepal see you too."
      cta="Continue"
      ctaDisabled={!area}
      onNext={() => router.push('/onboarding/verify')}>
      <WhereForm />
    </OnboardingScreen>
  );
}
