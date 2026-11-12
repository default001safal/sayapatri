import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, NeWord } from '@/components/AppText';
import { useColumnWidth } from '@/components/decor';
import { SearchBox } from '@/components/fields';
import { Icon } from '@/components/Icon';
import { LaganCard } from '@/components/LaganCard';
import { Mark } from '@/components/Mark';
import { CitySheet } from '@/components/planSheets';
import { HeartIcon, VendorCard } from '@/components/vendors';
import { CountryTag, whenLabel } from '@/components/celebrations';
import { WEATHER } from '@/data/places';
import { CATEGORIES, ESSENTIALS, useVendors } from '@/data/vendors';
import { kindLabel } from '@/data/world';
import { freeCount } from '@/lib/availability';
import { adChipLabel, datesSentence } from '@/lib/bs-calendar';
import { placesOf, servingPlace, shippingTo, usePlace } from '@/lib/place';
import { greetName, usePlanner } from '@/store/planner';
import { colors, fonts, layout } from '@/theme/tokens';


export default function HomeScreen() {
  const planner = usePlanner();
  // Most phones in Nepal are 360 wide: the headline steps down a size there.
  const narrow = useColumnWidth() < 380;
  const { shortlist, celebrations, setActiveCelebration } = planner;
  const place = usePlace();
  const city = place.city;
  const laganDates = place.dates;
  const [citySheet, setCitySheet] = useState(false);
  const temp = place.abroad ? undefined : (WEATHER[city] ?? 22);
  const places = placesOf(celebrations);
  const home = celebrations.find((c) => c.country === 'NP');

  // Vendors who work this place, free on at least one of its dates, the most-free first.
  const all = useVendors();
  const free = servingPlace(all, place)
    .map((v) => ({ v, n: freeCount(v, laganDates) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .map((x) => x.v);
  const shippers = place.abroad ? shippingTo(all, place) : [];
  const dateWords = place.usesLagan ? datesSentence(laganDates) : laganDates[0] ? adChipLabel(laganDates[0]) : '';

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
              accessibilityLabel={temp === undefined ? `${place.title}. Change` : `Wedding city: ${city}, ${temp} degrees and sunny. Change city`}
              onPress={() => (place.abroad ? router.push('/celebrations') : setCitySheet(true))}
              style={({ pressed }) => [styles.weather, pressed && { backgroundColor: colors.lokta }]}>
              {temp === undefined ? (
                <Icon name="location-01" size={16} color={colors.sindoor} strokeWidth={1.8} />
              ) : (
                <>
                  <Icon name="sun-03" size={16} color={colors.marigoldDeep} strokeWidth={1.8} />
                  <AppText size={13.5} weight="bold">{`${temp}°`}</AppText>
                </>
              )}
              <AppText size={13.5} weight="semibold" numberOfLines={1} style={styles.cityName}>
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
            size={narrow ? 24 : 28}
            lineHeight={narrow ? 30 : 34}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            accessibilityRole="header"
            style={styles.title}>
            Your <NeWord>लगन</NeWord>, made with love
          </AppText>
        </View>

        {places.length > 1 ? (
          <View accessibilityRole="tablist" accessibilityLabel="Which celebration" style={styles.places}>
            {places.map((c) => {
              const on = c.id === place.celebration?.id;
              return (
                <Pressable
                  key={c.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  onPress={() => setActiveCelebration(c.id)}
                  style={[styles.placeTab, on && styles.placeTabOn]}>
                  <AppText size={14.5} weight="bold" numberOfLines={1}>
                    {c.city}
                  </AppText>
                  <AppText size={12} color={colors.muted} numberOfLines={1}>
                    {`${kindLabel(c.kind)} · ${c.dateKey ? adChipLabel(c.dateKey) : whenLabel(c, planner.laganDates)}`}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <Pressable accessibilityRole="search" accessibilityLabel="Search vendors" onPress={() => router.push('/search')} style={styles.search}>
          <View pointerEvents="none">
            <SearchBox height={52} shadow editable={false} placeholder={place.abroad ? `Search Nepali vendors near ${city}` : 'Search venues, photographers…'} />
          </View>
        </Pressable>

        <View style={styles.card}>
          {place.usesLagan ? (
            <LaganCard onPress={() => router.push('/lagan')} />
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${place.title}, ${laganDates[0] ? whenLabel(place.celebration!, []) : 'no date yet'}. Change`}
              onPress={() => router.push('/celebrations')}
              style={({ pressed }) => [styles.dateCard, pressed && { opacity: 0.85 }]}>
              <View style={styles.dateWell}>
                <Icon name="calendar-heart" size={22} color={colors.sindoor} strokeWidth={1.6} />
              </View>
              <View style={styles.flex}>
                <AppText size={15} weight="bold">
                  {laganDates[0] ? whenLabel(place.celebration!, []) : 'Add the date'}
                </AppText>
                <View style={styles.inline}>
                  <CountryTag code={place.country} />
                  <AppText size={13} color={colors.muted} numberOfLines={1} style={styles.flex}>
                    {place.title}
                  </AppText>
                </View>
              </View>
              <Icon name="arrow-right-01" size={18} strokeWidth={1.8} />
            </Pressable>
          )}
        </View>

        <View accessibilityLabel="Categories" style={styles.grid}>
          {CATEGORIES.filter((c) => ESSENTIALS.includes(c.id)).slice(0, 7).map((c) => (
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
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`All ${CATEGORIES.length} kinds of vendor`}
            onPress={() => router.push('/categories')}
            style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7 }]}>
            <View style={styles.well}>
              <Icon name="grid-all" size={24} color={colors.sindoor} strokeWidth={1.6} />
            </View>
            <AppText size={12.5} weight="semibold" align="center" lineHeight={16}>
              {`All ${CATEGORIES.length}`}
            </AppText>
          </Pressable>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <View style={styles.flex}>
              <AppText font="display" size={19} lineHeight={24} accessibilityRole="header">
                {place.abroad ? 'Nepali vendors near you' : 'Free on your lagan dates'}
              </AppText>
              <AppText size={13} color={colors.muted}>
                {!laganDates.length
                  ? 'Add your dates to see who’s free'
                  : place.abroad
                    ? `Free on ${dateWords}, around ${city}`
                    : `Checked for ${dateWords}`}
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
          {place.abroad && !free.length ? (
            <AppText size={14} lineHeight={20} color={colors.muted}>
              {`We’re adding Nepali vendors around ${city} now. Browse a category, or tell us who you’d recommend from Help.`}
            </AppText>
          ) : null}
        </View>

        {shippers.length ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/browse', params: { list: 'ships' } })}
            style={({ pressed }) => [styles.promo, styles.promoGold, pressed && { opacity: 0.85 }]}>
            <View style={styles.promoWell}>
              <Icon name="ship" size={22} color={colors.sindoor} strokeWidth={1.6} />
            </View>
            <View style={styles.flex}>
              <AppText size={15} weight="bold">
                From home, sent to you
              </AppText>
              <AppText size={13.5} lineHeight={18} color={colors.muted}>
                {`Wedding cards, clothes and jewellery made in Nepal, posted to ${place.country === 'US' ? 'the US' : place.country === 'GB' ? 'the UK' : 'you'}`}
              </AppText>
            </View>
            <Icon name="arrow-right-01" size={18} strokeWidth={1.8} />
          </Pressable>
        ) : null}

        {place.abroad && home ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setActiveCelebration(home.id)}
            style={({ pressed }) => [styles.promo, pressed && { opacity: 0.85 }]}>
            <View style={[styles.promoWell, { backgroundColor: colors.lokta }]}>
              <Icon name="airplane-01" size={22} color={colors.sindoor} strokeWidth={1.5} />
            </View>
            <View style={styles.flex}>
              <AppText size={15} weight="bold">
                {`${kindLabel(home.kind)} in ${home.city}`}
              </AppText>
              <AppText size={13.5} lineHeight={18} color={colors.muted}>
                {planner.laganDates.length ? `On ${datesSentence(planner.laganDates)}. See who’s free at home.` : 'Add your lagan dates to see who’s free at home.'}
              </AppText>
            </View>
            <Icon name="arrow-right-01" size={18} strokeWidth={1.8} />
          </Pressable>
        ) : null}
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
  cityName: { maxWidth: 140 },
  places: { marginTop: 14, padding: 4, borderRadius: 14, backgroundColor: colors.loktaDeep, flexDirection: 'row', gap: 4 },
  placeTab: { flex: 1, minHeight: 52, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  placeTabOn: { backgroundColor: colors.white },
  dateCard: { minHeight: 72, borderRadius: 18, backgroundColor: colors.lokta, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  dateWell: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  promo: { marginTop: 14, borderRadius: 16, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  promoGold: { backgroundColor: colors.tint, borderColor: colors.tint, marginTop: 24 },
  promoWell: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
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
