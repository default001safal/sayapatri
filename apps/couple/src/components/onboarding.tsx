import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { IconButton, PrimaryButton } from '@/components/buttons';
import { Mark } from '@/components/Mark';
import type { EventKind } from '@/data/events';
import { cancelNewEvent } from '@/data/sync';
import { usePlanner } from '@/store/planner';
import { colors, layout } from '@/theme/tokens';

/**
 * The way through setup: what, who, where, when, sign in. The guest count, what's still to book and
 * a wedding's other celebrations start from what's usual for the ceremony and are changed on
 * Profile, so nobody answers eight questions before seeing their plan.
 */
const FLOW = ['what', 'who', 'where', 'when', 'signin'] as const;
export type OnboardingStep = (typeof FLOW)[number] | 'celebrations' | 'size' | 'needs';
const WEDDING_FLOW: readonly OnboardingStep[] = FLOW;
const PLAIN_FLOW: readonly OnboardingStep[] = FLOW;

export const flowFor = (kind: EventKind): readonly OnboardingStep[] => (kind === 'wedding' ? WEDDING_FLOW : PLAIN_FLOW);
/** Which flower this screen lights up, for the ceremony being planned. */
export const stepOf = (name: OnboardingStep, kind: EventKind) => Math.max(1, flowFor(kind).indexOf(name) + 1);
/** Where to go after this screen. */
export const nextAfter = (name: OnboardingStep, kind: EventKind): OnboardingStep | undefined => {
  const flow = flowFor(kind);
  return flow[flow.indexOf(name) + 1];
};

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
  cta?: string;
  onNext?: () => void;
  /** In place of the usual button, when the step's action is something else (Continue with Google). */
  footer?: ReactNode;
  ctaDisabled?: boolean;
  /** A line above the button, e.g. the dates picked. */
  ctaNote?: ReactNode;
};

/** Screens 2–9: flat warm lokta and a Nepali eyebrow over each question. */
export function OnboardingScreen({ step, eyebrow, title, lead, children, cta, onNext, ctaDisabled, ctaNote, footer }: OnboardingScreenProps) {
  const insets = useSafeAreaInsets();
  const kind = usePlanner((s) => s.kind);
  const total = flowFor(kind).length;
  /**
   * Back, from the first step of a second ceremony, means "forget it" — there's nothing behind
   * this screen, because the app's own screens are unmounted while a plan is being made.
   */
  const goBack = () => {
    if (step > 1 && router.canGoBack()) return router.back();
    // Putting the old plan back remounts the app's screens, so the move home waits a frame.
    if (cancelNewEvent()) return void setTimeout(() => router.replace('/'), 120);
    if (router.canGoBack()) return router.back();
    router.replace('/');
  };
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <IconButton icon="arrow-left-01" label="Back" size={40} iconSize={20} bordered onPress={goBack} style={styles.back} />
          <FlowerProgress step={step} total={total} />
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
          {footer ?? <PrimaryButton label={cta ?? 'Continue'} onPress={onNext ?? (() => undefined)} disabled={ctaDisabled} />}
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
