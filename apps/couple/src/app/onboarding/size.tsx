import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Chip, IconButton } from '@/components/buttons';
import { Icon } from '@/components/Icon';
import { OnboardingScreen, stepOf } from '@/components/onboarding';
import { getEvent } from '@/data/events';
import { groupLakh } from '@/lib/format';
import { budgetsFor, getBudget, usePlanner } from '@/store/planner';
import { colors, radius } from '@/theme/tokens';

const QUICK = [100, 200, 300, 500, 800];
/** Approximate, for families planning from abroad. */
const NPR_PER_USD = 142;
const round = (n: number, to: number) => Math.round(n / to) * to;

function budgetHint(min: number, max: number, guests: number) {
  if (!Number.isFinite(max)) return null;
  const usd = (n: number) => `$${round(n / NPR_PER_USD, 1000).toLocaleString('en-US')}`;
  const perGuest = (n: number) => groupLakh(round(n / guests, 100));
  return { usd: `${min ? `${usd(min)}–` : 'Under '}${usd(max)}`, perGuest: `${min ? `Rs ${perGuest(min)}–` : 'up to Rs '}${perGuest(max)}` };
}

/** Guest count and budget in lakh, converted to USD for families abroad, with a per-guest estimate. */
export default function SizeScreen() {
  const kind = usePlanner((s) => s.kind);
  const { guests, budget, abroad, update } = usePlanner();
  const band = getBudget(budget);
  const hint = budgetHint(band.min, band.max, guests);

  return (
    <OnboardingScreen
      step={stepOf('size', kind)}
      eyebrow="कति जना?"
      title={`How big is the ${getEvent(kind).label.toLowerCase()}?`}
      lead="Rough numbers are fine. You can change them anytime."
      cta="Continue"
      onNext={() => router.push('/onboarding/needs')}>
      <View style={styles.label}>
        <Icon name="user-group" size={20} strokeWidth={1.6} />
        <AppText size={15} weight="bold">
          Guests
        </AppText>
      </View>
      <View style={styles.stepper}>
        <IconButton
          icon="minus-sign"
          label="Fewer guests"
          size={48}
          iconSize={20}
          strokeWidth={2}
          background={colors.white}
          style={styles.round}
          onPress={() => update({ guests: Math.max(10, guests - 10) })}
        />
        <View style={styles.value} accessibilityLiveRegion="polite">
          <AppText size={36} lineHeight={38} weight="bold" style={styles.count}>
            {guests}
          </AppText>
          <AppText size={13} color={colors.muted}>
            guests
          </AppText>
        </View>
        <IconButton
          icon="plus-sign"
          label="More guests"
          size={48}
          iconSize={20}
          strokeWidth={2}
          background={colors.white}
          style={styles.round}
          onPress={() => update({ guests: guests + 10 })}
        />
      </View>
      <View accessibilityLabel="Quick guest counts" style={styles.quick}>
        {QUICK.map((q, i) => (
          <Chip
            key={q}
            label={i === QUICK.length - 1 ? `${q}+` : String(q)}
            selected={guests === q}
            onPress={() => update({ guests: q })}
            full
            size={14}
            height={40}
          />
        ))}
      </View>

      <View style={[styles.label, { marginTop: 26 }]}>
        <Icon name="wallet-01" size={20} strokeWidth={1.6} />
        <AppText size={15} weight="bold">
          Total budget{' '}
          <AppText size={15} weight="medium" color={colors.muted}>
            · in rupees
          </AppText>
        </AppText>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Total budget" style={styles.budgets}>
        {budgetsFor(kind).map((b) => (
          <Chip key={b.id} label={b.label} selected={budget === b.id} onPress={() => update({ budget: b.id })} full style={styles.half} />
        ))}
      </View>
      {hint ? (
        <View style={styles.hint}>
          <Icon name="information-circle" size={18} strokeWidth={1.6} style={styles.hintIcon} />
          <AppText size={13.5} lineHeight={19} style={styles.flex}>
            {abroad ? (
              <>
                About <AppText size={13.5} weight="bold">{hint.usd}</AppText>.{' '}
              </>
            ) : null}
            {`For ${guests} guests that’s roughly ${hint.perGuest} per guest, all in.`}
          </AppText>
        </View>
      ) : null}
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  label: { marginTop: 22, flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepper: {
    marginTop: 10,
    height: 84,
    paddingHorizontal: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  round: { borderWidth: 1, borderColor: colors.lineStrong },
  value: { alignItems: 'center' },
  count: { letterSpacing: -0.36 },
  quick: { marginTop: 10, flexDirection: 'row', gap: 6 },
  budgets: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  half: { flexBasis: '47%' },
  hint: {
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.tint,
    flexDirection: 'row',
    gap: 10,
  },
  hintIcon: { marginTop: 1 },
});
