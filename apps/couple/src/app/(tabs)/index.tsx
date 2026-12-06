import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { useColumnWidth } from '@/components/decor';
import { Icon } from '@/components/Icon';
import { HeaderFaces, InviteStrip, TogetherStrip } from '@/components/family';
import { InviteSheet } from '@/components/familySheets';
import { EventRibbon, ExploreTiles, InspirationRow, SwitchSheet } from '@/components/events';
import { Mark } from '@/components/Mark';
import { HeartIcon, LovedPoster, VendorCard } from '@/components/vendors';
import { whenLabel } from '@/components/celebrations';
import { freeOnTitle, datesWord } from '@/data/events';
import { getCategory, useVendors } from '@/data/vendors';
import { celebrationLabel } from '@/data/celebrations';
import { freeCount } from '@/lib/availability';
import { page } from '@/lib/web';
import { adChipLabel, datesSentence } from '@/lib/bs-calendar';
import { placesOf, servingPlace, shippingTo, usePlace } from '@/lib/place';
import { goToTab } from '@/lib/navigation';
import { rememberDemoEvent, useActiveEvent } from '@/store/events';
import { useAccess } from '@/store/access';
import { useFamily, useMembers, useMyName } from '@/store/family';
import { greetName, usePlanner } from '@/store/planner';
import { colors, festive, layout, shadow } from '@/theme/tokens';


export default function HomeScreen() {
  const planner = usePlanner();
  // Most phones in Nepal are 360 wide: the headline steps down a size there.
  const column = useColumnWidth();
  const narrow = column < 380;
  // Most-loved posters fill the column; a swipe moves one poster.
  const posterW = column - layout.gutter * 2;
  const [lovedAt, setLovedAt] = useState(0);
  // Co-plan: everyone on the plan, and whether to offer bringing the family in.
  const members = useMembers();
  const myId = useFamily((s) => s.myId);
  const stripDismissed = useFamily((s) => s.stripDismissed);
  const { isCouple } = useAccess();
  const together = members.length > 1;
  const [inviting, setInviting] = useState(false);
  const [switching, setSwitching] = useState(false);
  const { kind } = useActiveEvent();
  // A demo build has no database to list plans from, so the plan on the device becomes the list.
  useEffect(() => rememberDemoEvent(), []);
  const name = useMyName(greetName(planner));
  const partner = planner.role === 'Bride' ? planner.groomName.trim() : planner.role === 'Groom' ? planner.brideName.trim() : '';
  const { shortlist, celebrations, setActiveCelebration } = planner;
  const place = usePlace();
  const city = place.city;
  const laganDates = place.dates;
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
  // The best-rated vendors here, by couples' reviews; shown once there are at least three.
  const loved = servingPlace(all, place)
    .filter((v) => v.rating && v.reviewCount)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0))
    .slice(0, 6);
  // Invites and return gifts: kinds that aren't among the eight on Home.
  const extras = place.abroad ? 0 : servingPlace(all, place).filter((v) => getCategory(v.category).group === 'cards').length;
  const dateWords = place.usesLagan ? datesSentence(laganDates) : laganDates[0] ? adChipLabel(laganDates[0]) : '';

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={styles.brand}>
            <Mark size={36} />
            <AppText font="neBody" weight="semibold" size={16} lineHeight={22} color={festive.soft}>
              {name ? `नमस्ते, ${name}` : 'नमस्ते'}
            </AppText>
          </View>
          <View style={styles.headerRight}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Your shortlist, ${shortlist.length} saved`}
              onPress={() => router.push('/shortlist')}
              style={({ pressed }) => [styles.round, pressed && { opacity: 0.7 }]}>
              <HeartIcon on={false} size={21} color={festive.soft} />
              {shortlist.length ? (
                <View style={styles.count}>
                  <AppText size={11} lineHeight={14} weight="bold" color={festive.ink}>
                    {shortlist.length}
                  </AppText>
                </View>
              ) : null}
            </Pressable>
            {together ? (
              <HeaderFaces members={members} myId={myId} />
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Profile"
                onPress={() => goToTab('/profile')}
                style={({ pressed }) => [styles.round, pressed && { opacity: 0.7 }]}>
                {name ? (
                  <AppText size={16} weight="bold" color={festive.soft}>
                    {name.charAt(0).toUpperCase()}
                  </AppText>
                ) : (
                  <Icon name="user-group" size={19} color={festive.soft} strokeWidth={1.7} />
                )}
                {/* Planning alone, for now: a small plus says the family can come in. */}
                {isCouple ? (
                  <View style={styles.badgePlus}>
                    <Icon name="plus-sign" size={10} color={colors.white} strokeWidth={3} />
                  </View>
                ) : null}
              </Pressable>
            )}
          </View>
        </View>

        <AppText
          weight="bold"
          size={narrow ? 24 : 26}
          lineHeight={narrow ? 30 : 32}
          color={festive.ink}
          accessibilityRole="header"
          style={styles.title}>
          The <AppText weight="bold" size={narrow ? 24 : 26} lineHeight={narrow ? 30 : 32} color={colors.sindoor}>days that matter</AppText>,{"\n"}crafted and perfected
        </AppText>

        {places.length > 1 ? (
          <View accessibilityRole="tablist" accessibilityLabel="Which celebration" style={styles.places}>
            {places.map((c) => {
              const on = c.id === place.celebration?.id;
              return (
                <Pressable
                  key={c.id}
                  accessibilityRole="tab"
                  aria-selected={on}
                  onPress={() => setActiveCelebration(c.id)}
                  style={[styles.placeTab, on && styles.placeTabOn]}>
                  <AppText size={14.5} weight="bold" numberOfLines={1}>
                    {c.city}
                  </AppText>
                  <AppText size={12} color={colors.muted} numberOfLines={1}>
                    {`${celebrationLabel(c, planner.kind)} · ${c.dateKey ? adChipLabel(c.dateKey) : whenLabel(c, planner.laganDates)}`}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <Pressable
          accessibilityRole="search"
          accessibilityLabel="Search vendors, or ask Mala"
          onPress={() => router.push('/search')}
          style={({ pressed }) => [styles.search, pressed && { opacity: 0.85 }]}>
          <Icon name="search-01" size={20} color={festive.maroon} strokeWidth={1.8} />
          <AppText size={14} color={festive.barMuted} numberOfLines={1}>
            {place.abroad ? `Search Nepali vendors near ${city}` : 'Search vendors, or ask Mala'}
          </AppText>
        </Pressable>

        <EventRibbon onPress={() => setSwitching(true)} />

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <AppText size={19} lineHeight={25} weight="semibold" color={festive.heading} accessibilityRole="header" style={styles.flex}>
              A little inspiration
            </AppText>
            <Pressable accessibilityRole="link" onPress={() => goToTab('/discover')} hitSlop={12} style={styles.seeAll}>
              <AppText size={13.5} weight="semibold" color={festive.maroon}>
                View all
              </AppText>
              <Icon name="arrow-right-01" size={16} color={festive.maroon} strokeWidth={2} />
            </Pressable>
          </View>
          <InspirationRow />
        </View>

        {together ? <TogetherStrip /> : isCouple && !stripDismissed ? <InviteStrip partner={partner || undefined} onInvite={() => setInviting(true)} /> : null}

        <View style={styles.divider} />

        <View style={[styles.head, page]}>
          <AppText size={20} lineHeight={26} weight="semibold" color={festive.heading} accessibilityRole="header">
            Explore
          </AppText>
          <Pressable accessibilityRole="link" onPress={() => router.push('/events')} hitSlop={10} style={styles.link}>
            <AppText size={14} weight="semibold" color={festive.maroon}>
              See all
            </AppText>
            <Icon name="arrow-right-01" size={16} color={festive.maroon} strokeWidth={2} />
          </Pressable>
        </View>

        <AppText size={13.5} lineHeight={18} color={colors.muted} style={styles.exploreLead}>
          Every ceremony, planned the same way.
        </AppText>
        <ExploreTiles />

        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Let Mala string your dream team"
          onPress={() => goToTab('/mala')}
          style={({ pressed }) => [styles.ribbon, pressed && styles.pressedIn]}>
          <Mark size={28} />
          <AppText size={15} lineHeight={20} weight="semibold" color={festive.maroon} style={styles.flex}>
            Let Mala string your dream team
          </AppText>
          <Icon name="arrow-right-01" size={18} color={festive.maroon} strokeWidth={2} />
        </Pressable>

        <View style={styles.divider} />

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <View style={styles.flex}>
              <AppText size={20} lineHeight={26} weight="semibold" color={festive.heading} accessibilityRole="header">
                {place.abroad ? 'Nepali vendors near you' : freeOnTitle(kind)}
              </AppText>
              <AppText size={14} lineHeight={19} color={colors.muted}>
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
              hitSlop={12}
              style={styles.seeAll}>
              <AppText size={14} weight="semibold" color={festive.maroon}>
                See all
              </AppText>
              <Icon name="arrow-right-01" size={16} color={festive.maroon} strokeWidth={2} />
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

        {loved.length >= 3 ? (
          <>
            <View style={styles.divider} />
            <View style={styles.section}>
              <View>
                <AppText size={20} lineHeight={26} weight="semibold" color={festive.heading} accessibilityRole="header">
                  {place.abroad ? 'Most loved near you' : `Most loved in ${city}`}
                </AppText>
                <AppText size={14} lineHeight={19} color={colors.muted}>
                  Rated by the families who booked them
                </AppText>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                snapToInterval={posterW + 12}
                decelerationRate="fast"
                disableIntervalMomentum
                onScroll={(e) => setLovedAt(Math.round(e.nativeEvent.contentOffset.x / (posterW + 12)))}
                scrollEventThrottle={32}
                style={styles.carousel}
                contentContainerStyle={styles.lovedRow}>
                {loved.map((v, i) => (
                  <LovedPoster key={v.id} vendor={v} rank={i + 1} width={posterW} />
                ))}
              </ScrollView>
              <View style={styles.dots} accessible={false}>
                {loved.map((v, i) => (
                  <View key={v.id} style={[styles.dot, i === lovedAt && styles.dotOn]} />
                ))}
              </View>
            </View>
          </>
        ) : null}

        {extras ? (
          <>
            <View style={styles.divider} />
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Cards, koseli and video nimto: ${extras} vendors`}
              onPress={() => router.push({ pathname: '/browse', params: { group: 'cards' } })}
              style={({ pressed }) => [styles.extras, pressed && { opacity: 0.85 }]}>
              <View style={styles.extrasWell}>
                <Icon name="cat-cards" size={22} color={colors.sindoor} strokeWidth={1.6} />
              </View>
              <View style={styles.flex}>
                <AppText size={15} lineHeight={20} weight="semibold" color={festive.maroon}>
                  Cards, koseli and video nimto
                </AppText>
                <AppText size={13} lineHeight={18} color={colors.muted}>
                  {`${extras} vendors for invites and return gifts`}
                </AppText>
              </View>
              <Icon name="arrow-right-01" size={18} color={festive.maroon} strokeWidth={2} />
            </Pressable>
          </>
        ) : null}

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
                {`${celebrationLabel(home, planner.kind)} in ${home.city}`}
              </AppText>
              <AppText size={13.5} lineHeight={18} color={colors.muted}>
                {planner.laganDates.length ? `On ${datesSentence(planner.laganDates)}. See who’s free at home.` : `Add your ${datesWord(planner.kind)} to see who’s free at home.`}
              </AppText>
            </View>
            <Icon name="arrow-right-01" size={18} strokeWidth={1.8} />
          </Pressable>
        ) : null}
      </ScrollView>
      <InviteSheet visible={inviting} onClose={() => setInviting(false)} partnerFirst={!!partner} />
      <SwitchSheet visible={switching} onClose={() => setSwitching(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: festive.bg },
  // The last card clears the Mala button, which rises above the tab bar.
  content: { paddingTop: 12, paddingHorizontal: layout.gutter, paddingBottom: 52 },
  header: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8, marginRight: -4 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, borderWidth: 1.5, borderColor: festive.border, alignItems: 'center', justifyContent: 'center' },
  badgePlus: { position: 'absolute', right: -2, bottom: -2, width: 17, height: 17, borderRadius: 9, backgroundColor: colors.sindoor, borderWidth: 2, borderColor: festive.bg, alignItems: 'center', justifyContent: 'center' },
  count: { position: 'absolute', top: -3, right: -3, width: 18, height: 18, borderRadius: 9, backgroundColor: festive.marigold, alignItems: 'center', justifyContent: 'center' },
  places: { marginTop: 14, padding: 4, borderRadius: 14, backgroundColor: colors.loktaDeep, flexDirection: 'row', gap: 4 },
  placeTab: { flex: 1, minHeight: 52, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  placeTabOn: { backgroundColor: colors.white },
  dateCard: { minHeight: 72, borderRadius: 18, backgroundColor: colors.lokta, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  dateWell: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  promo: { marginTop: 14, borderRadius: 16, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  promoGold: { backgroundColor: colors.tint, borderColor: colors.tint, marginTop: 24 },
  promoWell: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: 14, letterSpacing: -0.6 },
  search: { marginTop: 14, height: 50, paddingHorizontal: 18, borderRadius: 25, backgroundColor: colors.white, borderWidth: 1.5, borderColor: festive.border, flexDirection: 'row', alignItems: 'center', gap: 10 },
  divider: { marginTop: 18, height: 1, backgroundColor: festive.divider },
  exploreLead: { marginTop: 4 },
  head: { marginTop: 18, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  // A white strip lifted off the page like the tiles above it: the flower, the words and a chevron.
  ribbon: { marginTop: 18, marginBottom: 4, minHeight: 56, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 10, ...shadow.lift },
  pressedIn: { transform: [{ translateY: 1 }], ...shadow.liftPressed },
  card: { marginTop: 16 },
  grid: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  tile: { width: '25%', alignItems: 'center', gap: 8, paddingHorizontal: 3 },
  well: { width: 58, height: 58, borderRadius: 18, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', ...shadow.lift },
  section: { marginTop: 18, gap: 12 },
  sectionHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingTop: 4 },
  carousel: { marginRight: -layout.gutter },
  carouselContent: { gap: 12, paddingRight: layout.gutter },
  lovedRow: { gap: 12, paddingRight: layout.gutter },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: festive.border },
  dotOn: { width: 18, backgroundColor: festive.maroon },
  extras: { marginTop: 18, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: colors.white, borderWidth: 1.5, borderColor: festive.border, flexDirection: 'row', alignItems: 'center', gap: 12 },
  extrasWell: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.canvas, alignItems: 'center', justifyContent: 'center' },
});
