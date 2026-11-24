import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Circle, Defs, LinearGradient, Polygon, Rect, Stop } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { hasPhoto, openVendor, VendorPhoto } from '@/components/vendors';
import { DEMO_PHOTOS, demoFocus, type DemoPhoto } from '@/data/demo-photos';
import { endsLabel, offerPrice, offerTag, type Collection, type OfferPick, type PackagePick, type Story } from '@/data/discover';
import { fromLabel, getCategory, vendorCurrency, type Category, type Package, type Vendor } from '@/data/vendors';
import { formatMoney, plural } from '@/lib/format';
import { toNepaliDigits } from '@/lib/bs-calendar';
import { colors, festive, layout, shadow } from '@/theme/tokens';

/** A section title with an optional line under it and a See all. */
export function SectionHead({ title, sub, onSeeAll, seeAll = 'See all' }: { title: string; sub?: string; onSeeAll?: () => void; seeAll?: string }) {
  return (
    <View style={styles.head}>
      <View style={styles.flex}>
        <AppText size={20} lineHeight={26} weight="semibold" color={festive.heading} accessibilityRole="header">
          {title}
        </AppText>
        {sub ? (
          <AppText size={14} lineHeight={19} color={colors.muted}>
            {sub}
          </AppText>
        ) : null}
      </View>
      {onSeeAll ? (
        <Pressable accessibilityRole="link" onPress={onSeeAll} hitSlop={12} style={styles.seeAll}>
          <AppText size={14} weight="semibold" color={festive.maroon}>
            {seeAll}
          </AppText>
          <Icon name="arrow-right-01" size={16} color={festive.maroon} strokeWidth={2} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** A woven trim of dhaka diamonds: marigold, with a pale dot between each. */
export function DhakaBand({ width, height = 12, color = festive.marigold, dot = festive.petal }: { width: number; height?: number; color?: string; dot?: string }) {
  const step = height * 1.25;
  const n = Math.ceil(width / step) + 1;
  const h = height / 2;
  return (
    <Svg width={width} height={height} accessible={false}>
      {Array.from({ length: n }, (_, i) => {
        const x = i * step + h;
        return <Polygon key={`d${i}`} points={`${x},0 ${x + h},${h} ${x},${height} ${x - h},${h}`} fill={color} />;
      })}
      {Array.from({ length: n }, (_, i) => (
        <Circle key={`c${i}`} cx={i * step + h + step / 2} cy={h} r={height * 0.12} fill={dot} />
      ))}
    </Svg>
  );
}

/** A fade from clear to a colour, top to bottom. */
function Fade({ id, width, height, color = '#2A1610', from = 0.3, to = 0.9 }: { id: string; width: number; height: number; color?: string; from?: number; to?: number }) {
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset={from} stopColor={color} stopOpacity="0" />
          <Stop offset={(from + 1) / 2} stopColor={color} stopOpacity={to * 0.55} />
          <Stop offset="1" stopColor={color} stopOpacity={to} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width={width} height={height} fill={`url(#${id})`} />
    </Svg>
  );
}

/** Poster art: an editorial photo, the vendor's photo, or maroon with what they do drawn in marigold. */
function Art({ art, vendor, height }: { art?: DemoPhoto; vendor?: Vendor; height: number }) {
  if (art) return <Image source={DEMO_PHOTOS[art]} style={{ width: '100%', height }} contentFit="cover" contentPosition={demoFocus(art)} accessible={false} />;
  if (vendor && hasPhoto(vendor)) return <VendorPhoto vendor={vendor} height={height} rounded={0} />;
  const icon = vendor ? getCategory(vendor.category).icon : 'sparkles';
  return (
    <View style={[styles.blank, { height }]}>
      <Icon name={icon} size={Math.round(height * 0.38)} color={festive.marigold} strokeWidth={1.2} />
    </View>
  );
}

function Dots({ count, at }: { count: number; at: number }) {
  return (
    <View style={styles.dots} accessible={false}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.dot, i === at && styles.dotOn]} />
      ))}
    </View>
  );
}

/** "Rs 1,800 → Rs 1,620 a plate": the old price struck through, the offer price in maroon. */
function WasNow({ was, now, currency, unit, size = 15 }: { was: number; now: number; currency: string; unit?: string; size?: number }) {
  return (
    <View style={styles.wasNow}>
      <AppText size={size - 2} color={colors.muted} style={styles.struck}>
        {formatMoney(was, currency)}
      </AppText>
      <AppText size={size} weight="bold" color={festive.maroon}>
        {formatMoney(now, currency)}
      </AppText>
      {unit ? (
        <AppText size={size - 2} color={colors.muted}>
          {unit}
        </AppText>
      ) : null}
    </View>
  );
}

const unitOf = (pkg?: Package) => (pkg?.unit === 'plate' ? 'a plate' : pkg?.unit === 'piece' ? 'each' : undefined);

/**
 * Editorial picks, one per swipe: the art above, fading into a maroon base with a dhaka trim,
 * where the words sit on solid colour so they always read.
 */
export function HeroCarousel({ items, width, onOpen }: { items: Collection[]; width: number; onOpen: (c: Collection) => void }) {
  const [at, setAt] = useState(0);
  const height = Math.round(width * 1.06);
  const artH = Math.round(height * 0.44);
  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={width + 12}
        decelerationRate="fast"
        disableIntervalMomentum
        onScroll={(e) => setAt(Math.round(e.nativeEvent.contentOffset.x / (width + 12)))}
        scrollEventThrottle={32}
        style={styles.bleed}
        contentContainerStyle={styles.rowGap}>
        {items.map((c) => (
          <Pressable
            key={c.id}
            accessibilityRole="link"
            accessibilityLabel={`${c.eyebrow}: ${c.title.replace('\n', ' ')}. ${c.sub}`}
            onPress={() => onOpen(c)}
            style={({ pressed }) => [styles.hero, { width, height }, pressed && styles.pressed]}>
            <View style={{ height: artH }}>
              <Art art={c.art} height={artH} />
              <Fade id={`hero-${c.id}`} width={width} height={artH} color={festive.maroon} from={0.45} to={1} />
              <View style={styles.heroEyebrow}>
                <View style={styles.tika} />
                <AppText size={12} lineHeight={15} weight="bold" color={festive.maroon}>
                  {c.eyebrow}
                </AppText>
              </View>
            </View>
            <DhakaBand width={width} height={10} />
            <View style={styles.heroBase}>
              <AppText size={25} lineHeight={30} weight="bold" color={festive.onMaroon} style={styles.tight}>
                {c.title}
              </AppText>
              <AppText size={14} lineHeight={19} color="rgba(255,246,232,0.82)" numberOfLines={2} style={styles.heroSub}>
                {c.sub}
              </AppText>
              <View style={styles.heroCta}>
                <AppText size={14} weight="bold" color={festive.maroon}>
                  {c.cta}
                </AppText>
                <Icon name="arrow-right-01" size={16} color={festive.maroon} strokeWidth={2.2} />
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>
      {items.length > 1 ? <Dots count={items.length} at={at} /> : null}
    </View>
  );
}

/** Names short enough for a bubble. */
const BUBBLE_NAME: Partial<Record<string, string>> = { photo: 'Photo', band: 'Baja', venue: 'Venues' };

/** Round category shortcuts; a small sindoor badge marks the kinds with offers on. */
export function CategoryBubbles({ items }: { items: { category: Category; offer: boolean }[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.bubbles}>
      {items.map(({ category: c, offer }) => (
        <Pressable
          key={c.id}
          accessibilityRole="link"
          accessibilityLabel={`${c.label}${offer ? ', offers on' : ''}`}
          onPress={() => router.push({ pathname: '/browse', params: { category: c.id } })}
          style={styles.bubble}>
          {({ pressed }) => (
            <>
              <View style={[styles.bubbleWell, pressed && styles.pressedIn]}>
                <Icon name={c.icon} size={26} color={colors.sindoor} strokeWidth={1.6} />
              </View>
              {offer ? (
                <View style={styles.bubbleTag}>
                  <AppText size={11} lineHeight={13} weight="bold" color={colors.white}>
                    %
                  </AppText>
                </View>
              ) : null}
              <AppText size={12.5} lineHeight={16} weight="medium" align="center" color={festive.heading} numberOfLines={1}>
                {BUBBLE_NAME[c.id] ?? c.short}
              </AppText>
            </>
          )}
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** One offer: the vendor's art with the deal on a sindoor tag, then who, the price it makes, and until when. */
export function OfferCard({ pick, dates }: { pick: OfferPick; dates: number }) {
  const { offer, vendor, pkg, free } = pick;
  const price = offerPrice(offer, pkg);
  const tag = offerTag(offer, vendor);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${tag} from ${vendor.name}: ${offer.what}. ${endsLabel(offer.endsOn)}.`}
      onPress={() => router.push({ pathname: '/vendor/[id]', params: pkg ? { id: vendor.id, pkg: pkg.id } : { id: vendor.id } })}
      style={({ pressed }) => [styles.offer, pressed && styles.pressed]}>
      <View style={styles.offerArt}>
        <Art vendor={vendor} height={132} />
        <View style={styles.offerTag}>
          <View style={[styles.tika, { backgroundColor: festive.marigold }]} />
          <AppText size={17} lineHeight={21} weight="bold" color={colors.white}>
            {tag}
          </AppText>
        </View>
      </View>
      <View style={styles.offerBody}>
        <AppText size={11} lineHeight={14} weight="bold" color={festive.gold} style={styles.caps} numberOfLines={1}>
          {(pkg ? `${getCategory(vendor.category).short} · ${pkg.name}` : getCategory(vendor.category).short).toUpperCase()}
        </AppText>
        <AppText size={16} lineHeight={21} weight="bold" numberOfLines={1}>
          {vendor.name}
        </AppText>
        <AppText size={13.5} lineHeight={18} color={festive.soft} numberOfLines={2} style={styles.offerWhat}>
          {offer.what}
        </AppText>
        {price ? (
          <WasNow was={price.was} now={price.now} currency={vendorCurrency(vendor)} unit={unitOf(pkg)} />
        ) : (
          <AppText size={13} lineHeight={20} color={colors.muted} style={styles.priceLine} numberOfLines={1}>
            {pkg ? `With ${pkg.name}, ${fromLabel(vendor).replace('From ', 'from ')}` : fromLabel(vendor)}
          </AppText>
        )}
        <View style={styles.offerFoot}>
          <AppText size={12.5} weight="semibold" color={colors.muted}>
            {endsLabel(offer.endsOn)}
          </AppText>
          {dates ? (
            <View style={styles.freePill}>
              <AppText size={12} lineHeight={15} weight="bold" color={colors.green}>
                {free === dates ? `Free on all ${dates}` : `Free on ${free} of ${dates}`}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

/** A package as a ticket: what it is, what's in it, the price (and the offer's), and who. */
export function PackageCard({ pick, guests }: { pick: PackagePick; guests: number }) {
  const { vendor, pkg, total, offer } = pick;
  const cur = vendorCurrency(vendor);
  const price = offer ? offerPrice(offer, pkg) : undefined;
  const each = unitOf(pkg);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${pkg.name} from ${vendor.name}, ${formatMoney(price?.now ?? pkg.price, cur)}${each ? ` ${each}` : ''}`}
      onPress={() => router.push({ pathname: '/vendor/[id]', params: { id: vendor.id, pkg: pkg.id } })}
      style={({ pressed }) => [styles.pkg, pressed && styles.pressedIn]}>
      <View style={styles.pkgTop}>
        <AppText size={11} lineHeight={14} weight="bold" color={festive.gold} style={styles.caps}>
          {getCategory(vendor.category).short.toUpperCase()}
        </AppText>
        {offer ? (
          <View style={styles.pkgOffer}>
            <AppText size={11} lineHeight={14} weight="bold" color={colors.white}>
              {offerTag(offer, vendor)}
            </AppText>
          </View>
        ) : pkg.popular ? (
          <View style={styles.popular}>
            <AppText size={11} lineHeight={14} weight="bold" color={festive.maroon}>
              Most booked
            </AppText>
          </View>
        ) : null}
      </View>
      <AppText size={19} lineHeight={24} weight="bold" numberOfLines={1} style={styles.pkgName}>
        {pkg.name}
      </AppText>
      <View style={styles.pkgIncludes}>
        {pkg.includes.slice(0, offer?.kind === 'extra' ? 2 : 3).map((line) => (
          <View key={line} style={styles.include}>
            <Icon name="tick-02" size={14} color={colors.green} strokeWidth={2.4} />
            <AppText size={13} lineHeight={17} color={festive.soft} numberOfLines={1} style={styles.flex}>
              {line}
            </AppText>
          </View>
        ))}
        {offer?.kind === 'extra' ? (
          <View style={styles.include}>
            <Icon name="sparkles" size={14} color={colors.sindoor} strokeWidth={2} />
            <AppText size={13} lineHeight={17} weight="semibold" color={colors.sindoor} numberOfLines={1} style={styles.flex}>
              {offer.what.replace(/, free with .*/, ', free')}
            </AppText>
          </View>
        ) : null}
      </View>
      <View style={styles.perforation} />
      <View style={styles.pkgPrice}>
        {price ? (
          <WasNow was={price.was} now={price.now} currency={cur} unit={each} size={19} />
        ) : (
          <>
            <AppText size={20} lineHeight={25} weight="bold" color={festive.maroon}>
              {formatMoney(pkg.price, cur)}
            </AppText>
            {each ? (
              <AppText size={13} color={colors.muted}>
                {` ${each}`}
              </AppText>
            ) : null}
          </>
        )}
      </View>
      {pkg.unit !== 'event' ? (
        <AppText size={12.5} lineHeight={16} color={colors.muted} numberOfLines={1}>
          {`About ${formatMoney(price && pkg.unit === 'plate' ? price.now * guests : total, cur)} for ${guests} guests`}
        </AppText>
      ) : null}
      <View style={styles.pkgWho}>
        <View style={styles.pkgThumb}>
          <Art vendor={vendor} height={24} />
        </View>
        <AppText size={13} lineHeight={17} weight="semibold" color={festive.soft} numberOfLines={1} style={styles.flex}>
          {vendor.name}
        </AppText>
      </View>
    </Pressable>
  );
}

/** One kind in a maroon panel: a headline and its best three, in rows. */
export function Spotlight({ category, title, sub, vendors, total, width }: { category: Category; title: string; sub: string; vendors: Vendor[]; total: number; width: number }) {
  return (
    <View style={styles.spot}>
      <DhakaBand width={width} height={12} />
      <View style={styles.spotBody}>
        <AppText size={12} lineHeight={15} weight="bold" color={festive.marigold} style={styles.caps}>
          {`SPOTLIGHT · ${category.label.toUpperCase()}`}
        </AppText>
        <AppText size={24} lineHeight={29} weight="bold" color={festive.onMaroon} style={[styles.tight, styles.spotTitle]}>
          {title}
        </AppText>
        <AppText size={14} lineHeight={19} color="rgba(255,246,232,0.78)" style={styles.spotSub}>
          {sub}
        </AppText>
        <View style={styles.spotList}>
          {vendors.map((v, i) => (
            <Pressable
              key={v.id}
              accessibilityRole="link"
              accessibilityLabel={`${v.name}, ${v.area}, ${fromLabel(v)}`}
              onPress={() => openVendor(v.id)}
              style={({ pressed }) => [styles.spotRow, i > 0 && styles.spotRule, pressed && { opacity: 0.8 }]}>
              <View style={styles.spotThumb}>
                <Art vendor={v} height={52} />
              </View>
              <View style={styles.flex}>
                <AppText size={15} lineHeight={20} weight="bold" color={festive.onMaroon} numberOfLines={1}>
                  {v.name}
                </AppText>
                <AppText size={13} lineHeight={17} color="rgba(255,246,232,0.72)" numberOfLines={1}>
                  {`${v.area} · ${fromLabel(v).replace('From ', '')}`}
                </AppText>
              </View>
              {v.film ? (
                <View style={styles.spotFilm}>
                  <AppText size={11.5} lineHeight={14} weight="bold" color={festive.maroon}>
                    {`▶ ${v.film}`}
                  </AppText>
                </View>
              ) : (
                <Icon name="arrow-right-01" size={18} color={festive.onMaroon} strokeWidth={2} />
              )}
            </Pressable>
          ))}
        </View>
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push({ pathname: '/browse', params: { category: category.id } })}
          style={({ pressed }) => [styles.spotCta, pressed && { opacity: 0.85 }]}>
          <AppText size={14.5} weight="bold" color={festive.maroon}>
            {`See all ${total}`}
          </AppText>
          <Icon name="arrow-right-01" size={16} color={festive.maroon} strokeWidth={2.2} />
        </Pressable>
      </View>
    </View>
  );
}

/** A real wedding as a tall poster: the couple, where and when, and how many of our vendors made it. */
export function StoryPoster({ story, count }: { story: Story; count: number }) {
  const W = 168;
  const H = 236;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${story.couple}, ${story.where}, ${story.when}. ${count} vendors from Sayapatri.`}
      onPress={() => router.push({ pathname: '/story/[id]', params: { id: story.id } })}
      style={({ pressed }) => [styles.story, { width: W, height: H }, pressed && styles.pressed]}>
      <Art art={story.art} height={H} />
      <Fade id={`story-${story.id}`} width={W} height={H} from={0.35} to={0.92} />
      <View style={styles.storyCount}>
        <AppText size={11.5} lineHeight={14} weight="bold" color={festive.maroon}>
          {`${count} ${plural(count, 'vendor')}`}
        </AppText>
      </View>
      <View style={styles.storyText}>
        <AppText size={16.5} lineHeight={21} weight="bold" color={festive.onMaroon}>
          {story.couple}
        </AppText>
        <AppText size={12.5} lineHeight={16} color="rgba(255,246,232,0.8)" numberOfLines={1}>
          {`${story.where} · ${story.when}`}
        </AppText>
      </View>
    </Pressable>
  );
}

/** The best-scored few in one kind at a time, picked with chips. */
export function TopRated({ groups }: { groups: { category: Category; vendors: Vendor[] }[] }) {
  const [on, setOn] = useState(groups[0]?.category.id);
  const list = groups.find((g) => g.category.id === on)?.vendors ?? [];
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chips}>
        {groups.map(({ category: c }) => {
          const sel = c.id === on;
          return (
            <Pressable key={c.id} accessibilityRole="tab" accessibilityState={{ selected: sel }} onPress={() => setOn(c.id)} style={[styles.chip, sel && styles.chipOn]}>
              {sel ? <View style={[styles.tika, { backgroundColor: festive.marigold }]} /> : null}
              <AppText size={14} weight={sel ? 'bold' : 'semibold'} color={sel ? colors.white : festive.heading}>
                {c.short}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={styles.topList}>
        {list.map((v, i) => (
          <Pressable
            key={v.id}
            accessibilityRole="link"
            accessibilityLabel={`Number ${i + 1}: ${v.name}${v.rating ? `, rated ${v.rating}` : ''}`}
            onPress={() => openVendor(v.id)}
            style={({ pressed }) => [styles.topRow, i > 0 && styles.topRule, pressed && { backgroundColor: colors.lokta }]}>
            <AppText font="ne" weight="semibold" size={24} lineHeight={28} color={festive.maroon} style={styles.topRank}>
              {toNepaliDigits(i + 1)}
            </AppText>
            <View style={styles.topThumb}>
              <Art vendor={v} height={56} />
            </View>
            <View style={styles.flex}>
              <AppText size={15} lineHeight={20} weight="bold" numberOfLines={1}>
                {v.name}
              </AppText>
              <AppText size={13} lineHeight={17} weight={v.rating ? 'semibold' : 'regular'} color={v.rating ? festive.gold : colors.muted} numberOfLines={1}>
                {v.rating ? `★ ${v.rating.toFixed(1)} · ${v.reviewCount} reviews` : `New on Sayapatri · ${v.area}`}
              </AppText>
              <AppText size={13} lineHeight={17} color={colors.muted} numberOfLines={1}>
                {fromLabel(v)}
              </AppText>
            </View>
            <Icon name="arrow-right-01" size={18} color={colors.muted} strokeWidth={2} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Kinds past the essentials as lifted tiles, two to a row. */
export function BeyondGrid({ items }: { items: { category: Category; count: number }[] }) {
  return (
    <View style={styles.beyond}>
      {items.map(({ category: c, count }) => (
        <Pressable
          key={c.id}
          accessibilityRole="link"
          accessibilityLabel={`${c.label}, ${count} ${plural(count, 'vendor')}`}
          onPress={() => router.push({ pathname: '/browse', params: { category: c.id } })}
          style={styles.beyondCell}>
          {({ pressed }) => (
            <View style={[styles.beyondTile, pressed && styles.pressedIn]}>
              <View style={styles.beyondWell}>
                <Icon name={c.icon} size={24} color={colors.sindoor} strokeWidth={1.5} />
              </View>
              <View style={styles.flex}>
                <AppText size={14.5} lineHeight={18} weight="bold" color={festive.heading} numberOfLines={2}>
                  {c.label}
                </AppText>
                <AppText size={12.5} lineHeight={16} color={colors.muted}>
                  {`${count} ${plural(count, 'vendor')}`}
                </AppText>
              </View>
            </View>
          )}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tight: { letterSpacing: -0.5 },
  caps: { letterSpacing: 1.1 },
  pressed: { opacity: 0.9 },
  pressedIn: { transform: [{ translateY: 1 }], ...shadow.liftPressed },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingTop: 4 },
  bleed: { marginHorizontal: -layout.gutter },
  rowGap: { gap: 12, paddingHorizontal: layout.gutter },
  dots: { marginTop: 12, flexDirection: 'row', justifyContent: 'center', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: festive.border },
  dotOn: { width: 18, backgroundColor: festive.maroon },
  tika: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.sindoor },
  blank: { backgroundColor: festive.maroon, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  struck: { textDecorationLine: 'line-through' },
  wasNow: { marginTop: 8, minHeight: 20, flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' },
  priceLine: { marginTop: 8 },
  hero: { borderRadius: 24, overflow: 'hidden', backgroundColor: festive.maroon },
  heroEyebrow: { position: 'absolute', top: 16, left: 16, height: 28, paddingHorizontal: 12, borderRadius: 14, backgroundColor: festive.onMaroon, flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroBase: { flex: 1, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 18 },
  heroSub: { marginTop: 6 },
  heroCta: { marginTop: 14, alignSelf: 'flex-start', height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: festive.marigold, flexDirection: 'row', alignItems: 'center', gap: 4 },
  bubbles: { gap: 14, paddingHorizontal: layout.gutter, paddingTop: 4, paddingBottom: 6 },
  bubble: { width: 66, alignItems: 'center', gap: 8 },
  bubbleWell: { width: 62, height: 62, borderRadius: 31, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', ...shadow.lift },
  bubbleTag: { position: 'absolute', top: -2, right: 0, width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: festive.bg, backgroundColor: colors.sindoor, alignItems: 'center', justifyContent: 'center' },
  offer: { width: 264, borderRadius: 20, backgroundColor: colors.white, overflow: 'hidden', ...shadow.lift },
  offerArt: { height: 132 },
  offerTag: { position: 'absolute', left: 12, bottom: -14, height: 36, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.sindoor, flexDirection: 'row', alignItems: 'center', gap: 7 },
  offerBody: { paddingTop: 24, paddingHorizontal: 16, paddingBottom: 14 },
  offerWhat: { marginTop: 2, minHeight: 36 },
  offerFoot: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: festive.divider, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  freePill: { height: 24, paddingHorizontal: 9, borderRadius: 12, backgroundColor: colors.greenBg, justifyContent: 'center' },
  pkg: { width: 240, padding: 16, borderRadius: 20, backgroundColor: colors.white, ...shadow.lift },
  pkgTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  popular: { height: 22, paddingHorizontal: 9, borderRadius: 11, backgroundColor: festive.petal, justifyContent: 'center' },
  pkgOffer: { height: 22, paddingHorizontal: 9, borderRadius: 11, backgroundColor: colors.sindoor, justifyContent: 'center' },
  pkgName: { marginTop: 6 },
  pkgIncludes: { marginTop: 8, gap: 5 },
  include: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  perforation: { marginTop: 14, marginHorizontal: -16, height: 0, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: festive.border },
  pkgPrice: { marginTop: 10, flexDirection: 'row', alignItems: 'baseline' },
  pkgWho: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  pkgThumb: { width: 24, height: 24, borderRadius: 12, overflow: 'hidden' },
  spot: { borderRadius: 24, overflow: 'hidden', backgroundColor: festive.maroon },
  spotBody: { padding: 20, paddingTop: 18 },
  spotTitle: { marginTop: 6 },
  spotSub: { marginTop: 4 },
  spotList: { marginTop: 16, borderRadius: 16, backgroundColor: 'rgba(255,246,232,0.08)', paddingHorizontal: 12 },
  spotRow: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12 },
  spotRule: { borderTopWidth: 1, borderTopColor: 'rgba(255,246,232,0.14)' },
  spotThumb: { width: 52, height: 52, borderRadius: 12, overflow: 'hidden' },
  spotFilm: { height: 24, paddingHorizontal: 8, borderRadius: 12, backgroundColor: festive.marigold, justifyContent: 'center' },
  spotCta: { marginTop: 16, height: 46, borderRadius: 23, backgroundColor: festive.onMaroon, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  story: { borderRadius: 20, overflow: 'hidden', backgroundColor: festive.maroon },
  storyCount: { position: 'absolute', top: 12, left: 12, height: 24, paddingHorizontal: 9, borderRadius: 12, backgroundColor: festive.onMaroon, justifyContent: 'center' },
  storyText: { position: 'absolute', left: 14, right: 14, bottom: 14 },
  chips: { gap: 8, paddingHorizontal: layout.gutter },
  chip: { height: 38, paddingHorizontal: 15, borderRadius: 19, backgroundColor: colors.white, borderWidth: 1, borderColor: festive.border, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipOn: { backgroundColor: colors.sindoor, borderColor: colors.sindoor, paddingLeft: 12 },
  topList: { marginTop: 12, borderRadius: 20, backgroundColor: colors.white, overflow: 'hidden', ...shadow.lift },
  topRow: { minHeight: 86, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  topRule: { borderTopWidth: 1, borderTopColor: festive.divider },
  topRank: { width: 22, textAlign: 'center' },
  topThumb: { width: 56, height: 56, borderRadius: 14, overflow: 'hidden' },
  beyond: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  beyondCell: { width: '50%', padding: 6 },
  beyondTile: { minHeight: 76, padding: 12, borderRadius: 18, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 10, ...shadow.lift },
  beyondWell: { width: 44, height: 44, borderRadius: 22, backgroundColor: festive.petal, alignItems: 'center', justifyContent: 'center' },
});
