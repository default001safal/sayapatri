// What someone sees before they have a plan: an invitation to start one, the ceremonies to look
// at, and — once their browsing makes it clear — a guess at what they're planning.
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PrimaryButton, TextButton } from '@/components/buttons';
import { EventIcon } from '@/components/EventIcon';
import { Icon, type IconName } from '@/components/Icon';
import { getEvent, type EventKind } from '@/data/events';
import { startPlan } from '@/lib/gate';
import type { Guess } from '@/lib/guess';
import { LOOKABLE, lookAt, useBrowsing } from '@/store/browsing';
import { colors, festive, layout, shadow } from '@/theme/tokens';

/** For a screen that only makes sense with a plan (Inbox, Profile): what it'll hold, and the way in. */
export function PlanPrompt({ icon, title, lead }: { icon: IconName; title: string; lead: string }) {
  return (
    <View style={styles.prompt}>
      <View style={styles.promptWell}>
        <Icon name={icon} size={26} color={festive.maroon} strokeWidth={1.6} />
      </View>
      <AppText size={19} lineHeight={25} weight="bold" color={festive.heading} align="center" accessibilityRole="header">
        {title}
      </AppText>
      <AppText size={14.5} lineHeight={21} color={colors.muted} align="center" style={styles.promptLead}>
        {lead}
      </AppText>
      <PrimaryButton label="Start your plan" onPress={startPlan} style={styles.promptCta} />
      <View style={styles.promptLinks}>
        <TextButton label="Already planning? Sign in" size={14} color={festive.maroon} onPress={() => router.push('/onboarding/phone')} />
        <TextButton label="Have a family code?" size={14} color={colors.muted} onPress={() => router.push('/onboarding/join')} />
      </View>
    </View>
  );
}

/** The ceremonies, as tiles: pick one and the app shows what that day needs. */
export function CeremonyPicker({ picked, onPick, scroll = false }: { picked?: EventKind; onPick: (k: EventKind) => void; scroll?: boolean }) {
  const tiles = LOOKABLE.map((e) => {
    const on = picked === e.kind;
    return (
      <Pressable
        key={e.kind}
        accessibilityRole="radio"
        aria-checked={on}
        accessibilityLabel={`${e.label}. ${e.blurb}`}
        onPress={() => onPick(e.kind)}
        style={({ pressed }) => [scroll ? styles.chip : styles.tile, scroll && on && styles.chipOn, pressed && { opacity: 0.8 }]}>
        {scroll ? null : (
          <View style={[styles.well, on && styles.wellOn]}>
            <EventIcon kind={e.kind} size={30} color={on ? colors.white : colors.sindoor} />
          </View>
        )}
        <AppText size={scroll ? 13.5 : 11} lineHeight={scroll ? 17 : 14} weight={on ? 'bold' : 'semibold'} align="center" color={scroll && on ? colors.white : on ? festive.maroon : festive.heading} numberOfLines={scroll ? 1 : 2}>
          {e.label}
        </AppText>
      </Pressable>
    );
  });
  return scroll ? (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chips} accessibilityRole="radiogroup">
      {tiles}
    </ScrollView>
  ) : (
    <View accessibilityRole="radiogroup" accessibilityLabel="Which ceremony" style={styles.grid}>
      {tiles}
    </View>
  );
}

/** Home's top card for someone just looking: what are you planning? */
export function StartCard() {
  const picked = useBrowsing((s) => s.picked);
  const spec = picked ? getEvent(picked) : undefined;
  return (
    <View style={styles.start}>
      <AppText font="ne" weight="semibold" size={15} lineHeight={20} color={colors.sindoor} style={styles.startHead}>
        के को तयारी?
      </AppText>
      <AppText size={22} lineHeight={28} weight="bold" color={festive.heading} accessibilityRole="header" style={[styles.tight, styles.startHead]}>
        What are you planning?
      </AppText>
      <AppText size={14} lineHeight={20} color={colors.muted} style={styles.startLead}>
        Pick one to see what the day needs and who does it. Nothing to sign up for until you want to ask someone.
      </AppText>
      <CeremonyPicker picked={picked} onPick={lookAt} />
      {spec ? (
        <PrimaryButton label={`Start your ${spec.noun} plan`} onPress={startPlan} style={styles.startCta} />
      ) : null}
    </View>
  );
}

/** "Planning a pasni?" — said once the browsing makes it clear, with the reason, and a way to say no. */
export function GuessCard({ guess, onDismiss }: { guess: Guess; onDismiss: () => void }) {
  const spec = getEvent(guess.kind);
  return (
    <View style={styles.guess} accessibilityRole="summary">
      <View style={styles.guessIcon}>
        <EventIcon kind={guess.kind} size={28} />
      </View>
      <View style={styles.flex}>
        <AppText size={16} lineHeight={21} weight="bold" color={festive.heading}>
          {`Planning a ${spec.noun}?`}
        </AppText>
        <AppText size={13.5} lineHeight={18} color={colors.muted}>
          {`${guess.why}. Start a plan and we’ll fill in what we can.`}
        </AppText>
        <View style={styles.guessRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              lookAt(guess.kind);
              startPlan();
            }}
            style={({ pressed }) => [styles.guessCta, pressed && { opacity: 0.85 }]}>
            <AppText size={14} weight="bold" color={colors.white}>
              {`Start my ${spec.noun} plan`}
            </AppText>
          </Pressable>
          {guess.chosen ? null : (
            <Pressable accessibilityRole="button" onPress={() => lookAt(guess.kind)} hitSlop={8} style={styles.guessAlt}>
              <AppText size={14} weight="semibold" color={festive.maroon}>
                Just show me
              </AppText>
            </Pressable>
          )}
        </View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Not now" onPress={onDismiss} hitSlop={10} style={styles.close}>
        <Icon name="cancel-01" size={16} color={colors.muted} strokeWidth={2} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tight: { letterSpacing: -0.4 },
  bleed: { marginHorizontal: -layout.gutter },
  prompt: { marginTop: 24, padding: 22, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', ...shadow.lift },
  promptWell: { width: 56, height: 56, borderRadius: 28, backgroundColor: festive.petal, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  promptLead: { marginTop: 6, maxWidth: 340 },
  promptCta: { marginTop: 18, alignSelf: 'stretch' },
  promptLinks: { marginTop: 10, alignItems: 'center', gap: 2 },
  start: { padding: 18, paddingHorizontal: 12, borderRadius: 22, backgroundColor: colors.white, ...shadow.lift },
  startLead: { marginTop: 4, marginBottom: 14, paddingHorizontal: 6 },
  startCta: { marginTop: 16, marginHorizontal: 6 },
  startHead: { paddingHorizontal: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  tile: { width: '25%', alignItems: 'center', gap: 6 },
  well: { width: 58, height: 58, borderRadius: 18, backgroundColor: festive.petal, alignItems: 'center', justifyContent: 'center' },
  wellOn: { backgroundColor: colors.sindoor },
  chips: { gap: 8, paddingHorizontal: layout.gutter },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.white, borderWidth: 1, borderColor: festive.border, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.sindoor, borderColor: colors.sindoor },
  guess: { padding: 14, paddingRight: 40, borderRadius: 20, backgroundColor: colors.tint, flexDirection: 'row', gap: 12 },
  guessIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  guessRow: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 14, flexWrap: 'wrap' },
  guessCta: { height: 38, paddingHorizontal: 16, borderRadius: 19, backgroundColor: colors.sindoor, justifyContent: 'center' },
  guessAlt: { height: 38, justifyContent: 'center' },
  close: { position: 'absolute', top: 10, right: 10, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
