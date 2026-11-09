import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, NeWord } from '@/components/AppText';
import { SearchBox } from '@/components/fields';
import { Icon } from '@/components/Icon';
import { LaganCard } from '@/components/LaganCard';
import { Mark } from '@/components/Mark';
import { CitySheet } from '@/components/planSheets';
import { HeartIcon, VendorCard } from '@/components/vendors';
import { WEATHER } from '@/data/places';
import { CATEGORIES, useVendors } from '@/data/vendors';
import { freeCount } from '@/lib/availability';
import { datesSentence } from '@/lib/bs-calendar';
import { greetName, usePlanner } from '@/store/planner';
import { colors, fonts, layout } from '@/theme/tokens';


export default function HomeScreen() {
  const planner = usePlanner();
  const { city, laganDates, shortlist } = planner;
  const [citySheet, setCitySheet] = useState(false);
  const temp = WEATHER[city] ?? 22;

  // Verified vendors free on at least one lagan date, the most-free first.
  const VENDORS = useVendors();
  const free = VENDORS.map((v) => ({ v, n: freeCount(v, laganDates) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .map((x) => x.v);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={styles.brand} accessible accessibilityRole="header" accessibilityLabel="Sayapatri">
            <Mark size={32} />
            <AppText font="ne" weight="semibold" size={25} lineHeight={30}>
              सयपत्री
            </AppText>
          </View>
          <View style={styles.headerRight}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Wedding city: ${city}, ${temp} degrees and sunny. Change city`}
              onPress={() => setCitySheet(true)}
              style={({ pressed }) => [styles.weather, pressed && { backgroundColor: colors.lokta }]}>
              <Icon name="sun-03" size={16} color={colors.marigoldDeep} strokeWidth={1.8} />
              <AppText size={13.5} weight="bold">{`${temp}°`}</AppText>
              <AppText size={13.5} weight="semibold">
                {city}
              </AppText>
              <Icon name="arrow-down-01" size={13} strokeWidth={2} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Your shortlist, ${shortlist.length} vendors`}
              onPress={() => router.push('/shortlist')}
              style={styles.shortlist}>
              <HeartIcon on={false} size={24} />
              {shortlist.length ? (
                <View style={styles.count}>
                  <AppText size={10.5} lineHeight={13} weight="bold" color={colors.white}>
                    {shortlist.length}
                  </AppText>
                </View>
              ) : null}
            </Pressable>
          </View>
        </View>

        <View style={styles.intro}>
          <AppText size={15} weight="semibold" color={colors.muted}>
            <AppText size={15} color={colors.muted} style={{ fontFamily: fonts.neBody.semibold }}>
              नमस्ते
            </AppText>
            {`, ${greetName(planner)}`}
          </AppText>
          <AppText
            font="display"
            size={28}
            lineHeight={34}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            accessibilityRole="header"
            style={styles.title}>
            Your <NeWord>लगन</NeWord>, made with love
          </AppText>
        </View>

        <Pressable accessibilityRole="search" accessibilityLabel="Search vendors" onPress={() => router.push('/search')} style={styles.search}>
          <View pointerEvents="none">
            <SearchBox height={52} shadow editable={false} placeholder="Search venues, photographers…" />
          </View>
        </Pressable>

        <View style={styles.card}>
          <LaganCard onPress={() => router.push('/lagan')} />
        </View>

        <View accessibilityLabel="Categories" style={styles.grid}>
          {CATEGORIES.map((c) => (
            <Pressable
              key={c.id}
              accessibilityRole="link"
              accessibilityLabel={c.label}
              onPress={() => router.push({ pathname: '/browse', params: { category: c.id } })}
              style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7 }]}>
              <View style={styles.well}>
                <Icon name={c.icon} size={26} color={colors.sindoor} strokeWidth={1.6} />
              </View>
              <AppText size={12.5} weight="semibold" align="center" lineHeight={16}>
                {c.label}
              </AppText>
            </Pressable>
          ))}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <View style={styles.flex}>
              <AppText font="display" size={19} lineHeight={24} accessibilityRole="header">
                Free on your lagan dates
              </AppText>
              <AppText size={13} color={colors.muted}>
                {laganDates.length ? `Checked for ${datesSentence(laganDates)}` : 'Add your dates to see who’s free'}
              </AppText>
            </View>
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push({ pathname: '/browse', params: { list: 'free' } })}
              style={styles.seeAll}>
              <AppText size={14} weight="semibold">
                See all
              </AppText>
              <Icon name="arrow-right-01" size={16} strokeWidth={2} />
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.carousel} contentContainerStyle={styles.carouselContent}>
            {free.slice(0, 8).map((v) => (
              <VendorCard key={v.id} vendor={v} dates={laganDates} />
            ))}
          </ScrollView>
        </View>
      </ScrollView>
      {citySheet ? <CitySheet onClose={() => setCitySheet(false)} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.white },
  content: { paddingTop: 10, paddingHorizontal: layout.gutter, paddingBottom: 28 },
  header: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 2, marginRight: -6 },
  weather: {
    height: 34,
    paddingLeft: 9,
    paddingRight: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 17,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  shortlist: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  count: {
    position: 'absolute',
    top: 5,
    right: 2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: colors.white,
    borderRadius: 9,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  intro: { marginTop: 14 },
  title: { marginTop: 2, letterSpacing: -0.28 },
  search: { marginTop: 18 },
  card: { marginTop: 14 },
  grid: { marginTop: 26, flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 },
  tile: { width: '25%', alignItems: 'center', gap: 6, paddingHorizontal: 3 },
  well: { width: 56, height: 56, borderRadius: 18, backgroundColor: colors.lokta, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: 32, gap: 12 },
  sectionHead: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  seeAll: { minHeight: 44, flexDirection: 'row', alignItems: 'flex-end', gap: 1, paddingBottom: 2 },
  carousel: { marginRight: -layout.gutter },
  carouselContent: { gap: 12, paddingRight: layout.gutter },
});
