import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { CitySheetFor, CountrySheet, HomeCityGrid, PickRow } from '@/components/celebrations';
import { Icon, type IconName } from '@/components/Icon';
import { OnboardingScreen } from '@/components/onboarding';
import { countryByCode } from '@/data/world';
import { usePlanner, type Plan } from '@/store/planner';
import { colors, radius } from '@/theme/tokens';

const OPTIONS: { plan: Plan; title: string; sub: string; icon: IconName }[] = [
  { plan: 'nepal', title: 'In Nepal', sub: 'Venues, pandits and the whole team at home', icon: 'ph-house-simple' },
  { plan: 'abroad', title: 'Where we live', sub: 'Nepali vendors near you: photographers, pandits, makeup, cards', icon: 'globe-02' },
  { plan: 'both', title: 'Both', sub: 'A ceremony where you live, the big one at home', icon: 'airplane-01' },
];

/** Where the wedding is: at home, where they live, or both. Sets up their celebrations. */
export default function WhereScreen() {
  const { plan, city, livesCountry, livesCity, setPlan, setLivesIn, update } = usePlanner();
  const [picker, setPicker] = useState<'country' | 'city' | null>(null);
  const livesAbroad = livesCountry !== 'NP';
  const needsHome = plan !== 'abroad';

  return (
    <OnboardingScreen
      step={2}
      eyebrow="बिहे कहाँ?"
      title="Where’s the wedding?"
      lead="At home in Nepal, where you live now, or both. Many couples do a ceremony abroad and the big celebration at home."
      cta="Continue"
      ctaNote={
        <AppText size={13} align="center" color={colors.muted}>
          Next: your celebrations and their dates
        </AppText>
      }
      onNext={() => router.push('/onboarding/events')}>
      <View style={styles.card}>
        <PickRow first label="Where you live" value={countryByCode(livesCountry).name} code={livesCountry} onPress={() => setPicker('country')} />
        {livesAbroad ? <PickRow label="City" value={livesCity || 'Pick one'} onPress={() => setPicker('city')} /> : null}
      </View>

      <View accessibilityRole="radiogroup" accessibilityLabel="Where the wedding is" style={styles.options}>
        {OPTIONS.filter((o) => livesAbroad || o.plan === 'nepal').map((o) => {
          const on = plan === o.plan;
          return (
            <Pressable
              key={o.plan}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${o.title}. ${o.sub}`}
              onPress={() => setPlan(o.plan)}
              style={[styles.option, on ? styles.optionOn : styles.optionOff]}>
              <View style={styles.well}>
                <Icon name={o.icon} size={21} color={colors.sindoor} strokeWidth={1.6} />
              </View>
              <View style={styles.flex}>
                <AppText size={16} weight="bold">
                  {o.title}
                </AppText>
                <AppText size={13.5} lineHeight={18} color={colors.muted}>
                  {o.sub}
                </AppText>
              </View>
              <View style={[styles.radio, on && styles.radioOn]}>{on ? <View style={styles.dot} /> : null}</View>
            </Pressable>
          );
        })}
      </View>
      {!livesAbroad ? (
        <AppText size={13} lineHeight={18} color={colors.muted} style={styles.hint}>
          Living abroad? Change where you live, above, to plan a wedding there too.
        </AppText>
      ) : null}

      {needsHome ? (
        <>
          <AppText size={14} weight="bold" style={styles.label}>
            The wedding at home
          </AppText>
          <HomeCityGrid value={city} onPick={(c) => update({ city: c })} />
        </>
      ) : null}

      {picker === 'country' ? (
        <CountrySheet value={livesCountry} onPick={(code) => setLivesIn(code)} onClose={() => setPicker(null)} />
      ) : null}
      {picker === 'city' ? (
        <CitySheetFor country={livesCountry} value={livesCity} onPick={(c) => setLivesIn(livesCountry, c)} onClose={() => setPicker(null)} />
      ) : null}
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { marginTop: 18, borderRadius: radius.lg, backgroundColor: colors.white, paddingLeft: 16, paddingRight: 14 },
  options: { marginTop: 12, gap: 8 },
  option: { padding: 14, borderRadius: radius.lg, flexDirection: 'row', alignItems: 'center', gap: 12 },
  optionOn: { borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.white },
  optionOff: { borderWidth: 1, borderColor: colors.unselectedBorder, backgroundColor: colors.unselectedBg },
  well: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.lokta, alignItems: 'center', justifyContent: 'center' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#CFC3B3', alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.sindoor },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.sindoor },
  hint: { marginTop: 10 },
  label: { marginTop: 22 },
});
