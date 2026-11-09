import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Tika } from '@/components/decor';
import { OnboardingScreen } from '@/components/onboarding';
import { CalendarLegend, PatroCalendar } from '@/components/PatroCalendar';
import { datesSentence } from '@/lib/bs-calendar';
import { usePlanner } from '@/store/planner';
import { colors } from '@/theme/tokens';

/** The pandit’s dates go into a patro calendar. No dates yet? The patro’s wedding saait help. */
export default function DatesScreen() {
  const laganDates = usePlanner((s) => s.laganDates);
  const toggleLaganDate = usePlanner((s) => s.toggleLaganDate);
  const [haveDates, setHaveDates] = useState(true);
  const n = laganDates.length;

  return (
    <OnboardingScreen
      step={4}
      eyebrow="लगन कहिले?"
      title="When is the lagan?"
      lead={
        haveDates
          ? 'Add the dates your pandit gave you. Still deciding? Pick a few.'
          : 'Orange dots are wedding saait in the patro. Pick a few to start; you can change them later.'
      }
      cta={n === 0 ? 'Pick at least one date' : `Continue with ${n === 1 ? '1 date' : `${n} dates`}`}
      ctaDisabled={n === 0}
      onNext={() => router.push('/onboarding/size')}
      ctaNote={
        n > 0 ? (
          <View style={styles.note}>
            <Tika />
            <AppText size={14} weight="bold">
              {datesSentence(laganDates)}
            </AppText>
          </View>
        ) : null
      }>
      <View accessibilityRole="radiogroup" accessibilityLabel="Do you have lagan dates?" style={styles.segment}>
        {[
          ['We have dates', true],
          ['Not yet, show saait', false],
        ].map(([label, value]) => {
          const on = haveDates === value;
          return (
            <Pressable
              key={String(label)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => setHaveDates(value as boolean)}
              style={[styles.segmentBtn, on && styles.segmentOn]}>
              <AppText size={14.5} weight={on ? 'bold' : 'semibold'} color={on ? colors.ink : colors.muted}>
                {label as string}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.card}>
        <PatroCalendar selected={laganDates} onToggle={toggleLaganDate} />
      </View>
      <CalendarLegend />
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  segment: {
    marginTop: 18,
    height: 44,
    padding: 3,
    borderRadius: 22,
    backgroundColor: colors.loktaDeep,
    flexDirection: 'row',
  },
  segmentBtn: { flex: 1, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { backgroundColor: colors.white, boxShadow: '0 1px 3px rgba(31, 26, 23, 0.12)' },
  card: {
    marginTop: 14,
    paddingTop: 10,
    paddingBottom: 8,
    paddingHorizontal: 6,
    borderRadius: 20,
    backgroundColor: colors.white,
    boxShadow: '0 1px 2px rgba(90, 70, 50, 0.06)',
  },
  note: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
