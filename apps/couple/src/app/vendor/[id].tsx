import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, NeWord } from '@/components/AppText';
import { IconButton, PrimaryButton } from '@/components/buttons';
import { Tika } from '@/components/decor';
import { Icon } from '@/components/Icon';
import { OutlineCard } from '@/components/LaganCard';
import { Mark } from '@/components/Mark';
import { RequestSheet } from '@/components/RequestSheet';
import { ratingText, ReviewCard } from '@/components/reviews';
import { NeEyebrow } from '@/components/ui';
import { Freshness, ReportLink, WorksWith } from '@/components/vendorExtras';
import { FilmBadge, galleryFor, HeartButton, NotJoinedChip, VendorPhoto } from '@/components/vendors';
import { AREA_NE, askLine, defaultPackage, getCategory, getPackage, getVendor, joined, vendorCurrency, weddingsFor, type Availability, type Vendor, pricesFor, packagesFor } from '@/data/vendors';
import * as api from '@/data/api';
import { SAMPLE_REVIEWS } from '@/data/reviews';
import { countryByCode, money } from '@/data/world';
import { availabilityFor } from '@/lib/availability';
import { adChipLabel, adLongLabel, adShort, dateLabel, fromKey, toNepaliDigits, weekdayShort, type DateKey } from '@/lib/bs-calendar';
import { priceValue } from '@/lib/format';
import { placeLine, priceForCouple, usePlace } from '@/lib/place';
import { priceFor } from '@/lib/mala';
import { goBack, goToTab } from '@/lib/navigation';
import { needPlan, usePlanning } from '@/lib/gate';
import { DEMO } from '@/lib/mode';
import { track } from '@/lib/track';
import { usePlanner } from '@/store/planner';
import { colors, layout, radius, shadow } from '@/theme/tokens';
import { sawCategory } from '@/store/browsing';
import { getEvent } from '@/data/events';

export default function VendorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const vendor = getVendor(id);
  return vendor ? <VendorProfile vendor={vendor} /> : <VendorNotFound />;
}

const STATUS: Record<Availability, string> = { free: 'Free', booked: 'Booked', pending: 'Ask' };
/** The line beside a package estimate. */
const x0 = (v: Vendor, guests: number) => (v.category === 'venue' || v.category === 'catering' ? `For your ${guests} guests` : 'For the day');
/** The page height of the photo, before the safe area. */
const PHOTO = 280;
/** "Request Classic · Falgun 16", or just the date when the package name would wrap the button. */
const requestLabel = (pkg: string | undefined, day: string) => (pkg && `${pkg} · ${day}`.length <= 22 ? `Request ${pkg} · ${day}` : `Request ${day}`);
const openChat = (id: string) => router.push({ pathname: '/chat/[id]', params: { id } });

/** Photo, then a rounded sheet: who they are, prices upfront, your lagan dates on lokta, and the request. */
function VendorProfile({ vendor }: { vendor: Vendor }) {
  const insets = useSafeAreaInsets();
  const { threads, booked, showToast } = usePlanner();
  const place = usePlace();
  const laganDates = place.dates;
  const guests = place.celebration?.guests ?? usePlanner.getState().guests;
  const cur = vendorCurrency(vendor);
  const day = (k: DateKey) => (place.usesLagan ? dateLabel(k) : adChipLabel(k));
  const abroadVendor = (vendor.country ?? 'NP') !== 'NP';
  // Someone just looking has no chats, bookings or asks yet, whatever the device holds.
  const planning = usePlanning();
  const kindNow = usePlanner((st) => st.kind);
  const params = useLocalSearchParams<{ pkg?: string; ask?: string }>();
  // Back from setup after tapping Request: the request opens where they left it.
  const [requesting, setRequesting] = useState(planning && params.ask === '1');
  const [pastPhoto, setPastPhoto] = useState(false);
  const [pkgId, setPkgId] = useState(defaultPackage(vendor, place.celebration?.kind, usePlanner.getState().kind)?.id);
  // A business we listed that hasn't signed up: no prices, no calendar, nobody to answer a
  // request. The page says so and offers the one thing that helps — asking them to come.
  const here = joined(vendor);
  const asked = usePlanner((st) => (planning ? st.asked[vendor.id] : undefined));
  const ask = usePlanner((st) => st.askVendor);
  const reviews = useVendorReviews(vendor);
  useEffect(() => {
    track('vendor_viewed', { category: vendor.category, vendor: vendor.id });
    sawCategory(vendor.category);
  }, [vendor.id, vendor.category]);
  const cat = getCategory(vendor.category);
  const firstFree = laganDates.find((k) => availabilityFor(vendor, k) === 'free');
  const thread = planning ? threads[vendor.id] : undefined;
  const bookedOn = planning ? booked[vendor.id] : undefined;
  const estimate = priceFor(vendor, guests, pkgId, kindNow);
  const about =
    vendor.about ??
    (here
      ? `${vendor.name} is a ${cat.short.toLowerCase()} team in ${vendor.area}. Our team checked their photos, past work, social pages and prices in ${vendor.verifiedIn}.`
      : `${vendor.name} is a ${cat.short.toLowerCase()} team in ${vendor.area}. We found them while looking for people who do this work well — everything beyond that is theirs to tell you.`);

  const share = async () => {
    try {
      await Share.share({
        message: here
          ? `${vendor.name} on Sayapatri: verified ${cat.short.toLowerCase()} in ${vendor.area}, ${vendor.prices[0] ? priceValue(vendor.prices[0], cur) : ''}.`
          : `${vendor.name}, ${cat.short.toLowerCase()} in ${vendor.area}. They're listed on Sayapatri but haven't joined yet — families are asking for them.`,
      });
    } catch {
      showToast({ text: 'Sharing isn’t available here. Try from your phone.', icon: 'information-circle' });
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={(e) => setPastPhoto(e.nativeEvent.contentOffset.y > PHOTO + insets.top - 72)}>
        <Pressable accessibilityRole="button" accessibilityLabel="Open photos" onPress={() => router.push({ pathname: '/gallery/[id]', params: { id: vendor.id } })}>
          <VendorPhoto vendor={vendor} height={PHOTO + insets.top} rounded={0} />
          {vendor.film ? <FilmBadge length={vendor.film} style={styles.film} /> : null}
          {galleryFor(vendor).length > 1 ? (
            <View style={styles.photos}>
              <Icon name="image-01" size={14} color={colors.white} strokeWidth={1.8} />
              <AppText size={12.5} lineHeight={15} weight="semibold" color={colors.white}>
                {`${galleryFor(vendor).length} photos`}
              </AppText>
            </View>
          ) : null}
        </Pressable>

        <View style={styles.sheet}>
          <NeEyebrow size={15}>{abroadVendor ? `${cat.ne} · ${countryByCode(vendor.country).name}` : `${cat.ne} · ${AREA_NE[vendor.area] ?? vendor.area}`}</NeEyebrow>
          <AppText font="display" size={28} lineHeight={33} accessibilityRole="header" style={styles.name}>
            {vendor.name}
          </AppText>
          <AppText size={14} color={colors.muted}>
            {[vendor.place ?? placeLine(vendor.country ?? 'NP', vendor.area), vendor.capacity ? `up to ${vendor.capacity} guests` : cat.label].join(' · ')}
          </AppText>

          <View style={styles.badges}>
            {here ? (
              <View style={[styles.badge, styles.badgeGreen]}>
                <Icon name="checkmark-badge-01" size={14} color={colors.green} strokeWidth={1.8} />
                <AppText size={12.5} lineHeight={16} weight="bold" color={colors.green}>
                  {`Verified ${vendor.verifiedIn}`}
                </AppText>
              </View>
            ) : (
              <NotJoinedChip />
            )}
            {here && weddingsFor(vendor) ? (
              <View style={[styles.badge, styles.badgeLokta]}>
                <Icon name="favourite" size={13} color={colors.sindoor} fill={colors.sindoor} strokeWidth={1.8} />
                <AppText size={12.5} lineHeight={16} weight="semibold">
                  {`${weddingsFor(vendor)} booked on Sayapatri`}
                </AppText>
              </View>
            ) : null}
            {vendor.reviewCount && vendor.rating ? <Badge text={ratingText(vendor.rating, vendor.reviewCount)} icon="star" gold /> : null}
            {abroadVendor && vendor.languages?.includes('ne') ? <Badge text="Nepali-speaking" /> : null}
            {vendor.reach === 'abroad' ? <Badge text={abroadVendor ? 'Travels to Nepal' : 'Travels abroad'} icon="airplane-01" gold /> : null}
            {vendor.reach === 'country' ? <Badge text={`Anywhere in ${abroadVendor ? countryByCode(vendor.country).name : 'Nepal'}`} /> : null}
            {vendor.shipsAbroad ? <Badge text="Ships abroad" icon="ship" gold /> : null}
          </View>

          {!here ? (
            <OutlineCard style={styles.paper}>
              <AppText size={14.5} lineHeight={22}>
                {`We listed ${vendor.name} so families planning in ${vendor.area} could find them. They haven’t joined Sayapatri yet, so there are no prices here, no calendar, and nobody to answer a request.`}
              </AppText>
              <AppText size={14.5} lineHeight={22} style={styles.askNote}>
                {asked
                  ? 'We’ll take your ask to them, with your date and how many are coming. If they join, their reply lands in your chats.'
                  : 'Ask them to join and we’ll take it to them, with your date and how many are coming. If they join, you’ll hear from them here.'}
              </AppText>
              {!asked && (vendor.asks ?? 0) > 0 ? (
                <AppText size={14.5} lineHeight={22} weight="bold" style={styles.askNote}>
                  {askLine(vendor)}
                </AppText>
              ) : null}
            </OutlineCard>
          ) : vendor.packages?.length ? (
            <>
              <AppText font="display" size={19} lineHeight={24} accessibilityRole="header" style={styles.section}>
                Packages
              </AppText>
              <View accessibilityRole="radiogroup" style={styles.pkgList}>
                {(packagesFor(vendor, kindNow) ?? []).map((x) => {
                  const on = x.id === pkgId;
                  return (
                    <Pressable key={x.id} accessibilityRole="radio" aria-checked={on} onPress={() => setPkgId(x.id)} style={[styles.pkg, on && styles.pkgOn]}>
                      <View style={styles.pkgHead}>
                        <View style={styles.flex}>
                          <View style={styles.pkgNameRow}>
                            <AppText size={16} weight="bold">
                              {x.name}
                            </AppText>
                            {x.popular ? (
                              <View style={styles.popular}>
                                <AppText size={11} lineHeight={14} weight="bold" color={colors.marigoldDeep}>
                                  Most booked
                                </AppText>
                              </View>
                            ) : null}
                          </View>
                          <AppText size={14} weight="semibold" color={colors.muted}>
                            {`${money(x.price, cur)}${x.unit === 'plate' ? ' / plate' : x.unit === 'piece' ? ' each' : ''}`}
                          </AppText>
                        </View>
                        <View style={[styles.radio, on && styles.radioOn]}>{on ? <Icon name="tick-02" size={13} color={colors.white} strokeWidth={2.8} /> : null}</View>
                      </View>
                      {x.includes.map((line) => (
                        <View key={line} style={styles.includes}>
                          <Icon name="tick-02" size={13} color={colors.green} strokeWidth={2.4} />
                          <AppText size={13.5} lineHeight={19} color={colors.ink} style={styles.flex}>
                            {line}
                          </AppText>
                        </View>
                      ))}
                    </Pressable>
                  );
                })}
              </View>
              <View style={styles.estimate}>
                <AppText size={14} color={colors.muted} style={styles.flex}>
                  {x0(vendor, guests)}
                </AppText>
                <AppText size={15} weight="bold" style={styles.estimateValue}>
                  {`≈\u00A0${priceForCouple(estimate.amount, vendor, place.homeCurrency)}`}
                </AppText>
              </View>
            </>
          ) : (
          <View style={styles.prices}>
            {pricesFor(vendor, kindNow).map((price, i) => (
              <View key={price.label} style={[styles.price, i > 0 && styles.priceRule]}>
                <AppText size={14} color={colors.muted} style={styles.flex}>
                  {price.label}
                </AppText>
                <AppText size={15} weight="bold">
                  {priceValue(price, cur)}
                </AppText>
              </View>
            ))}
            <View style={[styles.price, styles.priceRule]}>
              <AppText size={14} color={colors.muted} style={styles.flex}>
                {vendor.category === 'venue' || vendor.category === 'catering' ? `For your ${guests} guests` : `For you · ${estimate.detail}`}
              </AppText>
              <AppText size={15} weight="bold" style={styles.estimateValue}>
                {`≈\u00A0${priceForCouple(estimate.amount, vendor, place.homeCurrency)}`}
              </AppText>
            </View>
          </View>
          )}

          {!here ? null : (
          <AppText font="display" size={19} lineHeight={24} accessibilityRole="header" style={styles.section}>
            {place.usesLagan ? (
              <>
                On your <NeWord>{getEvent(kindNow).dateWordNe}</NeWord> {getEvent(kindNow).dateWord === 'lagan' ? 'dates' : ''}
              </>
            ) : (
              `Your ${place.celebration ? place.title.split(' in ')[0].toLowerCase() : 'date'} in ${place.city}`
            )}
          </AppText>
          )}
          {!here ? null : laganDates.length ? (
            <OutlineCard style={styles.paper}>
              {laganDates.map((key, i) => (
                <DateRow key={key} dateKey={key} status={availabilityFor(vendor, key)} first={i === 0} booked={bookedOn === key} ad={!place.usesLagan} />
              ))}
            </OutlineCard>
          ) : null}
          {!here ? null : laganDates.length ? (
            <Freshness vendor={vendor} />
          ) : (
            <Pressable accessibilityRole="button" onPress={() => needPlan({ do: 'dates' }) && router.push(place.usesLagan ? '/lagan' : '/celebrations')} style={styles.addDates}>
              <AppText size={14} color={colors.muted} style={styles.flex}>
                {place.usesLagan && kindNow === 'wedding' ? 'Add your lagan dates to see if they’re free.' : 'Add your saait to see if they’re free.'}
              </AppText>
              <Icon name="arrow-right-01" size={16} color={colors.muted} strokeWidth={2} />
            </Pressable>
          )}

          <AppText font="display" size={19} lineHeight={24} accessibilityRole="header" style={styles.section}>
            About
          </AppText>
          <AppText size={14.5} lineHeight={22} style={styles.about}>
            {about}
          </AppText>

          {reviews.length ? (
            <>
              <AppText font="display" size={19} lineHeight={24} accessibilityRole="header" style={styles.section}>
                {`What families said${vendor.reviewCount && vendor.reviewCount > reviews.length ? ` · ${vendor.reviewCount}` : ''}`}
              </AppText>
              <View style={styles.reviews}>
                {reviews.map((r) => (
                  <ReviewCard key={r.id} review={r} vendorName={vendor.name} />
                ))}
              </View>
            </>
          ) : null}
          <WorksWith vendor={vendor} />
          <ReportLink vendor={vendor} />
        </View>
      </ScrollView>

      {pastPhoto ? (
        // Past the photo, the buttons get a bar of their own so the text doesn't run under them.
        <View style={[styles.solidBar, { height: insets.top + 64, paddingTop: insets.top }]} pointerEvents="none">
          <AppText size={16} weight="bold" numberOfLines={1} style={styles.solidName}>
            {vendor.name}
          </AppText>
        </View>
      ) : null}
      <View style={[styles.topBar, { top: insets.top + 8 }]} pointerEvents="box-none">
        <IconButton icon="arrow-left-01" label="Back" bordered onPress={() => goBack()} />
        <View style={styles.topRight}>
          <IconButton icon="share-08" label="Share" iconSize={19} bordered onPress={share} />
          <HeartButton vendor={vendor} />
        </View>
      </View>

      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
        {!here ? (
          asked ? (
            <PrimaryButton
              label={askLine(vendor, asked)}
              accessibilityLabel={`${askLine(vendor, asked)}. We'll take it to them.`}
              onPress={() => showToast({ text: 'We’ll take it to them, with your date.', icon: 'checkmark-badge-01' })}
              style={[styles.flex, styles.green]}
            />
          ) : (
            <PrimaryButton label="Ask them to join" onPress={() => needPlan({ do: 'invite', vendorId: vendor.id, name: vendor.name }) && ask(vendor.id)} style={styles.flex} />
          )
        ) : (
          <>
        <IconButton icon="bubble-chat" label={thread ? 'Open chat' : 'Message'} size={52} bordered strokeWidth={1.6} onPress={() => (thread ? openChat(vendor.id) : needPlan({ do: 'message', vendorId: vendor.id, name: vendor.name }) && setRequesting(true))} />
        {!planning ? (
          <PrimaryButton
            label={pkgId && getPackage(vendor, pkgId) ? `Ask about ${getPackage(vendor, pkgId)?.name}`.slice(0, 30) : 'Ask for your date'}
            onPress={() => needPlan({ do: 'ask', vendorId: vendor.id, name: vendor.name, pkg: pkgId })}
            style={styles.flex}
          />
        ) : bookedOn ? (
          <PrimaryButton label={`Booked for ${day(bookedOn)}`} onPress={() => openChat(vendor.id)} style={[styles.flex, styles.green]} />
        ) : thread ? (
          <PrimaryButton label={`Open chat · ${day(thread.dateKey)}`} accessibilityLabel={`Requested ${day(thread.dateKey)}. Open the chat`} onPress={() => openChat(vendor.id)} style={styles.flex} />
        ) : firstFree ? (
          <PrimaryButton label={requestLabel(getPackage(vendor, pkgId)?.name, day(firstFree))} onPress={() => setRequesting(true)} style={styles.flex} />
        ) : (
          <PrimaryButton label="Ask Mala for someone free" onPress={() => goToTab('/mala')} style={styles.flex} />
        )}
          </>
        )}
      </View>

      {requesting ? <RequestSheet vendor={vendor} initialPackage={pkgId} onClose={() => setRequesting(false)} /> : null}
    </View>
  );
}

/** The latest few reviews: sample ones in demo mode, the database's otherwise. */
function useVendorReviews(vendor: Vendor): api.VendorReview[] {
  const [loaded, setLoaded] = useState<{ id: string; list: api.VendorReview[] }>({ id: '', list: [] });
  const want = !DEMO && Boolean(vendor.reviewCount);
  useEffect(() => {
    if (!want) return;
    let live = true;
    api.loadVendorReviews(vendor.id).then(
      (list) => live && setLoaded({ id: vendor.id, list }),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [vendor.id, want]);
  if (DEMO) return SAMPLE_REVIEWS[vendor.id] ?? [];
  return loaded.id === vendor.id ? loaded.list : [];
}

function Badge({ text, icon, gold }: { text: string; icon?: 'airplane-01' | 'ship' | 'star'; gold?: boolean }) {
  return (
    <View style={[styles.badge, gold ? styles.badgeGold : styles.badgeLokta]}>
      {icon ? <Icon name={icon} size={13} color={gold ? '#8A4B0F' : colors.ink} strokeWidth={1.8} /> : null}
      <AppText size={12.5} lineHeight={16} weight="semibold" color={gold ? '#8A4B0F' : colors.ink}>
        {text}
      </AppText>
    </View>
  );
}

/** One lagan date on the paper: patro numeral with a tika, the English date, and whether they're free. */
function DateRow({ dateKey, status, first, booked, ad }: { dateKey: DateKey; status: Availability; first: boolean; booked: boolean; ad?: boolean }) {
  const free = status === 'free';
  const label = booked ? 'Yours' : STATUS[status];
  if (ad) {
    // A date abroad is said the way it's written there; the BS date sits quietly beside it.
    return (
      <View accessible accessibilityLabel={`${adLongLabel(dateKey)}: ${label}`} style={[styles.dateRow, !first && styles.dateRule]}>
        <View style={styles.flex}>
          <AppText size={14.5} weight="semibold" color={colors.paperInk}>
            {adLongLabel(dateKey)}
          </AppText>
          <AppText size={12.5} color={colors.paperMuted}>
            {dateLabel(dateKey)}
          </AppText>
        </View>
        <View style={[styles.status, (free || booked) && { backgroundColor: booked ? colors.green : colors.greenBg }]}>
          {status !== 'pending' ? (
            <Icon name={free || booked ? 'tick-02' : 'cancel-01'} size={12} color={booked ? colors.white : free ? colors.green : colors.paperMuted} strokeWidth={2.6} />
          ) : null}
          <AppText size={12.5} weight="bold" color={booked ? colors.white : free ? colors.green : colors.paperMuted}>
            {label}
          </AppText>
        </View>
      </View>
    );
  }
  return (
    <View accessible accessibilityLabel={`${dateLabel(dateKey)}, ${weekdayShort(dateKey)}: ${label}`} style={[styles.dateRow, !first && styles.dateRule]}>
      <View style={styles.numeral}>
        <AppText font="ne" weight="semibold" size={24} lineHeight={28} color={colors.paperInk}>
          {toNepaliDigits(fromKey(dateKey).day)}
        </AppText>
        <Tika size={6} style={styles.tika} />
      </View>
      <View style={styles.flex}>
        <AppText size={14.5} weight="semibold" color={colors.paperInk}>
          {dateLabel(dateKey)}
        </AppText>
        <AppText size={12.5} color={colors.paperMuted}>
          {`${weekdayShort(dateKey)} · ${adShort(dateKey)}`}
        </AppText>
      </View>
      <View style={[styles.status, (free || booked) && { backgroundColor: booked ? colors.green : colors.greenBg }]}>
        {status !== 'pending' ? (
          <Icon name={free || booked ? 'tick-02' : 'cancel-01'} size={12} color={booked ? colors.white : free ? colors.green : colors.paperMuted} strokeWidth={2.6} />
        ) : null}
        <AppText size={12.5} lineHeight={16} weight="bold" color={booked ? colors.white : free ? colors.green : colors.paperMuted}>
          {label}
        </AppText>
      </View>
    </View>
  );
}

function VendorNotFound() {
  return (
    <SafeAreaView style={[styles.screen, styles.notFound]}>
      <Mark size={56} />
      <AppText font="display" size={20} lineHeight={25} align="center">
        This vendor isn’t listed
      </AppText>
      <AppText size={15} lineHeight={22} align="center" color={colors.muted}>
        They may have been removed, or the link is wrong.
      </AppText>
      <PrimaryButton label="Back to Home" height={50} onPress={() => goToTab('/')} style={styles.notFoundCta} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  askNote: { marginTop: 10 },
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  scroll: { paddingBottom: 24 },
  film: { position: 'absolute', left: layout.gutter, bottom: 38 },
  photos: {
    position: 'absolute',
    right: 14,
    bottom: 38,
    height: 26,
    paddingHorizontal: 10,
    borderRadius: 13,
    backgroundColor: 'rgba(31, 26, 23, 0.6)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  sheet: { marginTop: -24, paddingHorizontal: layout.gutter, paddingTop: 22, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.white },
  name: { marginTop: 2, letterSpacing: -0.28 },
  badges: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badge: { height: 28, paddingHorizontal: 10, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 5 },
  badgeGreen: { backgroundColor: colors.greenBg },
  badgeLokta: { backgroundColor: colors.lokta },
  badgeGold: { backgroundColor: colors.tint },
  estimateValue: { flexShrink: 1, textAlign: 'right' },
  pkgList: { gap: 10 },
  pkg: { padding: 16, borderWidth: 1.5, borderColor: 'transparent', borderRadius: radius.lg, backgroundColor: colors.white, gap: 6, ...shadow.card },
  pkgOn: { borderColor: colors.sindoor },
  pkgHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 2 },
  pkgNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  popular: { height: 20, paddingHorizontal: 8, borderRadius: 10, backgroundColor: colors.tint, justifyContent: 'center' },
  includes: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.sindoor, backgroundColor: colors.sindoor },
  estimate: { marginTop: 10, minHeight: 48, paddingHorizontal: 16, borderRadius: radius.md, backgroundColor: colors.lokta, flexDirection: 'row', alignItems: 'center', gap: 12 },
  prices: { marginTop: 18, paddingHorizontal: 16, borderRadius: radius.lg, backgroundColor: colors.lokta },
  price: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  priceRule: { borderTopWidth: 1, borderTopColor: colors.lineWarm },
  section: { marginTop: 28, marginBottom: 10 },
  paper: { paddingTop: 10, paddingBottom: 10 },
  dateRow: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 14 },
  dateRule: { borderTopWidth: 1, borderTopColor: 'rgba(201, 180, 143, 0.5)' },
  numeral: { width: 36 },
  tika: { position: 'absolute', top: 2, right: 2 },
  status: { height: 26, paddingHorizontal: 10, borderRadius: 13, flexDirection: 'row', alignItems: 'center', gap: 4 },
  addDates: { minHeight: 52, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: colors.lokta, flexDirection: 'row', alignItems: 'center' },
  about: { color: colors.ink },
  // Clear of the back button on the left and share and heart on the right.
  solidBar: { position: 'absolute', top: 0, left: 0, right: 0, paddingLeft: 70, paddingRight: 120, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line, justifyContent: 'center' },
  solidName: { textAlign: 'left' },
  topBar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bottomBar: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: layout.gutter,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.white,
  },
  green: { backgroundColor: colors.green },
  notFound: { alignItems: 'center', justifyContent: 'center', gap: 10, padding: layout.gutter },
  notFoundCta: { alignSelf: 'stretch', marginTop: 8 },
  reviews: { marginTop: 4, gap: 10 },
});
