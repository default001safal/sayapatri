import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { EventIcon } from '@/components/EventIcon';
import { OnboardingScreen, stepOf } from '@/components/onboarding';
import { EVENTS, getEvent, type EventKind } from '@/data/events';
import { startAnother, useSession } from '@/data/sync';
import { intentLine, useIntent } from '@/lib/gate';
import { guess } from '@/lib/guess';
import { useBrowsing } from '@/store/browsing';
import { useEvents } from '@/store/events';
import { usePlanner } from '@/store/planner';
import { colors, festive, radius, shadow } from '@/theme/tokens';

/**
 * The first question, and the one everything else bends to: which ceremony. Picking it sets what
 * you'll be asked next, which vendors you'll see, and whether the day is a lagan or a saait.
 */
export default function WhatScreen() {
  const kind = usePlanner((s) => s.kind);
  const picked = usePlanner((s) => s.pickedKind);
  const startEvent = usePlanner((s) => s.startEvent);
  const signedIn = useSession((s) => s.status === 'signedIn');

  const intent = useIntent((s) => s.intent);
  const choose = (k: EventKind) => {
    const spec = getEvent(k);
    // Coming here from a finished plan means a second ceremony: keep the first one and its place
    // in the switcher. Changing your mind after that just resets the new plan, since a shraddha
    // needs none of a wedding's list.
    if (usePlanner.getState().onboarded || useEvents.getState().pendingFrom) startAnother(k);
    else startEvent(k, spec.needs, spec.guests);
    usePlanner.setState({ pickedKind: k });
  };

  // Fill in what their browsing made clear, so the first step is usually just "Continue".
  useEffect(() => {
    if (usePlanner.getState().pickedKind || usePlanner.getState().onboarded || useEvents.getState().pendingFrom) return;
    const b = useBrowsing.getState();
    const g = guess(b, (k) => getEvent(k).label);
    if (g) choose(g.kind);
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <OnboardingScreen
      step={stepOf('what', kind)}
      eyebrow="के को तयारी?"
      title="What are you planning?"
      lead="Pick one to start. You can add another later — each keeps its own dates, vendors and family."
      cta={picked ? `Continue with the ${getEvent(kind).noun}` : 'Pick one to continue'}
      ctaDisabled={!picked}
      onNext={() => router.push('/onboarding/couple')}
      ctaNote={
        signedIn ? null : (
          <Pressable accessibilityRole="link" onPress={() => router.push('/onboarding/phone')} hitSlop={8} style={styles.signin}>
            <AppText size={14} weight="semibold" color={festive.maroon}>
              Already planning with us? Sign in
            </AppText>
          </Pressable>
        )
      }>
      {intentLine(intent) ? (
        <View style={styles.why}>
          <AppText size={14} lineHeight={20} color={festive.soft}>
            {intentLine(intent)}
          </AppText>
        </View>
      ) : null}
      <View accessibilityRole="radiogroup" accessibilityLabel="Which ceremony" style={styles.grid}>
        {EVENTS.filter((e) => e.kind !== 'other').map((e) => {
          const on = picked === e.kind;
          return (
            <Pressable
              key={e.kind}
              accessibilityRole="radio"
              aria-checked={on}
              accessibilityLabel={`${e.label}. ${e.blurb}`}
              onPress={() => choose(e.kind)}
              style={styles.tile}>
              <View style={[styles.well, on && styles.wellOn]}>
                <EventIcon kind={e.kind} size={38} color={colors.sindoor} />
              </View>
              <AppText size={11.5} weight={on ? 'bold' : 'semibold'} align="center" lineHeight={15} color={on ? festive.maroon : festive.heading} style={styles.label}>
                {e.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        accessibilityRole="radio"
        aria-checked={picked === 'other'}
        accessibilityLabel="Something else. A chhewar, a reception, an anniversary."
        onPress={() => choose('other')}
        style={({ pressed }) => [styles.other, picked === 'other' && styles.otherOn, pressed && { opacity: 0.9 }]}>
        <View style={styles.plus}>
          <AppText size={18} weight="bold" color={festive.maroon}>
            +
          </AppText>
        </View>
        <View style={styles.flex}>
          <AppText size={14.5} weight="bold">
            Something else
          </AppText>
          <AppText size={12.5} lineHeight={17} color={colors.muted}>
            A chhewar, a reception, an anniversary
          </AppText>
        </View>
      </Pressable>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  signin: { alignSelf: 'center', paddingVertical: 6, marginBottom: 6 },
  why: { marginBottom: 16, padding: 14, borderRadius: radius.lg, backgroundColor: colors.white },
  flex: { flex: 1 },
  grid: { marginTop: 22, flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  tile: { width: '25%', alignItems: 'center' },
  well: { width: 74, height: 74, borderRadius: 20, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  wellOn: { backgroundColor: festive.petal, borderWidth: 2, borderColor: colors.sindoor, ...shadow.lift },
  label: { marginTop: 7, paddingHorizontal: 2 },
  other: { marginTop: 20, padding: 14, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#D9B98A', flexDirection: 'row', alignItems: 'center', gap: 12 },
  otherOn: { borderStyle: 'solid', borderColor: colors.sindoor, backgroundColor: festive.petal },
  plus: { width: 36, height: 36, borderRadius: 12, backgroundColor: festive.petal, alignItems: 'center', justifyContent: 'center' },
});
