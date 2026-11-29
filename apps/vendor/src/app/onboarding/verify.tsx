import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { OnboardingScreen } from '@/components/onboarding';
import { VerifyList } from '@/components/verify';
import { readyToSubmit, useBusiness } from '@/store/business';
import { colors } from '@/theme/tokens';

/** Step 2: show us your work. All online: photos, social pages, past weddings. Can be finished later. */
export default function VerifyStep() {
  const ready = useBusiness((s) => readyToSubmit(s.verification));
  return (
    <OnboardingScreen
      step={3}
      eyebrow="प्रमाणीकरण"
      title="Show us your work"
      lead="Our team checks every vendor online before families can find them. Most reviews take two working days."
      cta={ready ? 'Continue' : 'Finish this later'}
      ctaNote={
        <View style={styles.note}>
          <Icon name="clock-01" size={15} color={colors.muted} strokeWidth={1.7} />
          <AppText size={13} color={colors.muted} style={styles.flex}>
            {ready ? 'We’ll send this for review once you’ve signed in.' : 'You can set up your calendar and prices meanwhile.'}
          </AppText>
        </View>
      }
      onNext={() => router.push('/onboarding/phone')}>
      <VerifyList />
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
});
