import { router } from 'expo-router';

import { AppText } from '@/components/AppText';
import { CelebrationList } from '@/components/celebrations';
import { OnboardingScreen, stepOf } from '@/components/onboarding';
import { usePlanner } from '@/store/planner';
import { colors } from '@/theme/tokens';

/** Each celebration with its own place and date. The wedding at home takes its dates next. */
export default function EventsScreen() {
  const celebrations = usePlanner((s) => s.celebrations);
  const missing = celebrations.filter((c) => c.country !== 'NP' && !c.dateKey).length;
  const usesLagan = celebrations.some((c) => c.country === 'NP' && !c.dateKey);
  return (
    <OnboardingScreen
      step={stepOf('celebrations', 'wedding')}
      eyebrow="उत्सवहरू"
      title="Your celebrations"
      lead="Each one has its own place and date. We match vendors to where it happens, and show prices in that country’s money."
      cta={missing ? 'Continue without dates' : 'Continue'}
      ctaNote={
        <AppText size={13} align="center" color={colors.muted}>
          {missing ? 'You can add dates later, from Profile.' : 'Mala plans each celebration with vendors from that place'}
        </AppText>
      }
      onNext={() => router.push(usesLagan ? '/onboarding/dates' : '/onboarding/size')}>
      <CelebrationList />
    </OnboardingScreen>
  );
}
