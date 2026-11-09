import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Chip, PrimaryButton, TextButton } from '@/components/buttons';
import { Tika } from '@/components/decor';
import { SearchBox } from '@/components/fields';
import { Icon } from '@/components/Icon';
import { NeEyebrow } from '@/components/ui';
import { VendorRow } from '@/components/vendors';
import { CATEGORIES, getCategory, useVendors, type CategoryId, type Vendor } from '@/data/vendors';
import { availabilityFor, freeCount } from '@/lib/availability';
import { dateLabel, fromKey, toNepaliDigits, type DateKey } from '@/lib/bs-calendar';
import { goBack, goToTab } from '@/lib/navigation';
import { servingPlace, shippingTo, usePlace } from '@/lib/place';
import { usePlanner } from '@/store/planner';
import { colors, layout } from '@/theme/tokens';

/** Other words couples use for each category. */
const ALSO: Record<CategoryId, string> = {
  venue: 'venue hall banquet party palace lawn garden hotel resort',
  photo: 'photographer photography video videographer film cinematic',
  makeup: 'makeup make-up bridal beauty hair',
  mehendi: 'mehendi mehndi henna',
  catering: 'catering caterer food bhoj feast',
  decor: 'decor decoration flowers mandap',
  pandit: 'pandit priest puja',
  band: 'band panche baja naumati dhime',
  planner: 'planner coordinator organiser organizer',
  astrologer: 'astrologer jyotish kundali chinna saait lagan',
  mandap: 'mandap tent pandal canopy',
  flowers: 'flowers florist garland mala phool',
  bridal_wear: 'bridal wear lehenga saree sari gown choli',
  groom_wear: 'groom daura suruwal suit sherwani topi dhaka',
  jewellery: 'jewellery jewelry gold tilahari pote ring necklace',
  cards: 'cards card invitation nimto printing print',
  video_invites: 'video invite invites e-card digital',
  gifts: 'gifts gift koseli favours favors hamper',
  dj: 'dj sound speakers lights lighting',
  singers: 'singer singers live music dohori ghazal band',
  choreography: 'choreographer choreography sangeet dance dancers',
  emcee: 'emcee mc host anchor presenter',
  sweets: 'cake cakes mithai sweets dessert sel roti',
  photo_booth: 'photo booth photobooth',
  transport: 'car cars doli horse transport limo',
  stays: 'stay stays rooms homestay accommodation guests hotel',
  reels: 'reels reel tiktok creator content',
};

function search(vendors: Vendor[], query: string): Vendor[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return vendors.filter((v) => {
    const c = getCategory(v.category);
    const hay = `${v.name} ${c.label} ${c.ne} ${v.area} ${v.place ?? ''} ${v.kind ?? ''} ${ALSO[v.category]}`.toLowerCase();
    // "photographers" should find "photographer": match on the first five letters of each word.
    return words.every((w) => hay.includes(w.slice(0, 5)));
  });
}

/** Search across every vendor, grouped by category, with your lagan dates one tap away. */
export default function SearchScreen() {
  const all = useVendors();
  const place = usePlace();
  // Who works this celebration's place, plus anyone who posts their work there.
  const vendors = useMemo(() => [...servingPlace(all, place), ...(place.abroad ? shippingTo(all, place) : [])], [all, place]);
  const params = useLocalSearchParams<{ q?: string }>();
  const laganDates = place.dates;
  const setMalaDraft = usePlanner((s) => s.setMalaDraft);
  const [query, setQuery] = useState(params.q ?? '');
  const [date, setDate] = useState<DateKey | null>(null);
  const q = query.trim();
  const found = search(vendors, q).sort((a, b) => freeCount(b, laganDates) - freeCount(a, laganDates));
  const shown = date ? found.filter((v) => availabilityFor(v, date) === 'free') : found;
  const groups = CATEGORIES.map((c) => ({ c, all: found.filter((v) => v.category === c.id), list: shown.filter((v) => v.category === c.id) })).filter((g) => g.list.length);
  const focus = date ?? laganDates[0];

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.top}>
        <SearchBox
          autoFocus={!params.q}
          value={query}
          onChangeText={setQuery}
          placeholder="Search venues, photographers…"
          accessibilityLabel="Search vendors"
          style={styles.flex}
        />
        {query ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} hitSlop={8} style={styles.clear}>
            <Icon name="cancel-01" size={16} color={colors.muted} strokeWidth={2} />
          </Pressable>
        ) : null}
        <TextButton label="Cancel" onPress={() => goBack()} style={styles.cancel} />
      </View>

      {laganDates.length ? (
        <View style={styles.dates}>
          <AppText size={13.5} weight="semibold" color={colors.muted}>
            Free on
          </AppText>
          {laganDates.map((k) => {
            const on = date === k;
            return (
              <Pressable
                key={k}
                accessibilityRole="button"
                accessibilityLabel={`Free on ${dateLabel(k)}`}
                accessibilityState={{ selected: on }}
                onPress={() => setDate(on ? null : k)}
                style={[styles.dateChip, on ? styles.dateOn : styles.dateOff]}>
                <AppText font="ne" weight="semibold" size={17} lineHeight={21}>
                  {toNepaliDigits(fromKey(k).day)}
                </AppText>
                {on ? <Tika size={5} style={styles.dateTika} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {!q ? (
          <View style={styles.pad}>
            <AppText size={14} weight="semibold" color={colors.muted} style={styles.tryLabel}>
              Try
            </AppText>
            <View style={styles.wrap}>
              {CATEGORIES.map((c) => (
                <Chip key={c.id} label={c.label} selected={false} height={38} size={14} onPress={() => setQuery(c.label)} />
              ))}
            </View>
          </View>
        ) : groups.length ? (
          groups.map(({ c, all, list }) => (
            <View key={c.id} style={styles.group}>
              <View style={styles.pad}>
                <NeEyebrow size={15}>{c.ne}</NeEyebrow>
                <AppText size={13} color={colors.muted}>
                  {`${all.length} verified · ${focus ? `${all.filter((v) => availabilityFor(v, focus) === 'free').length} free on ${dateLabel(focus)}` : c.label}`}
                </AppText>
              </View>
              {list.map((v, i) => (
                <View key={v.id}>
                  {i > 0 ? <View style={styles.separator} /> : null}
                  <VendorRow vendor={v} dates={laganDates} />
                </View>
              ))}
            </View>
          ))
        ) : (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Icon name="search-01" size={26} color={colors.sindoor} strokeWidth={1.7} />
            </View>
            <NeEyebrow size={15} style={styles.emptyNe}>
              भेटिएन
            </NeEyebrow>
            <AppText font="display" size={21} lineHeight={26} align="center">
              {found.length ? `No one is free on ${dateLabel(date!)}` : `No one matches “${q}”`}
            </AppText>
            <AppText size={14} lineHeight={20} align="center" color={colors.muted}>
              {found.length ? 'Try another of your dates, or ask Mala to look.' : 'We don’t list them yet. Mala can look further, or try panche baja.'}
            </AppText>
            <PrimaryButton
              label="Ask Mala"
              height={48}
              onPress={() => {
                setMalaDraft(`Find ${q}${date ? ` free on ${dateLabel(date)}` : ''}`);
                goToTab('/mala');
              }}
              style={styles.emptyCta}
            />
            {!found.length ? <TextButton label="Search panche baja" onPress={() => setQuery('panche baja')} /> : <TextButton label="Any of my dates" onPress={() => setDate(null)} />}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.white },
  top: { marginTop: 8, paddingLeft: layout.gutter, paddingRight: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  clear: { position: 'absolute', right: 88, width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  cancel: { paddingHorizontal: 6 },
  dates: { marginTop: 12, paddingHorizontal: layout.gutter, flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateChip: { width: 46, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dateOn: { borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.white },
  dateOff: { backgroundColor: colors.lokta },
  dateTika: { position: 'absolute', top: 7, right: 9 },
  content: { paddingBottom: 32 },
  pad: { paddingHorizontal: layout.gutter },
  tryLabel: { marginTop: 22, marginBottom: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  group: { marginTop: 22 },
  separator: { height: 1, marginHorizontal: layout.gutter, backgroundColor: colors.lineSoft },
  empty: { paddingTop: 56, paddingHorizontal: 36, alignItems: 'center', gap: 6 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.lokta, alignItems: 'center', justifyContent: 'center' },
  emptyNe: { marginTop: 10 },
  emptyCta: { alignSelf: 'stretch', marginTop: 12 },
});
