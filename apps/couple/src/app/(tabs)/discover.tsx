import { router } from 'expo-router';
import { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { useColumnWidth } from '@/components/decor';
import { BeyondGrid, CategoryBubbles, HeroCarousel, OfferCard, PackageCard, SectionHead, Spotlight, StoryPoster, TopRated } from '@/components/discover';
import { EventIcon } from '@/components/EventIcon';
import { ExploreTiles, InspirationRow } from '@/components/events';
import { Icon } from '@/components/Icon';
import { Mark } from '@/components/Mark';
import { NeEyebrow } from '@/components/ui';
import { type Collection } from '@/data/discover';
import { getCategory } from '@/data/vendors';
import { getEvent } from '@/data/events';
import { useDiscover } from '@/lib/useDiscover';
import { page } from '@/lib/web';
import { usePlanner } from '@/store/planner';
import { datesSentence } from '@/lib/bs-calendar';
import { colors, festive, layout, radius } from '@/theme/tokens';
import { CeremonyPicker } from '@/components/guest';
import { usePlanning } from '@/lib/gate';
import { lookAt, useBrowsing } from '@/store/browsing';

/**
 * Discover: all things vendors, curated. Editorial posters, offers on the couple's dates,
 * packages priced for their guests, a kind in the spotlight, real weddings, the best-rated
 * in each kind, and everything past the essentials. Rows follow what's still to book.
 */
/** "a pandit, catering and flowers" — a list the way it's said aloud. */
const listOf = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

export default function DiscoverScreen() {
  const d = useDiscover();
  const kind = usePlanner((s) => s.kind);
  const spec = getEvent(kind);
  const planning = usePlanning();
  const picked = useBrowsing((st) => st.picked);
  const column = useColumnWidth();
  const width = column - layout.gutter * 2;
  const dates = d.place.dates;
  const scroll = useRef<ScrollViewInstance>(null);
  const offersAt = useRef(0);

  const open = (c: Collection) => {
    if (c.to.offers) scroll.current?.scrollTo({ y: offersAt.current - 8, animated: true });
    else if (c.to.category) router.push({ pathname: '/browse', params: { category: c.to.category } });
    else if (c.to.list) router.push({ pathname: '/browse', params: { list: c.to.list } });
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView ref={scroll} contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.flex}>
            <NeEyebrow size={15}>के छ नयाँ?</NeEyebrow>
            <AppText size={28} lineHeight={33} weight="bold" color={festive.heading} accessibilityRole="header" style={styles.tight}>
              Discover
            </AppText>
          </View>
          <Pressable accessibilityRole="search" accessibilityLabel="Search vendors" onPress={() => router.push('/search')} style={({ pressed }) => [styles.round, pressed && { opacity: 0.7 }]}>
            <Icon name="search-01" size={21} color={festive.maroon} strokeWidth={1.8} />
          </Pressable>
        </View>
        <AppText size={14} lineHeight={19} color={colors.muted} style={styles.for}>
          {planning ? [`For your ${spec.noun}`, d.place.city, dates.length && d.place.usesLagan ? datesSentence(dates) : ''].filter(Boolean).join(' · ') : `Ideas for a ${spec.noun} in ${d.place.city}. Pick another ceremony below`}
        </AppText>

        {planning ? (
          <>
            <View style={styles.section}>
              <SectionHead title="Every ceremony" sub="Look around, or start planning another" />
              <ExploreTiles />
            </View>
            <View style={styles.section}>
              <SectionHead title="A little inspiration" sub={`Ideas for your ${spec.noun}`} />
              <InspirationRow />
            </View>
          </>
        ) : (
          <View style={styles.block}>
            <CeremonyPicker scroll picked={picked ?? kind} onPick={lookAt} />
          </View>
        )}

        <View style={styles.block}>
          <CategoryBubbles items={d.bubbles} />
        </View>

        {d.collections.length ? (
          <View style={styles.block}>
            <HeroCarousel items={d.collections} width={width} onOpen={open} />
          </View>
        ) : null}

        {d.offers.length ? (
          <View style={styles.section} onLayout={(e) => (offersAt.current = e.nativeEvent.layout.y)}>
            <SectionHead title={planning ? `Offers for your ${spec.noun}` : `Offers for a ${spec.noun}`} sub={dates.length ? 'Free on your dates, and honoured at this price' : 'Checked by us, honoured at this price'} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.row}>
              {d.offers.map((pick) => (
                <OfferCard key={pick.offer.id} pick={pick} dates={dates.length} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {d.packages.length ? (
          <View style={styles.section}>
            <SectionHead title="Packages, priced upfront" sub={`What families pick most for a ${spec.noun}, worked out for ${d.guests} guests`} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.row}>
              {d.packages.map((pick) => (
                <PackageCard key={`${pick.vendor.id}-${pick.pkg.id}`} pick={pick} guests={d.guests} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {d.spotlight ? (
          <View style={styles.section}>
            <Spotlight {...d.spotlight} width={width} />
          </View>
        ) : null}

        {d.stories.length ? (
          <View style={styles.section}>
            <SectionHead title={`Real ${spec.nouns}`} sub="And the vendors who made them" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.row}>
              {d.stories.map(({ story, vendors }) => (
                <StoryPoster key={story.id} story={story} count={vendors.length} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {d.topRated.length ? (
          <View style={styles.section}>
            <SectionHead title="Top rated" sub={`By the families who booked them, for what a ${spec.noun} needs`} />
            <TopRated groups={d.topRated} />
          </View>
        ) : null}

        {d.beyond.length ? (
          <View style={styles.section}>
            <SectionHead title="And the small things" sub={kind === 'wedding' ? 'Nimto, koseli, the sangeet and the doli' : 'Nimto, koseli and the sweets'} />
            <BeyondGrid items={d.beyond} />
          </View>
        ) : null}

        {/* A small ceremony has a short list, and that's the answer, not a bug. Say it. */}
        {d.sparse ? (
          <View style={styles.few}>
            <View style={styles.fewIcon}>
              <EventIcon kind={kind} size={30} />
            </View>
            <AppText size={15} lineHeight={21} color={festive.heading}>
              {`A ${getEvent(kind).noun} asks for few people — ${listOf(
                getEvent(kind)
                  .needs.slice(0, 3)
                  .map((id) => getCategory(id).short.toLowerCase()),
              )}. These are the ones who work them${d.place.city ? ` around ${d.place.city}` : ''}.`}
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ask Mala to put it together"
              onPress={() => router.push('/mala')}
              style={({ pressed }) => [styles.fewCta, pressed && { opacity: 0.85 }]}>
              <Mark size={18} />
              <AppText size={14.5} weight="bold" color={festive.maroon}>
                Ask Mala to put it together
              </AppText>
            </Pressable>
          </View>
        ) : null}

        <Pressable accessibilityRole="link" onPress={() => router.push('/categories')} style={({ pressed }) => [styles.all, pressed && { opacity: 0.85 }]}>
          <AppText size={15} weight="bold" color={festive.maroon}>
            {`See all ${d.total} kinds of vendors`}
          </AppText>
          <Icon name="arrow-right-01" size={18} color={festive.maroon} strokeWidth={2} />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tight: { letterSpacing: -0.6 },
  screen: { flex: 1, backgroundColor: festive.bg },
  // The last block clears the Mala flower, which rises above the tab bar.
  content: { paddingTop: 6, paddingHorizontal: layout.gutter, paddingBottom: 56 },
  header: { minHeight: 56, flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, borderWidth: 1.5, borderColor: festive.border, alignItems: 'center', justifyContent: 'center' },
  for: { marginTop: 4 },
  block: { marginTop: 18 },
  section: { marginTop: 30, gap: 12 },
  bleed: { marginHorizontal: -layout.gutter },
  // Room under each card for its shadow.
  row: { gap: 12, paddingHorizontal: layout.gutter, paddingBottom: 10 },
  few: { marginTop: 22, padding: 16, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, gap: 12 },
  fewIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: festive.petal, alignItems: 'center', justifyContent: 'center' },
  fewCta: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  all: { marginTop: 28, height: 52, borderRadius: 26, borderWidth: 1.5, borderColor: festive.maroon, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
});
