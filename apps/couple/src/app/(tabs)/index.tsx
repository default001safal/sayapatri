import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { useColumnWidth } from '@/components/decor';
import { Icon } from '@/components/Icon';
import { HeaderFaces, InviteStrip, TogetherStrip } from '@/components/family';
import { InviteSheet } from '@/components/familySheets';
import { PlanLine } from '@/components/events';
import { PlanSheet } from '@/components/planSheet';
import { Checklist, HomeHead, Replies, type Reply } from '@/components/home';
import { CategoryBubbles, OfferCard } from '@/components/discover';
import { GuessCard, StartCard } from '@/components/guest';
import { Mark } from '@/components/Mark';
import { HeartIcon, LovedPoster, VendorCard } from '@/components/vendors';
import { whenLabel } from '@/components/celebrations';
import { datesWord, getEvent } from '@/data/events';
import { getCategory, getVendor, offers, useVendors, type CategoryId, type Vendor } from '@/data/vendors';
import { celebrationLabel } from '@/data/celebrations';
import { freeCount } from '@/lib/availability';
import { page, useWide, wideColumn } from '@/lib/web';
import { adChipLabel, dateLabel, datesSentence } from '@/lib/bs-calendar';
import { placesOf, servingPlace, shippingTo, usePlace } from '@/lib/place';
import { goToTab } from '@/lib/navigation';
import { partsOf } from '@/lib/plan';
import { usePlanning } from '@/lib/gate';
import { useDiscover } from '@/lib/useDiscover';
import { useBrowsing, useGuess } from '@/store/browsing';
import { rememberDemoEvent, useActiveEvent } from '@/store/events';
import { useAccess } from '@/store/access';
import { useFamily, useMembers, useMyName } from '@/store/family';
import { greetName, usePlanner } from '@/store/planner';
import { colors, festive, layout, shadow } from '@/theme/tokens';

/**
 * Home is the plan: what it is and when, how far along it is and the one thing to do next, then
 * what the ceremony still needs, the replies waiting, and who's free. Discover is for browsing.
 */
const byRating = (a: Vendor, b: Vendor) => (b.rating ?? 0) - (a.rating ?? 0) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0);

/**
 * The best-rated vendor for each thing the ceremony needs, in the order it needs them, so a pasni
 * leads with its pandit rather than whoever has the most stars; then the next best, up to six.
 */
function mostLoved(vendors: Vendor[], needs: CategoryId[]): Vendor[] {
  const rated = vendors.filter((v) => v.rating && v.reviewCount && needs.includes(v.category)).sort(byRating);
  const firsts = needs.map((c) => rated.find((v) => v.category === c)).filter((v): v is Vendor => !!v);
  return [...firsts, ...rated.filter((v) => !firsts.includes(v))].slice(0, 6);
}

/** Home has two states: someone just looking around, and someone with a plan. */
const DHAKA = require('../../../assets/images/dhaka-tone.png');

export default function HomeScreen() {
  return usePlanning() ? <HomePlanning /> : <HomeLooking />;
}

/**
 * Before a plan: what are you planning (the ceremonies as tiles), a guess once their browsing
 * makes one clear, then what that day needs, offers running now and the best-loved vendors.
 * Nothing asks them to sign up until they tap something that needs a plan.
 */
function HomeLooking() {
  const column = useColumnWidth();
  const posterW = column - layout.gutter * 2;
  const [lovedAt, setLovedAt] = useState(0);
  const picked = useBrowsing((s) => s.picked);
  const dismiss = useBrowsing((s) => s.dismiss);
  const g = useGuess();
  const kind = usePlanner((s) => s.kind);
  const spec = getEvent(kind);
  const place = usePlace();
  const all = useVendors();
  const d = useDiscover();
  const here = servingPlace(all, place);
  // Until they pick, the essentials any ceremony uses; after, that ceremony's own list.
  const needs = picked ? spec.needs : (['venue', 'pandit', 'catering', 'photo', 'decor', 'band'] as CategoryId[]);
  const bubbles = needs.filter((id) => here.some((v) => offers(v, id))).map((id) => ({ category: getCategory(id), offer: d.offers.some((o) => o.vendor.category === id) }));
  const loved = mostLoved(here, needs);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={styles.brand}>
            <Mark size={36} />
            <AppText font="ne" weight="semibold" size={20} lineHeight={26} color={festive.heading}>
              सयपत्री
            </AppText>
          </View>
          <Pressable accessibilityRole="button" onPress={() => router.push('/onboarding/phone')} style={({ pressed }) => [styles.signIn, pressed && { opacity: 0.7 }]}>
            <AppText size={14} weight="bold" color={festive.maroon}>
              Sign in
            </AppText>
          </Pressable>
        </View>

        {g && !g.chosen ? (
          <View style={styles.planWrap}>
            <GuessCard guess={g} onDismiss={() => dismiss(g.kind)} />
          </View>
        ) : null}

        <View style={styles.planWrap}>
          <StartCard />
        </View>

        <Pressable
          accessibilityRole="search"
          accessibilityLabel="Search vendors, or ask Mala"
          onPress={() => router.push('/search')}
          style={({ pressed }) => [styles.search, pressed && { opacity: 0.85 }]}>
          <Icon name="search-01" size={20} color={festive.maroon} strokeWidth={1.8} />
          <AppText size={14} color={festive.barMuted} numberOfLines={1}>
            {`Search vendors in ${place.city}, or ask Mala`}
          </AppText>
        </Pressable>

        {bubbles.length ? (
          <View style={styles.section}>
            <HomeHead
              title={picked ? `What a ${spec.noun} needs` : 'Who you’ll need'}
              sub={picked ? 'The usual list. Tap one to see who does it' : 'Tap one to see who does it, and what it costs'}
              link="Everyone"
              onLink={() => router.push('/categories')}
            />
            <CategoryBubbles items={bubbles} />
          </View>
        ) : null}

        {d.offers.length ? (
          <View style={styles.section}>
            <HomeHead title={picked ? `Offers for a ${spec.noun}` : 'Offers running now'} sub="Checked by us, honoured at this price" link="See all" onLink={() => goToTab('/discover')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.carousel} contentContainerStyle={styles.carouselContent}>
              {d.offers.slice(0, 6).map((pick) => (
                <OfferCard key={pick.offer.id} pick={pick} dates={0} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {loved.length >= 3 ? (
          <View style={styles.section}>
            <HomeHead title={picked ? `Most loved for a ${spec.noun}` : `Most loved in ${place.city}`} sub="Rated by the families who booked them" />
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
        ) : null}

        <Pressable accessibilityRole="link" onPress={() => router.push('/onboarding/join')} style={({ pressed }) => [styles.another, pressed && { opacity: 0.85 }]}>
          <Icon name="user-group" size={18} color={festive.maroon} strokeWidth={1.8} />
          <View style={styles.flex}>
            <AppText size={14.5} weight="semibold" color={festive.maroon}>
              Family already planning?
            </AppText>
            <AppText size={13} color={colors.muted}>
              Join their plan with the code they sent you
            </AppText>
          </View>
          <Icon name="arrow-right-01" size={18} color={festive.maroon} strokeWidth={2} />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function HomePlanning() {
  const planner = usePlanner();
  const wide = useWide();
  const column = useColumnWidth();
  // Most-loved posters fill the column; a swipe moves one poster.
  const posterW = (wide ? 640 : column) - layout.gutter * 2;
  const narrow = column < 380;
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
  const spec = getEvent(kind);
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
  const needs = planner.needs.length ? planner.needs : spec.needs;

  const all = useVendors();
  const vendorOf = (id: string) => all.find((v) => v.id === id) ?? getVendor(id);
  // Vendors who work this place and do what the ceremony needs, free on at least one of its dates:
  // the first need first, then the most free.
  const free = servingPlace(all, place)
    .filter((v) => needs.includes(v.category))
    .map((v) => ({ v, n: freeCount(v, laganDates) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => needs.indexOf(a.v.category) - needs.indexOf(b.v.category) || b.n - a.n)
    .map((x) => x.v);
  // How many are free on the dates, for each kind the plan needs (a vendor counts under each trade).
  const freeBy: Partial<Record<CategoryId, number>> = {};
  // And their faces on each tile, cheapest first so the price line reads true.
  const facesBy: Partial<Record<CategoryId, Vendor[]>> = {};
  for (const v of servingPlace(all, place)) {
    if (!freeCount(v, laganDates)) continue;
    for (const c of needs) if (offers(v, c)) {
      freeBy[c] = (freeBy[c] ?? 0) + 1;
      (facesBy[c] ??= []).push(v);
    }
  }
  const startsAt = (v: Vendor) => Math.min(...(v.packages?.length ? v.packages.map((x) => x.price) : [v.prices[0]?.amount ?? Infinity]));
  for (const c of Object.keys(facesBy) as CategoryId[]) facesBy[c]!.sort((a, b) => startsAt(a) - startsAt(b));
  const shippers = place.abroad ? shippingTo(all, place) : [];
  // The best-rated here for what this ceremony needs; shown once there are at least three.
  const loved = mostLoved(servingPlace(all, place), needs);
  // Invites and return gifts: kinds that aren't among the essentials.
  const extras = place.abroad ? 0 : servingPlace(all, place).filter((v) => getCategory(v.category).group === 'cards').length;
  const dateWords = place.usesLagan ? datesSentence(laganDates) : laganDates[0] ? adChipLabel(laganDates[0]) : '';

  // Where the plan stands.
  const parts = partsOf({
    needs,
    booked: planner.booked,
    threads: planner.threads,
    shortlist,
    vendorOf,
  });
  const replies: Reply[] = Object.values(planner.threads)
    .map((t) => {
      const vendor = vendorOf(t.vendorId);
      const last = [...t.messages].reverse().find((m) => m.from === 'vendor');
      return vendor && last ? { vendor, text: last.text, time: last.time, unread: t.unread } : null;
    })
    .filter((r): r is { vendor: Vendor; text: string; time: string; unread: boolean } => !!r)
    .sort((a, b) => Number(b.unread) - Number(a.unread))
    .slice(0, 3);

  const repliesBlock = replies.length ? (
    <View style={styles.section}>
      <HomeHead title="Replies" sub={replies.some((r) => r.unread) ? 'Vendors waiting on you' : 'The latest from your chats'} link="Inbox" onLink={() => goToTab('/inbox')} />
      <Replies items={replies} />
    </View>
  ) : null;

  const familyBlock = together ? <TogetherStrip /> : isCouple && !stripDismissed ? <InviteStrip partner={partner || undefined} onInvite={() => setInviting(true)} /> : null;

  const sideBlocks = (
    <>
      {extras ? (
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
              {`Cards, clothes and jewellery made in Nepal, posted to ${place.country === 'US' ? 'the US' : place.country === 'GB' ? 'the UK' : 'you'}`}
            </AppText>
          </View>
          <Icon name="arrow-right-01" size={18} strokeWidth={1.8} />
        </Pressable>
      ) : null}

      {place.abroad && home ? (
        <Pressable accessibilityRole="button" onPress={() => setActiveCelebration(home.id)} style={({ pressed }) => [styles.promo, pressed && { opacity: 0.85 }]}>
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

      <Pressable accessibilityRole="link" onPress={() => router.push('/events')} style={({ pressed }) => [styles.another, pressed && { opacity: 0.85 }]}>
        <Icon name="plus-sign" size={18} color={festive.maroon} strokeWidth={2} />
        <AppText size={14.5} weight="semibold" color={festive.maroon} style={styles.flex}>
          Plan another ceremony
        </AppText>
        <Icon name="arrow-right-01" size={18} color={festive.maroon} strokeWidth={2} />
      </Pressable>
    </>
  );

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, wide ? wideColumn : page]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* The dhaka weave behind the top of Home, faint, fading out under the plan. */}
        <Image source={DHAKA} accessible={false} contentFit="cover" style={[styles.dhaka, { width: column, height: (column * 800) / 780 }]} />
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
              <Pressable accessibilityRole="button" accessibilityLabel="Profile" onPress={() => goToTab('/profile')} style={({ pressed }) => [styles.round, pressed && { opacity: 0.7 }]}>
                {name ? (
                  <AppText size={16} weight="bold" color={festive.soft}>
                    {name.charAt(0).toUpperCase()}
                  </AppText>
                ) : (
                  <Icon name="user-group" size={19} color={festive.soft} strokeWidth={1.7} />
                )}
                {isCouple ? (
                  <View style={styles.badgePlus}>
                    <Icon name="plus-sign" size={10} color={colors.white} strokeWidth={3} />
                  </View>
                ) : null}
              </Pressable>
            )}
          </View>
        </View>

        <AppText weight="bold" size={narrow ? 24 : 26} lineHeight={narrow ? 30 : 32} color={festive.ink} accessibilityRole="header" style={styles.greeting}>
          The{' '}
          <AppText weight="bold" size={narrow ? 24 : 26} lineHeight={narrow ? 30 : 32} color={colors.sindoor}>
            days that matter
          </AppText>
          ,{'\n'}crafted and perfected
        </AppText>

        {places.length > 1 ? (
          <View accessibilityRole="tablist" accessibilityLabel="Which celebration" style={styles.places}>
            {places.map((c) => {
              const on = c.id === place.celebration?.id;
              return (
                <Pressable key={c.id} accessibilityRole="tab" aria-selected={on} onPress={() => setActiveCelebration(c.id)} style={[styles.placeTab, on && styles.placeTabOn]}>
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

        {!laganDates.length ? (
          <Pressable accessibilityRole="button" onPress={() => router.push(place.usesLagan ? '/lagan' : '/celebrations')} style={({ pressed }) => [styles.another, styles.datesPrompt, pressed && { opacity: 0.85 }]}>
            <Icon name="calendar-heart" size={18} color={festive.maroon} strokeWidth={1.8} />
            <AppText size={14.5} weight="semibold" color={festive.maroon} style={styles.flex}>
              {`Add your ${datesWord(kind)} to see who’s free`}
            </AppText>
            <Icon name="arrow-right-01" size={18} color={festive.maroon} strokeWidth={2} />
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="search"
          accessibilityLabel="Search vendors, or ask Mala"
          onPress={() => router.push('/search')}
          style={({ pressed }) => [styles.search, pressed && { opacity: 0.85 }]}>
          <Icon name="search-01" size={22} color={festive.maroon} strokeWidth={1.9} />
          <AppText size={15.5} color={festive.barMuted} numberOfLines={1}>
            {place.abroad ? `Search Nepali vendors near ${city}` : 'Search vendors, or ask Mala'}
          </AppText>
        </Pressable>

        <View style={wide ? styles.cols : undefined}>
          <View style={wide ? styles.main : undefined}>
            <View style={styles.section}>
              <View style={styles.stackHead}>
                <HomeHead title={`Your ${spec.noun} team`} sub="One at a time: tap a card for the next" link="Ask Mala" onLink={() => goToTab('/mala')} />
                <PlanLine onPress={() => setSwitching(true)} />
              </View>
              <Checklist parts={parts} free={freeBy} faces={facesBy} day={laganDates[0] ? dateLabel(laganDates[0]) : undefined} />
            </View>

            {wide ? null : repliesBlock}

            <View style={styles.section}>
              <HomeHead
                title={place.abroad ? 'Nepali vendors near you' : 'Free on your dates'}
                sub={!laganDates.length ? `Add your ${datesWord(kind)} to see who’s free` : place.abroad ? `Free on ${dateWords}, around ${city}` : `Checked for ${dateWords}`}
                link="See all"
                onLink={() => router.push({ pathname: '/browse', params: { list: 'free' } })}
              />
              {free.length ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.carousel} contentContainerStyle={styles.carouselContent}>
                  {free.slice(0, 8).map((v) => (
                    <VendorCard key={v.id} vendor={v} dates={laganDates} />
                  ))}
                </ScrollView>
              ) : (
                <AppText size={14} lineHeight={20} color={colors.muted}>
                  {place.abroad
                    ? `We’re adding Nepali vendors around ${city} now. Browse a category, or tell us who you’d recommend from Help.`
                    : laganDates.length
                      ? 'Nobody we list is free on those dates yet. Try another date, or ask a vendor anyway: plans change.'
                      : 'Once you add them, the vendors free that day show here.'}
                </AppText>
              )}
            </View>

            {loved.length >= 3 ? (
              <View style={styles.section}>
                <HomeHead title={`Most loved for a ${spec.noun}`} sub={place.abroad ? 'Rated by the families who booked them' : `In ${city}, rated by the families who booked them`} />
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
            ) : null}

            {wide ? null : (
              <View style={styles.sideStrip}>
                {familyBlock}
                {sideBlocks}
              </View>
            )}
          </View>

          {wide ? (
            <View style={styles.side}>
              {repliesBlock}
              <View style={styles.sideStrip}>
                {familyBlock}
                {sideBlocks}
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>
      <InviteSheet visible={inviting} onClose={() => setInviting(false)} partnerFirst={!!partner} />
      <PlanSheet visible={switching} onClose={() => setSwitching(false)} parts={parts} usesLagan={place.usesLagan} onInvite={() => setInviting(true)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  stackHead: { gap: 6, marginBottom: 4 },
  dhaka: { position: 'absolute', top: 0, left: 0, opacity: 0.75 },
  greeting: { marginTop: 16, letterSpacing: -0.6 },
  datesPrompt: { marginTop: 12 },
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: festive.bg },
  // The last card clears the Mala button, which rises above the tab bar.
  content: {
    paddingTop: 12,
    paddingHorizontal: layout.gutter,
    paddingBottom: 52,
  },
  header: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginRight: -4,
  },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: festive.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgePlus: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: colors.sindoor,
    borderWidth: 2,
    borderColor: festive.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: festive.marigold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  places: {
    marginTop: 14,
    padding: 4,
    borderRadius: 14,
    backgroundColor: colors.loktaDeep,
    flexDirection: 'row',
    gap: 4,
  },
  placeTab: {
    flex: 1,
    minHeight: 52,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  placeTabOn: { backgroundColor: colors.white },
  dateCard: {
    minHeight: 72,
    borderRadius: 18,
    backgroundColor: colors.lokta,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dateWell: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  promo: {
    marginTop: 14,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  promoGold: {
    backgroundColor: colors.tint,
    borderColor: colors.tint,
    marginTop: 24,
  },
  promoWell: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planWrap: { marginTop: 14 },
  cols: { flexDirection: 'row', alignItems: 'flex-start', gap: 28 },
  main: { flex: 1, minWidth: 0 },
  side: { width: 340 },
  sideStrip: { marginTop: 18 },
  signIn: { height: 40, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1.5, borderColor: festive.border, backgroundColor: colors.white, justifyContent: 'center' },
  another: {
    marginTop: 14,
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: festive.border,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  search: {
    marginTop: 18,
    height: 58,
    paddingHorizontal: 20,
    borderRadius: 29,
    boxShadow: '0px 10px 22px -14px rgba(107, 15, 26, 0.35)',
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: festive.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  divider: { marginTop: 18, height: 1, backgroundColor: festive.divider },
  exploreLead: { marginTop: 4 },
  head: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  link: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  // A white strip lifted off the page like the tiles above it: the flower, the words and a chevron.
  ribbon: {
    marginTop: 18,
    marginBottom: 4,
    minHeight: 56,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...shadow.lift,
  },
  pressedIn: { transform: [{ translateY: 1 }], ...shadow.liftPressed },
  card: { marginTop: 16 },
  grid: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  tile: { width: '25%', alignItems: 'center', gap: 8, paddingHorizontal: 3 },
  well: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.lift,
  },
  section: { marginTop: 24, gap: 12 },
  sectionHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingTop: 4 },
  carousel: { marginRight: -layout.gutter },
  carouselContent: { gap: 12, paddingRight: layout.gutter },
  lovedRow: { gap: 12, paddingRight: layout.gutter },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 5 },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: festive.border,
  },
  dotOn: { width: 18, backgroundColor: festive.maroon },
  extras: {
    marginTop: 18,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: festive.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  extrasWell: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
