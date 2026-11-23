import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { IconButton, PrimaryButton } from '@/components/buttons';
import { Mark } from '@/components/Mark';
import { colors, layout } from '@/theme/tokens';

export const ONBOARDING_STEPS = 7;

/** Progress: one sayapatri for each step reached, centred. No counter, no empty spots. */
function FlowerProgress({ step, total }: { step: number; total: number }) {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`Setup progress, step ${step} of ${total}`}
      accessibilityValue={{ min: 1, max: total, now: step }}
      style={styles.flowers}>
      {Array.from({ length: step }, (_, i) => (
        <Mark key={i} size={20} />
      ))}
    </View>
  );
}

type OnboardingScreenProps = {
  step: number;
  /** Red Nepali line over the question, e.g. कसको बिहे? */
  eyebrow: string;
  title: string;
  lead?: ReactNode;
  children?: ReactNode;
  cta: string;
  onNext: () => void;
  ctaDisabled?: boolean;
  /** A line above the button, e.g. the dates picked. */
  ctaNote?: ReactNode;
};

/** Screens 2–9: flat warm lokta and a Nepali eyebrow over each question. */
export function OnboardingScreen({ step, eyebrow, title, lead, children, cta, onNext, ctaDisabled, ctaNote }: OnboardingScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <IconButton icon="arrow-left-01" label="Back" size={40} iconSize={20} bordered onPress={() => router.back()} style={styles.back} />
          <FlowerProgress step={step} total={ONBOARDING_STEPS} />
          <View style={styles.spacer} />
        </View>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <AppText font="ne" weight="semibold" size={16} color={colors.sindoor} style={styles.eyebrow}>
            {eyebrow}
          </AppText>
          <AppText font="display" size={27} lineHeight={31} accessibilityRole="header" style={styles.title}>
            {title}
          </AppText>
          {lead ? (
            <AppText size={15} lineHeight={22} color={colors.muted} style={styles.lead}>
              {lead}
            </AppText>
          ) : null}
          {children}
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: insets.bottom + 32 }]}>
          {ctaNote}
          <PrimaryButton label={cta} onPress={onNext} disabled={ctaDisabled} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.lokta },
  header: {
    height: 48,
    marginTop: 12,
    paddingHorizontal: layout.gutter,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  back: { marginLeft: -2 },
  flowers: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  spacer: { width: 38 },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 24 },
  eyebrow: { marginTop: 16 },
  title: { marginTop: 2, letterSpacing: -0.27 },
  lead: { marginTop: 8 },
  footer: { paddingHorizontal: layout.gutter, paddingTop: 12, gap: 6 },
});
