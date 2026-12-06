import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop, SvgXml } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { DEMO_CAPTIONS, DEMO_PHOTOS, demoFocus, type DemoPhoto, photoSuits, VENDOR_DEMO_PHOTOS } from '@/data/demo-photos';
import { activeKind, askLine, fromLabel, getCategory, joined, type Availability, type PhotoKey, type Vendor } from '@/data/vendors';
import { usePlace } from '@/lib/place';
import { availabilityFor, availabilitySentence } from '@/lib/availability';
import { fromKey, toNepaliDigits, type DateKey, adChipLabel } from '@/lib/bs-calendar';
import { DEMO } from '@/lib/mode';
import { needPlan, usePlanning } from '@/lib/gate';
import { usePlanner } from '@/store/planner';
import { PHOTO_BOKEH, PHOTO_COURTYARD, PHOTO_HALL, PHOTO_LAKE, PHOTO_LAWN, PHOTO_PALACE, PHOTO_STUDIO } from '@/theme/art';
import { colors, festive, radius, shadow } from '@/theme/tokens';

export const PHOTO_ART: Record<PhotoKey, string> = { lawn: PHOTO_LAWN, bokeh: PHOTO_BOKEH, palace: PHOTO_PALACE, courtyard: PHOTO_COURTYARD, lake: PHOTO_LAKE, hall: PHOTO_HALL, studio: PHOTO_STUDIO };

/** An illustrated placeholder photo as SVG markup, filling its box. */
export const photoXml = (key: PhotoKey) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 236 150" preserveAspectRatio="xMidYMid slice">${PHOTO_ART[key]}</svg>`;

/** SAMPLE ONLY — what each illustrated photo shows, until vendors upload their own. */
const CAPTIONS: Record<PhotoKey, string> = {
  lawn: 'The lawn at golden hour',
  bokeh: 'The covered hall, set for 300',
  palace: 'The party palace, lit for the reception',
  courtyard: 'A Newari courtyard ceremony',
  lake: 'Phewa lake at first light',
  hall: 'The ballroom, dressed for the reception',
  studio: 'The bridal room',
};

export type GalleryPhoto = { key: string; caption: string; uri?: string; source?: number; art?: PhotoKey };

/**
 * SAMPLE ONLY: a sample vendor's stock photos, in demo builds or on the samples seeded into the
 * database. Never for a real vendor, and never over photos a vendor uploaded.
 */
const demoPhotosOf = (vendor: Vendor) => {
  // Never for a listing nobody has claimed: a borrowed photo on a business that hasn't agreed to
  // anything would be us putting words in their mouth.
  if (!joined(vendor)) return undefined;
  const key = vendor.sampleOf ?? (DEMO ? vendor.id : undefined);
  const list = key && !vendor.photoUrls?.length ? VENDOR_DEMO_PHOTOS[key] : undefined;
  if (!list) return undefined;
  // Their work for this kind of day comes first: a pasni page leads with a photographer's puja,
  // not their brides. The rest of their portfolio is still there, after it.
  const kind = activeKind();
  if (!kind || kind === 'wedding') return list;
  return [...list.filter((p) => photoSuits(p, kind)), ...list.filter((p) => !photoSuits(p, kind))];
};

/**
 * A photo of this vendor that can stand for the ceremony being planned, for a poster. Their own
 * upload when they have one; in demo, the first of their photos that suits; otherwise none, and the
 * poster shows what they do instead of someone else's wedding.
 */
export function posterPhotoOf(vendor: Vendor, kind: string): { uri: string } | DemoPhoto | undefined {
  if (vendor.photoUrls?.[0]) return { uri: vendor.photoUrls[0] };
  if (!joined(vendor)) return undefined;
  const key = vendor.sampleOf ?? (DEMO ? vendor.id : undefined);
  return key ? VENDOR_DEMO_PHOTOS[key]?.find((p) => photoSuits(p, kind)) : undefined;
}

/** Whether a vendor has a picture to show, rather than their kind of work drawn on a plain ground. */
export const hasPhoto = (vendor: Vendor) => !!vendor.photoUrls?.[0] || !!demoPhotosOf(vendor) || (joined(vendor) && typeof vendor.photo === 'string');

/**
 * A vendor's photos: the ones they uploaded, cover first. Without uploads, demo mode borrows the
 * whole illustrated set so the gallery has something to page through; a real vendor shows only
 * their own placeholder, because the others aren't theirs.
 */
export function galleryFor(vendor: Vendor): GalleryPhoto[] {
  if (vendor.photoUrls?.length) return vendor.photoUrls.map((uri, i) => ({ key: uri, uri, caption: i === 0 ? vendor.name : `${vendor.name} · ${i + 1}` }));
  // An unclaimed listing shows only what they have uploaded, which is nothing: no illustration
  // stands in for a business that hasn't said a word to us.
  if (!joined(vendor)) return [];
  const demo = demoPhotosOf(vendor);
  if (demo) return demo.map((k) => ({ key: k, source: DEMO_PHOTOS[k], caption: DEMO_CAPTIONS[k] }));
  const own = typeof vendor.photo === 'string' ? vendor.photo : null;
  if (!DEMO) return own ? [{ key: own, art: own, caption: CAPTIONS[own] }] : [];
  const keys = (own ? [own] : []).concat((Object.keys(PHOTO_ART) as PhotoKey[]).filter((k) => k !== own));
  return keys.map((key) => ({ key, art: key, caption: CAPTIONS[key] }));
}

export const openVendor = (id: string) => router.push({ pathname: '/vendor/[id]', params: { id } });

/** The vendor's cover photo, or a placeholder until they upload one. */
export function VendorPhoto({ vendor, height, rounded = radius.lg, style }: { vendor: Vendor; height: number; rounded?: number; style?: StyleProp<ViewStyle> }) {
  const p = vendor.photo;
  const real = typeof p === 'string' && joined(vendor);
  const cover = vendor.photoUrls?.[0];
  const demo = demoPhotosOf(vendor)?.[0];
  return (
    <View style={[{ height, borderRadius: rounded, overflow: 'hidden', backgroundColor: real || cover || demo ? '#EAC193' : colors.fill }, style]}>
      {cover ? (
        <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessible={false} />
      ) : demo ? (
        <Image source={DEMO_PHOTOS[demo]} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={demoFocus(demo)} accessible={false} />
      ) : real ? (
        <SvgXml
          xml={photoXml(p)}
          width="100%"
          height="100%"
        />
      ) : (
        <View style={styles.photoIcon}>
          <Icon name={getCategory(vendor.category).icon} size={Math.min(52, Math.round(height * 0.34))} color={colors.sindoor} strokeWidth={1.4} />
        </View>
      )}
    </View>
  );
}

export function VerifiedBadge({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.verified, style]}>
      <Icon name="checkmark-badge-01" size={15} color={colors.green} strokeWidth={1.8} />
      <AppText size={11.5} lineHeight={14} weight="bold" color={colors.green}>
        Verified
      </AppText>
    </View>
  );
}

/**
 * A business we listed ourselves that hasn't signed up. Said plainly, in place of the verified
 * badge: nobody has agreed to anything here, so nothing on the card may suggest they have.
 */
export function NotJoinedChip({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.notJoined, style]}>
      <Icon name="information-circle" size={14} color={colors.muted} strokeWidth={1.8} />
      <AppText size={11.5} lineHeight={14} weight="bold" color={colors.muted}>
        Not on Sayapatri yet
      </AppText>
    </View>
  );
}

export function FilmBadge({ length, style }: { length: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.film, style]}>
      <Svg width={10} height={10} viewBox="0 0 24 24">
        <Path d="M7 4.5v15l13-7.5z" fill={colors.white} />
      </Svg>
      <AppText size={11.5} lineHeight={14} weight="semibold" color={colors.white}>
        {`Wedding film · ${length}`}
      </AppText>
    </View>
  );
}

/** White circle with a heart; filled sindoor when shortlisted. */
export function HeartButton({ vendor, style }: { vendor: Vendor; style?: StyleProp<ViewStyle> }) {
  const planning = usePlanning();
  const on = usePlanner((s) => planning && s.shortlist.includes(vendor.id));
  const toggle = usePlanner((s) => s.toggleShortlist);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={on ? `Remove ${vendor.name} from shortlist` : `Add ${vendor.name} to shortlist`}
      aria-selected={on}
      onPress={() => needPlan({ do: 'save', vendorId: vendor.id, name: vendor.name }) && toggle(vendor.id)}
      style={[styles.heartHit, style]}>
      <View style={styles.heart}>
        <HeartIcon on={on} size={18} />
      </View>
    </Pressable>
  );
}

export function HeartIcon({ on, size = 18, color = colors.ink }: { on: boolean; size?: number; color?: string }) {
  return on ? (
    <Icon name="favourite" size={size} color={colors.sindoor} fill={colors.sindoor} strokeWidth={1.8} />
  ) : (
    <Icon name="favourite" size={size} color={color} strokeWidth={1.8} />
  );
}

/** One lagan date against a vendor: green with a tick when free, struck through when booked. */
export function DatePill({ dateKey, status, ad }: { dateKey: DateKey; status: Availability; ad?: boolean }) {
  const day = ad ? adChipLabel(dateKey) : fromKey(dateKey).day;
  const free = status === 'free';
  return (
    <View style={[styles.pill, { backgroundColor: free ? colors.greenBg : colors.bookedBg }]}>
      <AppText
        size={12}
        lineHeight={15}
        weight="bold"
        color={free ? colors.green : colors.muted}
        style={status === 'booked' && styles.struck}>
        {day}
      </AppText>
      {status === 'pending' ? (
        <AppText size={12} lineHeight={15} weight="bold" color={colors.muted}>
          ?
        </AppText>
      ) : (
        <Icon name={free ? 'tick-02' : 'cancel-01'} size={free ? 12 : 11} color={free ? colors.green : colors.muted} strokeWidth={2.6} />
      )}
    </View>
  );
}

export function DatePills({ vendor, dates }: { vendor: Vendor; dates: DateKey[] }) {
  // A celebration abroad has one date of its own, said the way it's written there ("Jan 9").
  const ad = !usePlace().usesLagan;
  return (
    <View style={styles.pills} accessible accessibilityLabel={availabilitySentence(vendor, dates)}>
      {dates.map((k) => (
        <DatePill key={k} dateKey={k} status={availabilityFor(vendor, k)} ad={ad} />
      ))}
    </View>
  );
}

const meta = (v: Vendor) => `${getCategory(v.category).short} · ${v.area}${v.shipsAbroad ? ' · ships abroad' : v.reach === 'abroad' && v.country ? ' · travels to Nepal' : ''}`;

/** Home carousel card: photo, verified, name, price upfront, and each lagan date. */
export function VendorCard({ vendor, dates, width = 236 }: { vendor: Vendor; dates: DateKey[]; width?: number }) {
  // A listing nobody has claimed has no price and no calendar, and saying either would be a
  // promise the business never made. The ask line takes their place.
  const here = joined(vendor);
  const mine = usePlanner((s) => s.asked[vendor.id]);
  const line = here ? fromLabel(vendor) : askLine(vendor, mine);
  return (
    <View style={{ width }}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${vendor.name}, ${meta(vendor)}, ${here ? line : `not on Sayapatri yet. ${line}`}`}
        onPress={() => openVendor(vendor.id)}
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
        <View>
          <VendorPhoto vendor={vendor} height={150} />
          {here ? <VerifiedBadge style={styles.verifiedPos} /> : <NotJoinedChip style={styles.verifiedPos} />}
          {vendor.film ? <FilmBadge length={vendor.film} style={styles.filmPos} /> : null}
        </View>
        <View style={styles.cardText}>
          <AppText size={16} weight="bold" numberOfLines={1}>
            {vendor.name}
          </AppText>
          <AppText size={13} color={colors.muted}>
            {meta(vendor)}
          </AppText>
          <AppText size={13.5} weight="bold" color={here ? undefined : colors.sindoor}>
            {line}
          </AppText>
        </View>
        {here ? <DatePills vendor={vendor} dates={dates} /> : null}
      </Pressable>
      <HeartButton vendor={vendor} style={styles.heartPos} />
    </View>
  );
}

/** List row for browse and shortlist. */
export function VendorRow({ vendor, dates }: { vendor: Vendor; dates: DateKey[] }) {
  const here = joined(vendor);
  const mine = usePlanner((s) => s.asked[vendor.id]);
  const line = here ? fromLabel(vendor) : askLine(vendor, mine);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${vendor.name}, ${meta(vendor)}, ${here ? line : `not on Sayapatri yet. ${line}`}`}
      onPress={() => openVendor(vendor.id)}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.lokta }]}>
      <VendorPhoto vendor={vendor} height={92} rounded={14} style={styles.rowPhoto} />
      <View style={styles.rowText}>
        <View style={styles.rowVerified}>
          <Icon name={here ? 'checkmark-badge-01' : 'information-circle'} size={13} color={here ? colors.green : colors.muted} strokeWidth={1.8} />
          <AppText size={11.5} lineHeight={14} weight="bold" color={here ? colors.green : colors.muted}>
            {here ? 'Verified' : 'Not on Sayapatri yet'}
          </AppText>
        </View>
        <AppText size={15.5} weight="bold" numberOfLines={1}>
          {vendor.name}
        </AppText>
        <AppText size={13} color={colors.muted}>
          {meta(vendor)}
        </AppText>
        <AppText size={13.5} weight="bold" color={here ? undefined : colors.sindoor}>
          {line}
        </AppText>
        {here && dates.length ? <DatePills vendor={vendor} dates={dates} /> : null}
      </View>
      <HeartButton vendor={vendor} style={styles.rowHeart} />
    </Pressable>
  );
}

/**
 * A full-width poster for one of the best-rated vendors: their photo, a dark fade at the foot,
 * the rank in Nepali digits, and what couples rated them.
 */
export function LovedPoster({ vendor, rank, width }: { vendor: Vendor; rank: number; width: number }) {
  const cat = getCategory(vendor.category);
  const height = Math.round(width * 0.5);
  const rating = (vendor.rating ?? 0).toFixed(1);
  const kind = usePlanner((s) => s.kind);
  const photo = posterPhotoOf(vendor, kind);
  const pictured = hasPhoto(vendor);
  // Measured as zero for a moment while a web page first lays out.
  if (width <= 0) return null;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Number ${rank}: ${vendor.name}, ${cat.label}, rated ${rating} from ${vendor.reviewCount} reviews`}
      onPress={() => openVendor(vendor.id)}
      style={({ pressed }) => [styles.poster, { width, height }, pressed && { opacity: 0.9 }]}>
      {photo && typeof photo === 'object' ? (
        <Image source={photo} style={{ width: '100%', height }} contentFit="cover" transition={150} accessible={false} />
      ) : photo ? (
        <Image source={DEMO_PHOTOS[photo]} style={{ width: '100%', height }} contentFit="cover" contentPosition={demoFocus(photo)} accessible={false} />
      ) : pictured ? (
        <VendorPhoto vendor={vendor} height={height} rounded={0} />
      ) : (
        // No photo yet: maroon, with what they do drawn large in marigold.
        <View style={[styles.posterBlank, { height }]}>
          <Icon name={cat.icon} size={Math.round(height * 0.34)} color={festive.marigold} strokeWidth={1.2} />
        </View>
      )}
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={`fade-${vendor.id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.25" stopColor="#2A1610" stopOpacity="0" />
            <Stop offset="1" stopColor="#2A1610" stopOpacity="0.88" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={width} height={height} fill={`url(#fade-${vendor.id})`} />
      </Svg>
      <View style={styles.posterRank}>
        <AppText font="ne" weight="semibold" size={19} lineHeight={23} color={festive.maroon}>
          {toNepaliDigits(rank)}
        </AppText>
      </View>
      <View style={styles.posterText}>
        <AppText size={11} lineHeight={14} weight="bold" color={festive.marigold} style={styles.posterEyebrow}>
          {cat.label.toUpperCase()}
        </AppText>
        <AppText size={19} lineHeight={24} weight="bold" color={festive.onMaroon} numberOfLines={1}>
          {vendor.name}
        </AppText>
        <AppText size={13.5} lineHeight={18} weight="semibold" color={festive.onMaroon}>
          {`★ ${rating} · ${vendor.reviewCount} reviews from families`}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  poster: { borderRadius: 20, overflow: 'hidden', backgroundColor: festive.maroon },
  posterBlank: { backgroundColor: festive.maroon, alignItems: 'center', justifyContent: 'center' },
  posterRank: { position: 'absolute', top: 12, left: 12, width: 34, height: 34, borderRadius: 17, backgroundColor: festive.onMaroon, alignItems: 'center', justifyContent: 'center' },
  posterText: { position: 'absolute', left: 16, right: 16, bottom: 14 },
  posterEyebrow: { letterSpacing: 1.2 },
  photoIcon: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  verified: {
    height: 24,
    paddingLeft: 6,
    paddingRight: 9,
    borderRadius: 12,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  verifiedPos: { position: 'absolute', left: 10, top: 10 },
  film: {
    height: 24,
    paddingLeft: 7,
    paddingRight: 9,
    borderRadius: 12,
    backgroundColor: 'rgba(31, 26, 23, 0.6)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  filmPos: { position: 'absolute', left: 10, bottom: 10 },
  heartHit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heart: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', ...shadow.float },
  heartPos: { position: 'absolute', top: 3, right: 3 },
  pills: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  pill: { height: 24, paddingHorizontal: 8, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 3 },
  struck: { textDecorationLine: 'line-through' },
  card: { gap: 10 },
  cardText: { gap: 2 },
  row: { flexDirection: 'row', gap: 14, paddingVertical: 14, paddingHorizontal: 20 },
  rowPhoto: { width: 104 },
  rowText: { flex: 1, gap: 3, paddingRight: 28 },
  rowHeart: { position: 'absolute', right: 8, top: 4 },
  rowVerified: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  notJoined: {
    height: 24,
    paddingLeft: 6,
    paddingRight: 9,
    borderRadius: 12,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
