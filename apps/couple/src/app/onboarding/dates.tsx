import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Tika } from '@/components/decor';
import { OnboardingScreen, stepOf } from '@/components/onboarding';
import { datesQuestion, getEvent } from '@/data/events';
import { EventIcon } from '@/components/EventIcon';
import { Icon } from '@/components/Icon';
import { CalendarLegend, PatroCalendar } from '@/components/PatroCalendar';
import { datesSentence } from '@/lib/bs-calendar';
import { usePlanner } from '@/store/planner';
import { colors, festive, radius } from '@/theme/tokens';
import { useSession } from '@/data/sync';

/** The pandit’s dates go into a patro calendar. No dates yet? The patro’s wedding saait help. */
export default function DatesScreen() {
  const kind = usePlanner((s) => s.kind);
  const spec = getEvent(kind);
  const laganDates = usePlanner((s) => s.laganDates);
  const toggleLaganDate = usePlanner((s) => s.toggleLaganDate);
  const [haveDates, setHaveDates] = useState(true);
  const n = laganDates.length;
  // Someone starting a second ceremony is already signed in: straight to the finish.
  const signedIn = useSession((s) => s.status === 'signedIn');
  const next = () => router.push(signedIn ? '/onboarding/ready' : '/onboarding/phone');

  return (
    <OnboardingScreen
      step={stepOf('when', kind)}
      eyebrow={`${spec.dateWordNe} कहिले?`}
      title={datesQuestion(kind)}
      lead={
        haveDates
          ? `Add the ${spec.dateWord === 'lagan' ? 'dates' : 'days'} your pandit gave you. Still deciding? Pick a few.`
          : kind === 'wedding'
            ? 'Orange dots are the wedding saait in this year’s patro. Pick a few to start; you can change them later.'
            : `Your pandit or a jyotishi gives the saait for a ${spec.noun}. Pick a likely day or two for now, or skip this.`
      }
      cta={n === 0 ? 'Pick at least one date' : `Continue with ${n === 1 ? '1 date' : `${n} dates`}`}
      ctaDisabled={n === 0}
      onNext={next}
      ctaNote={
        n === 0 ? (
          <Pressable accessibilityRole="button" onPress={next} hitSlop={8} style={styles.skip}>
            <AppText size={14} weight="semibold" color={festive.maroon}>
              {`No ${spec.dateWord === 'lagan' ? 'dates' : 'day'} yet? Skip for now`}
            </AppText>
          </Pressable>
        ) : n > 0 ? (
          <View style={styles.note}>
            <Tika />
            <AppText size={14} weight="bold">
              {datesSentence(laganDates)}
            </AppText>
          </View>
        ) : null
      }>
      <View accessibilityRole="radiogroup" accessibilityLabel={`Do you have the ${spec.dateWord}?`} style={styles.segment}>
        {[
          [spec.dateWord === 'lagan' ? 'We have dates' : 'We have the day', true],
          [kind === 'wedding' ? 'Not yet, show saait' : 'Not yet', false],
        ].map(([label, value]) => {
          const on = haveDates === value;
          return (
            <Pressable
              key={String(label)}
              accessibilityRole="radio"
              aria-checked={on}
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

      {/* Nobody's given them a day yet: a jyotishi can, and that's what Astrology is for. */}
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`No ${spec.dateWord} yet? Ask a jyotishi`}
        onPress={() => router.push({ pathname: '/browse', params: { category: 'astrologer' } })}
        style={({ pressed }) => [styles.jyotishi, pressed && { opacity: 0.9 }]}>
        <View style={styles.jyotishiWell}>
          <EventIcon kind="astrology" size={24} />
        </View>
        <View style={styles.flex}>
          <AppText size={14.5} weight="bold" color={festive.maroon}>
            {`No ${spec.dateWord} yet?`}
          </AppText>
          <AppText size={12.5} lineHeight={17} color={colors.muted}>
            Ask a jyotishi — they reply with the days.
          </AppText>
        </View>
        <Icon name="arrow-right-01" size={16} color={festive.maroon} strokeWidth={2} />
      </Pressable>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  skip: { alignSelf: 'center', paddingVertical: 6, marginBottom: 6 },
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
  flex: { flex: 1 },
  jyotishi: { marginTop: 18, padding: 12, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1.5, borderStyle: 'dashed', borderColor: festive.marigold, flexDirection: 'row', alignItems: 'center', gap: 12 },
  jyotishiWell: { width: 36, height: 36, borderRadius: 12, backgroundColor: festive.petal, alignItems: 'center', justifyContent: 'center' },
});
