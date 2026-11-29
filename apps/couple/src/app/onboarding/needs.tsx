import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { OnboardingScreen, stepOf } from '@/components/onboarding';
import { CATEGORY_EVENTS, getEvent } from '@/data/events';
import { useSession } from '@/data/sync';
import { Chip } from '@/components/buttons';
import { CATEGORIES, ESSENTIALS } from '@/data/vendors';
import { usePlanner } from '@/store/planner';
import { colors, radius } from '@/theme/tokens';

/** Anything not booked yet becomes the starting shortlist on Home. */
export default function NeedsScreen() {
  const kind = usePlanner((s) => s.kind);
  // A shraddha is never offered a DJ.
  const fits = (id: (typeof CATEGORIES)[number]['id']) => CATEGORY_EVENTS[id]?.includes(kind) ?? true;
  const needs = usePlanner((s) => s.needs);
  // Someone starting a second ceremony is already signed in: skip straight to the finish.
  const signedIn = useSession((s) => s.status === 'signedIn');
  const toggleNeed = usePlanner((s) => s.toggleNeed);
  return (
    <OnboardingScreen
      step={stepOf('needs', kind)}
      eyebrow="के-के चाहिन्छ?"
      title="What do you still need?"
      lead={
        <>
          {`Picked for a ${getEvent(kind).label.toLowerCase()}. Change any of it, then `}
          <AppText size={15} lineHeight={22} weight="bold">
            Mala
          </AppText>
          {', your AI planner, builds your first package from what’s left.'}
        </>
      }
      cta={needs.length ? `Continue with ${needs.length}` : 'Continue'}
      onNext={() => router.push(signedIn ? '/onboarding/ready' : '/onboarding/phone')}>
      <View accessibilityLabel="Categories you need" style={styles.grid}>
        {CATEGORIES.filter((c) => ESSENTIALS.includes(c.id) && fits(c.id)).map((c) => {
          const on = needs.includes(c.id);
          return (
            <Pressable
              key={c.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={c.label}
              onPress={() => toggleNeed(c.id)}
              style={[styles.tile, on ? styles.tileOn : styles.tileOff]}>
              <View style={styles.top}>
                <Icon name={c.icon} size={26} />
                {on ? (
                  <View style={styles.check}>
                    <Icon name="tick-02" size={14} color={colors.white} strokeWidth={2.6} />
                  </View>
                ) : (
                  <View style={styles.ring} />
                )}
              </View>
              <AppText size={15} weight={on ? 'bold' : 'semibold'}>
                {c.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <AppText size={14} weight="bold" style={styles.moreLabel}>
        And the rest
      </AppText>
      <View accessibilityLabel="More you might need" style={styles.more}>
        {CATEGORIES.filter((c) => !ESSENTIALS.includes(c.id) && fits(c.id)).map((c) => (
          <Chip key={c.id} label={c.label} selected={needs.includes(c.id)} height={38} size={14} onPress={() => toggleNeed(c.id)} />
        ))}
      </View>
      <View style={styles.note}>
        <Icon name="information-circle" size={17} color={colors.muted} strokeWidth={1.6} style={styles.noteIcon} />
        <AppText size={13} lineHeight={18} color={colors.muted} style={styles.flex}>
          Many venues include catering. We’ll show that on each one.
        </AppText>
      </View>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  grid: { marginTop: 20, flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    flexBasis: '46%',
    flexGrow: 1,
    height: 88,
    paddingTop: 12,
    paddingRight: 12,
    paddingBottom: 10,
    paddingLeft: 14,
    borderRadius: radius.lg,
    justifyContent: 'space-between',
  },
  tileOn: { borderWidth: 1.5, borderColor: colors.sindoor, backgroundColor: colors.white },
  tileOff: { borderWidth: 1, borderColor: colors.unselectedBorder, backgroundColor: colors.unselectedBg },
  top: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  check: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.sindoor, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.lineStrong },
  note: { marginTop: 14, flexDirection: 'row', gap: 8 },
  moreLabel: { marginTop: 22 },
  more: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  noteIcon: { marginTop: 1 },
});
