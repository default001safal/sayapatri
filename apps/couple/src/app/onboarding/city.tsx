import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { CitySheetFor, CountrySheet, CountryTag, GRID_CITIES, HomeCityGrid, PickRow } from '@/components/celebrations';
import { getEvent } from '@/data/events';
import { OnboardingScreen, stepOf } from '@/components/onboarding';
import { CEREMONIES_ABROAD, countryByCode } from '@/data/world';
import { usePlanner, type Plan } from '@/store/planner';
import { colors, radius } from '@/theme/tokens';

/** "Dallas–Fort Worth" → "Dallas", "Aldershot & Farnborough" → "Aldershot": what people say. */
const shortCity = (metro: string) => metro.split(/–| & /)[0].trim();

/**
 * Where the day is, asked the way people think about it: where you live first, then (for
 * couples abroad) home, here, or both, then which city in Nepal. Sets up their celebrations.
 */
export default function WhereScreen() {
  const kind = usePlanner((s) => s.kind);
  const { plan, city, livesCountry, livesCity, setPlan, setLivesIn, update } = usePlanner();
  const [picker, setPicker] = useState<'country' | 'city' | 'home' | null>(null);
  const abroad = livesCountry !== 'NP';
  const here = livesCity ? shortCity(livesCity) : countryByCode(livesCountry).name;
  const inNepal = !CEREMONIES_ABROAD || !abroad || plan !== 'abroad';

  const options: { plan: Plan; title: string; sub: string; tags: string[] }[] = [
    { plan: 'nepal', title: 'Back home in Nepal', sub: 'Venues, pandits and the whole team there', tags: ['NP'] },
    { plan: 'abroad', title: `Here in ${here}`, sub: 'Nepali vendors near you', tags: [livesCountry] },
    { plan: 'both', title: 'Both', sub: `A ceremony in ${here}, the big one at home`, tags: [livesCountry, 'NP'] },
  ];

  // What they've chosen, in one line above the button, since the city grid can sit below the fold.
  const places = [CEREMONIES_ABROAD && plan !== 'nepal' && abroad ? { code: livesCountry, name: here } : null, inNepal ? { code: 'NP', name: city } : null].filter(Boolean) as {
    code: string;
    name: string;
  }[];

  return (
    <OnboardingScreen
      step={stepOf('where', kind)}
      eyebrow={`${getEvent(kind).ne} कहाँ?`}
      title={`Where’s the ${getEvent(kind).noun}?`}
      lead={
        CEREMONIES_ABROAD
          ? abroad
            ? 'Lots of families abroad have a ceremony where they live and the big one back home.'
            : 'Living abroad? Pick your country first: you can plan a ceremony there too.'
          : abroad
            ? `Planning from ${here}? The ${getEvent(kind).noun} is in Nepal, and we show prices in your money too.`
            : 'Living abroad? Pick your country: you can plan from there, for a ceremony in Nepal.'
      }
      cta="Continue"
      ctaNote={
        <View accessible accessibilityLabel={`The ${getEvent(kind).noun}: ${places.map((p) => p.name).join(' and ')}. Dates next.`} style={styles.summary}>
          {places.map((p, i) => (
            <View key={p.code + p.name} style={styles.summaryPlace}>
              {i > 0 ? (
                <AppText size={13} color={colors.muted}>
                  +
                </AppText>
              ) : null}
              <CountryTag code={p.code} />
              <AppText size={13} weight="semibold" numberOfLines={1} style={styles.shrink}>
                {p.name}
              </AppText>
            </View>
          ))}
          <AppText size={13} color={colors.muted}>
            · dates next
          </AppText>
        </View>
      }
      onNext={() => router.push('/onboarding/dates')}>
      <AppText size={14} weight="bold" style={styles.label}>
        We live in
      </AppText>
      <View style={styles.card}>
        <PickRow first label="Country" value={countryByCode(livesCountry).name} code={livesCountry} onPress={() => setPicker('country')} />
        {abroad ? <PickRow label="City" value={livesCity || 'Pick one'} onPress={() => setPicker('city')} /> : null}
      </View>

      {abroad && CEREMONIES_ABROAD ? (
        <>
          <AppText size={14} weight="bold" style={styles.label}>
            {`The ${getEvent(kind).noun} is`}
          </AppText>
          <View accessibilityRole="radiogroup" accessibilityLabel="Where it is" style={styles.options}>
            {options.map((o) => {
              const on = plan === o.plan;
              return (
                <Pressable
                  key={o.plan}
                  accessibilityRole="radio"
                  aria-checked={on}
                  accessibilityLabel={`${o.title}. ${o.sub}`}
                  onPress={() => setPlan(o.plan)}
                  style={[styles.option, on ? styles.optionOn : styles.optionOff]}>
                  <View style={styles.flex}>
                    <View style={styles.titleRow}>
                      <AppText size={16} weight="bold">
                        {o.title}
                      </AppText>
                      {o.tags.map((t) => (
                        <CountryTag key={t} code={t} />
                      ))}
                    </View>
                    <AppText size={13.5} lineHeight={18} color={colors.muted}>
                      {o.sub}
                    </AppText>
                  </View>
                  <View style={[styles.radio, on && styles.radioOn]}>{on ? <View style={styles.dot} /> : null}</View>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      {inNepal ? (
        <>
          <AppText size={14} weight="bold" style={styles.label}>
            {abroad ? 'Which city back home?' : 'Which city?'}
          </AppText>
          <HomeCityGrid value={city} onPick={(c) => update({ city: c })} onMore={() => setPicker('home')} />
        </>
      ) : null}

      {picker === 'country' ? (
        <CountrySheet value={livesCountry} onPick={(code) => setLivesIn(code)} onClose={() => setPicker(null)} />
      ) : null}
      {picker === 'city' ? (
        <CitySheetFor country={livesCountry} value={livesCity} onPick={(c) => setLivesIn(livesCountry, c)} onClose={() => setPicker(null)} />
      ) : null}
      {picker === 'home' ? <CitySheetFor country="NP" value={city} exclude={GRID_CITIES} onPick={(c) => update({ city: c })} onClose={() => setPicker(null)} /> : null}
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  label: { marginTop: 22, marginBottom: 8 },
  card: { borderRadius: radius.lg, backgroundColor: colors.white, paddingLeft: 16, paddingRight: 14 },
  options: { gap: 8 },
  option: { minHeight: 64, paddingVertical: 12, paddingHorizontal: 14, borderRadius: radius.lg, flexDirection: 'row', alignItems: 'center', gap: 10 },
  optionOn: { borderWidth: 1.5, borderColor: colors.sindoor, backgroundColor: colors.white },
  optionOff: { borderWidth: 1, borderColor: colors.unselectedBorder, backgroundColor: colors.unselectedBg },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#CFC3B3', alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.sindoor },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.sindoor },
  summary: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 6, rowGap: 4, paddingHorizontal: 8 },
  summaryPlace: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
});
