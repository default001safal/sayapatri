import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Tika } from '@/components/decor';
import { SearchBox } from '@/components/fields';
import { Icon } from '@/components/Icon';
import { OnboardingScreen } from '@/components/onboarding';
import { CITIES, COUNTRIES } from '@/data/places';
import { usePlanner } from '@/store/planner';
import { colors, radius } from '@/theme/tokens';

/** The wedding city sets which vendors and what weather we show. */
export default function CityScreen() {
  const { city, abroad, livesIn, update } = usePlanner();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const shown = q ? CITIES.filter(([en, ne]) => en.toLowerCase().includes(q) || ne.includes(query.trim())) : CITIES.slice(0, 8);

  return (
    <OnboardingScreen
      step={2}
      eyebrow="बिहे कहाँ?"
      title="Where’s the wedding?"
      lead="We’ll show you vendors who work there, and the local weather."
      cta="Continue"
      onNext={() => router.push('/onboarding/dates')}>
      <SearchBox
        value={query}
        onChangeText={setQuery}
        placeholder="Search a city or town"
        accessibilityLabel="Search a city or town"
        style={styles.search}
      />
      <View accessibilityRole="radiogroup" accessibilityLabel="Cities" style={styles.grid}>
        {shown.map(([en, ne]) => {
          const on = city === en;
          return (
            <Pressable
              key={en}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={en}
              onPress={() => update({ city: en })}
              style={[styles.tile, on ? styles.tileOn : styles.tileOff]}>
              <View>
                <AppText size={15} weight="bold" lineHeight={18}>
                  {en}
                </AppText>
                <AppText font="neBody" size={13} lineHeight={17} color={colors.muted}>
                  {ne}
                </AppText>
              </View>
              {on ? <Tika size={9} /> : null}
            </Pressable>
          );
        })}
        {shown.length === 0 ? (
          <AppText size={14} color={colors.muted}>
            {`No match for “${query.trim()}”. Try a nearby city.`}
          </AppText>
        ) : null}
      </View>

      <View style={styles.abroad}>
        <View style={styles.abroadRow}>
          <Icon name="airplane-01" size={22} strokeWidth={1.6} />
          <View style={styles.abroadText}>
            <AppText size={15} weight="bold">
              We’re planning from abroad
            </AppText>
            <AppText size={13} lineHeight={18} color={colors.muted}>
              Prices in USD too, and Nepal time next to yours
            </AppText>
          </View>
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel="We’re planning from abroad"
            accessibilityState={{ checked: abroad }}
            onPress={() => update({ abroad: !abroad })}
            style={styles.switchHit}>
            <View style={[styles.switch, { backgroundColor: abroad ? colors.ink : colors.lineStrong }]}>
              <View style={[styles.knob, { left: abroad ? 23 : 3 }]} />
            </View>
          </Pressable>
        </View>
        {abroad ? (
          <View style={styles.livesIn}>
            <AppText size={14} color={colors.muted}>
              Where you live
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Where you live: ${livesIn}. Change`}
              onPress={() => update({ livesIn: COUNTRIES[(COUNTRIES.indexOf(livesIn) + 1) % COUNTRIES.length] })}
              style={styles.country}>
              <AppText size={15} weight="bold">
                {livesIn}
              </AppText>
              <Icon name="arrow-down-01" size={16} strokeWidth={2} />
            </Pressable>
          </View>
        ) : null}
      </View>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  search: { marginTop: 20 },
  grid: { marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    width: '47%',
    flexGrow: 1,
    height: 56,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tileOn: { borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.white },
  tileOff: { borderWidth: 1, borderColor: colors.unselectedBorder, backgroundColor: colors.unselectedBg },
  abroad: {
    marginTop: 18,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    paddingTop: 8,
    paddingBottom: 6,
    paddingLeft: 16,
    paddingRight: 14,
  },
  abroadRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  abroadText: { flex: 1, paddingVertical: 6 },
  switchHit: { width: 52, height: 44, alignItems: 'center', justifyContent: 'center' },
  switch: { width: 48, height: 28, borderRadius: 14 },
  knob: { position: 'absolute', top: 3, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.white },
  livesIn: {
    marginTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.lineWarm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  country: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
});
