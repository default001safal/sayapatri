import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { DhakaBackdrop, useColumnWidth } from '@/components/decor';
import { BeyondGrid, CategoryBubbles, HeroCarousel, Ribbon, OfferCard, PackageCard, SectionHead, Spotlight, StoryPoster, TopRated } from '@/components/discover';
import { EventIcon } from '@/components/EventIcon';
import { ExploreTiles, InspirationRow } from '@/components/events';
import { Icon } from '@/components/Icon';
import { Mark } from '@/components/Mark';
import { Sheet } from '@/components/sheet';
import { NeEyebrow } from '@/components/ui';
import { type Collection } from '@/data/discover';
import { CATEGORIES, getCategory, offers as doesOffer, useVendors, type CategoryId, type Vendor } from '@/data/vendors';
import { VendorCard } from '@/components/vendors';
import { freeCount } from '@/lib/availability';
import { reviewScore } from '@/lib/mala';
import { servingPlace } from '@/lib/place';
import { getEvent } from '@/data/events';
import { useDiscover } from '@/lib/useDiscover';
import { page } from '@/lib/web';
import { usePlanner } from '@/store/planner';
import { datesSentence, type DateKey } from '@/lib/bs-calendar';
import { colors, festive, layout, radius, shadow } from '@/theme/tokens';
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
  const [ceremonies, setCeremonies] = useState(false);
  const all = useVendors();
  const needs = usePlanner((st) => st.needs);
  const booked = usePlanner((st) => st.booked);
  // Four shelves of real businesses, for the kinds still to book first; two above the ribbon, two below.
  const here = servingPlace(all, d.place);
  const bookedKinds = new Set(Object.keys(booked ?? {}).map((id) => all.find((v) => v.id === id)?.category).filter(Boolean));
  const order = [...(needs.length ? needs : spec.needs), ...SHELF_FALLBACK, ...CATEGORIES.map((x) => x.id)].filter((c, i, xs) => xs.indexOf(c) === i && !bookedKinds.has(c));
  const shelves = order
    .map((c) => ({
      c,
      vendors: here
        .filter((v) => doesOffer(v, c))
        .sort((a, b) => freeCount(b, dates) - freeCount(a, dates) || reviewScore(b) - reviewScore(a))
        .slice(0, 8),
    }))
    .filter((x) => x.vendors.length >= 2)
    .slice(0, 4);
  const ribbon = d.collections.find((c) => c.to.offers) ?? d.collections[0];

  const open = (c: Collection) => {
    if (c.to.offers) scroll.current?.scrollTo({ y: offersAt.current - 8, animated: true });
    else if (c.to.category) router.push({ pathname: '/browse', params: { category: c.to.category } });
    else if (c.to.list) router.push({ pathname: '/browse', params: { list: c.to.list } });
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <DhakaBackdrop paper={festive.bg} />
      <ScrollView ref={scroll} contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.flex}>
            <NeEyebrow size={15}>के छ नयाँ?</NeEyebrow>
            <AppText size={30} lineHeight={35} weight="bold" color={festive.heading} accessibilityRole="header" style={styles.tight}>
              Discover
            </AppText>
          </View>
          {/* Every ceremony sits behind its own glyph, beside search. */}
          <Pressable accessibilityRole="button" accessibilityLabel="Every ceremony" onPress={() => setCeremonies(true)} style={({ pressed }) => [styles.round, pressed && { opacity: 0.7 }]}>
            <EventIcon kind={kind} size={23} color={festive.maroon} />
          </Pressable>
          <Pressable accessibilityRole="search" accessibilityLabel="Search vendors" onPress={() => router.push('/search')} style={({ pressed }) => [styles.round, pressed && { opacity: 0.7 }]}>
            <Icon name="search-01" size={21} color={festive.maroon} strokeWidth={1.8} />
          </Pressable>
        </View>
        <AppText size={14} lineHeight={19} color={colors.muted} style={styles.for}>
          {planning ? [`For your ${spec.noun}`, d.place.city, dates.length && d.place.usesLagan ? datesSentence(dates) : ''].filter(Boolean).join(' · ') : `Ideas for a ${spec.noun} in ${d.place.city}. Pick another ceremony below`}
        </AppText>

        {/* Kinds of vendor first: the quickest way in. */}
        <View style={styles.kinds}>
          <SectionHead ne="के खोज्दै हुनुहुन्छ?" title="Find your vendors" onSeeAll={() => router.push('/categories')} />
          <CategoryBubbles items={d.bubbles} />
        </View>

        {planning ? null : (
          <View style={styles.block}>
            <CeremonyPicker scroll picked={picked ?? kind} onPick={lookAt} />
          </View>
        )}

        {shelves.slice(0, 2).map((x) => (
          <Shelf key={x.c} c={x.c} vendors={x.vendors} dates={dates} noun={spec.noun} />
        ))}

        {ribbon ? (
          <View style={styles.ribbonGap}>
            <Ribbon c={ribbon} onOpen={open} />
          </View>
        ) : null}

        {shelves.slice(2, 4).map((x) => (
          <Shelf key={x.c} c={x.c} vendors={x.vendors} dates={dates} noun={spec.noun} />
        ))}

        {d.collections.filter((c) => c !== ribbon).length ? (
          <View style={styles.section}>
            <HeroCarousel items={d.collections.filter((c) => c !== ribbon)} width={width} onOpen={open} />
          </View>
        ) : null}

        {planning ? (
          <View style={styles.section}>
            <SectionHead ne="प्रेरणा" title="A little inspiration" sub={`Ideas for your ${spec.noun}`} />
            <InspirationRow />
          </View>
        ) : null}

        {d.offers.length ? (
          <View style={styles.section} onLayout={(e) => (offersAt.current = e.nativeEvent.layout.y)}>
            <SectionHead ne="छुट" title={planning ? `Offers for your ${spec.noun}` : `Offers for a ${spec.noun}`} sub={dates.length ? 'Free on your dates, and honoured at this price' : 'Checked by us, honoured at this price'} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.row}>
              {d.offers.map((pick) => (
                <OfferCard key={pick.offer.id} pick={pick} dates={dates.length} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {d.packages.length ? (
          <View style={styles.section}>
            <SectionHead ne="प्याकेज" title="Packages, priced upfront" sub={`What families pick most for a ${spec.noun}, worked out for ${d.guests} guests`} />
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
          <View style={styles.band}>
            <SectionHead ne="साँच्चिकै भएका" title={`Real ${spec.nouns}`} sub="And the vendors who made them" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.row}>
              {d.stories.map(({ story, vendors }) => (
                <StoryPoster key={story.id} story={story} count={vendors.length} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {d.topRated.length ? (
          <View style={styles.section}>
            <SectionHead ne="सबैको मन परेका" title="Top rated" sub={`By the families who booked them, for what a ${spec.noun} needs`} />
            <TopRated groups={d.topRated} />
          </View>
        ) : null}

        {d.beyond.length ? (
          <View style={styles.section}>
            <SectionHead ne="साना कुरा" title="And the small things" sub={kind === 'wedding' ? 'Nimto, koseli, the sangeet and the doli' : 'Nimto, koseli and the sweets'} />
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

      <Sheet visible={ceremonies} onClose={() => setCeremonies(false)} ne="सबै कार्यक्रम" title="Every ceremony" sub="Look around, or start planning another">
        <View style={styles.sheetTiles}>
          <ExploreTiles onPick={() => setCeremonies(false)} />
        </View>
      </Sheet>
    </SafeAreaView>
  );
}

/** If the plan needs few kinds, the shelves fill from these. */
const SHELF_FALLBACK: CategoryId[] = ['makeup', 'photo', 'decor', 'catering', 'venue', 'mehendi', 'pandit', 'band'];

/** Each kind's shelf, said the way a friend who's been to a lot of weddings would. */
const SHELF: Partial<Record<CategoryId, { ne: string; title: string; sub: string }>> = {
  venue: { ne: 'पार्टी प्यालेस', title: 'Lawns and halls for everyone', sub: 'Parking, a mandap corner, a kitchen' },
  photo: { ne: 'सम्झना', title: 'Frames you’ll keep for life', sub: 'Candid, cinematic, the family line-up' },
  makeup: { ne: 'श्रृङ्गार', title: 'Makeup that lasts all day', sub: 'Bridal looks, family touch-ups, a trial' },
  mehendi: { ne: 'मेहन्दीको रङ', title: 'Mehendi, dark by morning', sub: 'Bridal hands, quick ones for family' },
  catering: { ne: 'भोज', title: 'A bhoj they’ll talk about', sub: 'Newari spreads, buffets, sel roti' },
  decor: { ne: 'सजावट', title: 'Mandaps, marigolds, lights', sub: 'A simple stage to flowers overhead' },
  pandit: { ne: 'पण्डितजी', title: 'Pandits who explain it all', sub: 'Saait, samagri, done properly' },
  band: { ne: 'पञ्चे बाजा', title: 'Baja to lead the janti', sub: 'Panche baja and naumati' },
  dj: { ne: 'नाचगान', title: 'A dance floor that fills', sub: 'DJs and sound for the night' },
  flowers: { ne: 'फूल र माला', title: 'Garlands for every guest', sub: 'Marigold mala, gates and car flowers' },
  jewellery: { ne: 'गहना', title: 'Tilhari, sirbandi and more', sub: 'Gold, kundan, pieces to rent' },
};

function Shelf({ c, vendors, dates, noun }: { c: CategoryId; vendors: Vendor[]; dates: DateKey[]; noun: string }) {
  const copy = SHELF[c] ?? { ne: getCategory(c).ne, title: getCategory(c).label, sub: `For your ${noun}` };
  return (
    <View style={styles.section}>
      <SectionHead
        ne={copy.ne}
        title={copy.title}
        sub={copy.sub}
        onSeeAll={() => router.push({ pathname: '/browse', params: { category: c } })}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.row}>
        {vendors.map((v) => (
          <VendorCard key={v.id} vendor={v} dates={dates} width={228} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tight: { letterSpacing: -0.6 },
  screen: { flex: 1, backgroundColor: festive.bg },
  // The last block clears the Mala flower, which rises above the tab bar.
  content: { paddingTop: 6, paddingHorizontal: layout.gutter, paddingBottom: 56 },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  round: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.white, borderWidth: 1.5, borderColor: festive.border, alignItems: 'center', justifyContent: 'center', ...shadow.card },
  kinds: {
    marginTop: 18,
    paddingTop: 16,
    paddingHorizontal: 14,
    paddingBottom: 6,
    borderRadius: 24,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: festive.border,
    gap: 12,
    overflow: 'hidden',
    ...shadow.card,
  },
  // A petal band, edge to edge, so the real days stand apart from the shopping around them.
  band: { marginTop: 34, marginHorizontal: -layout.gutter, paddingTop: 22, paddingBottom: 12, paddingHorizontal: layout.gutter, backgroundColor: festive.petal, gap: 12 },
  sheetTiles: { paddingTop: 4, paddingBottom: 8 },
  ribbonGap: { marginTop: 30 },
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
