import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Chip, IconButton, PrimaryButton, SecondaryButton } from '@/components/buttons';
import { Mark } from '@/components/Mark';
import { Sheet, SheetLabel } from '@/components/sheet';
import { BackHeader, TikaChip } from '@/components/ui';
import { VendorCard, VendorRow } from '@/components/vendors';
import { areasOf, CATEGORIES, CATEGORY_GROUPS, countVerified, freshCalendar, getCategory, offers, teamOf, useVendors, VENUE_KINDS, type CategoryId, type Vendor, type VenueKind } from '@/data/vendors';
import { servesEvent, type EventKind } from '@/data/events';
import { TRADE_PHOTO } from '@/data/trade-photos';
import { availabilityFor, freeCount } from '@/lib/availability';
import { page, useWide } from '@/lib/web';
import { adChipLabel, dateLabel, datesSentence, type DateKey } from '@/lib/bs-calendar';
import { plural } from '@/lib/format';
import { bestDate } from '@/lib/mala';
import { goToTab } from '@/lib/navigation';
import { servingPlace, shippingTo, usePlace } from '@/lib/place';
import { colors, layout } from '@/theme/tokens';
import { sawCategory } from '@/store/browsing';
import { getEvent } from '@/data/events';
import { usePlanner } from '@/store/planner';

type Params = { category?: string; group?: string; list?: 'free' | 'ships'; event?: string };

type Guests = 'u300' | '300' | '600';
type Plate = 'u1500' | '1500' | '2500';
type Filters = { date: DateKey | 'any' | null; guests: Guests | null; kinds: VenueKind[]; areas: string[]; plate: Plate | null };
const NO_FILTERS: Filters = { date: null, guests: null, kinds: [], areas: [], plate: null };

const GUESTS: [Guests, string][] = [
  ['u300', 'Up to 300'],
  ['300', '300+'],
  ['600', '600+'],
];
const PLATES: [Plate, string][] = [
  ['u1500', 'Under Rs 1,500'],
  ['1500', 'Rs 1,500–2,500'],
  ['2500', 'Rs 2,500+'],
];

const plateOf = (v: Vendor) => v.prices.find((p) => p.unit === 'plate')?.amount;

function matches(v: Vendor, f: Filters, laganDates: DateKey[]) {
  if (f.date === 'any' && freeCount(v, laganDates) === 0) return false;
  if (f.date && f.date !== 'any' && availabilityFor(v, f.date) !== 'free') return false;
  if (f.guests && v.capacity !== undefined) {
    if (f.guests === 'u300' && v.capacity > 300) return false;
    if (f.guests === '300' && v.capacity < 300) return false;
    if (f.guests === '600' && v.capacity < 600) return false;
  }
  if (f.kinds.length && (!v.kind || !f.kinds.includes(v.kind))) return false;
  if (f.areas.length && !areasOf(v).some((a) => f.areas.includes(a))) return false;
  const plate = plateOf(v);
  if (f.plate && plate !== undefined) {
    if (f.plate === 'u1500' && plate >= 1500) return false;
    if (f.plate === '1500' && (plate < 1500 || plate > 2500)) return false;
    if (f.plate === '2500' && plate <= 2500) return false;
  }
  return true;
}

const activeCount = (f: Filters) => (f.date ? 1 : 0) + (f.guests ? 1 : 0) + f.kinds.length + f.areas.length + (f.plate ? 1 : 0);
const toggleIn = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

/** A category, or everyone free on your dates, as list rows with quick filters and a full filter sheet. */
export default function BrowseScreen() {
  const { category, group, list, event } = useLocalSearchParams<Params>();
  useEffect(() => {
    if (category) sawCategory(category as CategoryId);
  }, [category]);
  // Opened from a ceremony's page: show who works THAT ceremony, not the one being planned.
  const planning = useVendors();
  const everyone = useVendors({ all: true });
  const ALL = event ? everyone.filter((v) => servesEvent(v, event as EventKind)) : planning;
  const place = usePlace();
  const laganDates = place.dates;
  const wide = useWide();
  const city = place.city;
  // Vendors who work this celebration's place; abroad, also those who post their work there.
  const shipped = place.abroad ? shippingTo(ALL, place) : [];
  const VENDORS = list === 'ships' ? shipped : [...servingPlace(ALL, place), ...shipped];
  const label = (k: DateKey) => (place.usesLagan ? dateLabel(k) : adChipLabel(k));
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sheet, setSheet] = useState(false);

  const cat = category && CATEGORIES.some((c) => c.id === category) ? getCategory(category as CategoryId) : null;
  // A whole group of kinds, like cards and gifts, when no single kind is asked for.
  const grp = !cat && group ? CATEGORY_GROUPS.find((g) => g.id === group) : undefined;
  const base = cat ? VENDORS.filter((v) => offers(v, cat.id)) : grp ? VENDORS.filter((v) => getCategory(v.category).group === grp.id) : list === 'free' ? VENDORS.filter((v) => freeCount(v, laganDates) > 0) : VENDORS;
  const sized = base.some((v) => v.capacity !== undefined);
  const plated = base.some((v) => plateOf(v) !== undefined);
  const best = bestDate(laganDates);
  // "Only in Chitwan": worth offering only when some of these vendors are based somewhere else.
  const area = city;
  const areaNarrows = base.some((v) => areasOf(v).includes(area)) && base.some((v) => !areasOf(v).includes(area));
  // Free on their dates first; among those, the team their booked vendors work with, then the most
  // free days, then calendars touched in the last fortnight (so "free" is more likely true).
  const booked = usePlanner((s) => s.booked);
  const team = teamOf(ALL, Object.keys(booked));
  const n = (b: boolean) => (b ? 1 : 0);
  const vendors = base.filter((v) => matches(v, filters, laganDates)).sort((a, b) => {
    const fa = freeCount(a, laganDates), fb = freeCount(b, laganDates);
    return n(fb > 0) - n(fa > 0) || n(team.has(b.id)) - n(team.has(a.id)) || fb - fa || n(freshCalendar(b)) - n(freshCalendar(a));
  });
  const noun = cat ? cat.label.toLowerCase() : grp ? grp.label.toLowerCase() : 'vendors';

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={[styles.head, page]}>
        <BackHeader
          ne={cat ? cat.ne : grp ? grp.ne : list === 'ships' ? 'घरबाट' : `तपाईंको ${getEvent(usePlanner.getState().kind).dateWordNe}मा खाली`}
          title={cat ? cat.label : grp ? grp.label : list === 'ships' ? 'From home, sent to you' : 'Free on your dates'}
          sub={
            // "Verified" counts only the ones who are here. A business we listed ourselves is in
            // the list, said plainly on its own row, but it has never been verified by anyone.
            list === 'ships'
              ? `${countVerified(base)} verified · made in Nepal, posted to ${city}`
              : `${countVerified(base)} verified${place.abroad ? ` · around ${city}` : ''}${laganDates.length ? ` · checked for ${place.usesLagan ? datesSentence(laganDates) : label(laganDates[0])}` : ''}`
          }
          right={
            <IconButton icon="sliders-horizontal" label={`Filters${activeCount(filters) ? `, ${activeCount(filters)} on` : ''}`} strokeWidth={1.6} onPress={() => setSheet(true)} style={styles.filterBtn} />
          }
        />
        {activeCount(filters) ? <View style={styles.filterDot} /> : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={styles.chips}>
        {list === 'free'
          ? laganDates.map((k) => (
              <TikaChip key={k} label={label(k)} on={filters.date === k} onPress={() => setFilters((f) => ({ ...f, date: f.date === k ? null : k }))} />
            ))
          : best ? (
              <TikaChip label={`Free on ${label(best)}`} on={filters.date === best} onPress={() => setFilters((f) => ({ ...f, date: f.date === best ? null : best }))} />
            ) : null}
        {sized ? <TikaChip label="300+ guests" on={filters.guests === '300'} onPress={() => setFilters((f) => ({ ...f, guests: f.guests === '300' ? null : '300' }))} /> : null}
        {place.abroad || !areaNarrows ? null : (
          <TikaChip label={area} on={filters.areas.includes(area)} onPress={() => setFilters((f) => ({ ...f, areas: toggleIn(f.areas, area) }))} />
        )}
      </ScrollView>

      <FlatList
        data={vendors}
        key={wide ? 'grid' : 'list'}
        numColumns={wide ? 3 : 1}
        columnWrapperStyle={wide ? styles.gridRow : undefined}
        keyExtractor={(v) => v.id}
        renderItem={({ item }) =>
          // A row across a desktop window leaves a name at one end and a heart at the other with
          // a metre of nothing between. Three to a row instead, the same card the home page uses.
          wide ? <VendorCard vendor={item} dates={laganDates} width={248} /> : <VendorRow vendor={item} dates={laganDates} />
        }
        contentContainerStyle={[styles.list, wide && styles.grid, page]}
        ItemSeparatorComponent={wide ? undefined : () => <View style={styles.separator} />}
        ListHeaderComponent={
          // The work itself, above the people who do it: a picture of the trade, not of any one vendor.
          cat && TRADE_PHOTO[cat.id] ? <Image source={TRADE_PHOTO[cat.id]} accessible={false} contentFit="cover" style={[styles.trade, wide && styles.tradeWide]} transition={150} /> : undefined
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Mark size={52} />
            <AppText font="ne" weight="semibold" size={15} color={colors.sindoor} style={styles.emptyNe}>
              भेटिएन
            </AppText>
            <AppText font="display" size={20} lineHeight={25} align="center">
              {base.length ? 'Nothing matches these filters' : `No ${noun} in ${city} yet`}
            </AppText>
            <AppText size={14} lineHeight={20} align="center" color={colors.muted}>
              {base.length
                ? 'Loosen a filter, or let Mala look across every date.'
                : 'We’re adding vendors city by city. Tell us who you’d like to see here, or ask Mala about the rest of your team.'}
            </AppText>
            {base.length ? <PrimaryButton label="Clear filters" height={48} onPress={() => setFilters(NO_FILTERS)} style={styles.emptyCta} /> : null}
            {base.length ? null : <PrimaryButton label="Tell us who to add" height={48} onPress={() => router.push('/help')} style={styles.emptyCta} />}
            <SecondaryButton label="Ask Mala" onPress={() => goToTab('/mala')} style={styles.emptyCta} />
          </View>
        }
      />

      {sheet ? (
        <FiltersSheet
          initial={filters}
          base={base}
          noun={noun}
          sized={sized}
          plated={plated}
          venues={cat?.id === 'venue'}
          onClose={() => setSheet(false)}
          onApply={(f) => {
            setFilters(f);
            setSheet(false);
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

function FiltersSheet({
  initial,
  base,
  noun,
  sized,
  plated,
  venues,
  onClose,
  onApply,
}: {
  initial: Filters;
  base: Vendor[];
  noun: string;
  sized: boolean;
  plated: boolean;
  venues: boolean;
  onClose: () => void;
  onApply: (f: Filters) => void;
}) {
  const place = usePlace();
  // Where the vendors on this list are based, their city first: any city, not a fixed few.
  const areas = [...new Set(base.flatMap(areasOf))].sort((a, b) => (a === place.city ? -1 : b === place.city ? 1 : a.localeCompare(b)));
  const laganDates = place.dates;
  const [f, setF] = useState(initial);
  const n = base.filter((v) => matches(v, f, laganDates)).length;
  const chip = (label: string, on: boolean, onPress: () => void) => <Chip key={label} label={label} selected={on} height={38} size={14} onPress={onPress} />;

  return (
    <Sheet
      visible
      onClose={onClose}
      ne="छान्नुहोस्"
      title="Filters"
      footer={
        <>
          <SecondaryButton label="Clear" onPress={() => setF(NO_FILTERS)} style={styles.clear} />
          <PrimaryButton label={n ? `Show ${n} ${plural(n, noun.replace(/s$/, ''), noun)}` : 'No matches'} disabled={!n} onPress={() => onApply(f)} style={styles.flex} />
        </>
      }>
      <SheetLabel>Free on</SheetLabel>
      <View style={styles.wrap}>
        {laganDates.map((k) => chip(place.usesLagan ? dateLabel(k) : adChipLabel(k), f.date === k, () => setF({ ...f, date: f.date === k ? null : k })))}
        {chip('Any of my dates', f.date === 'any', () => setF({ ...f, date: f.date === 'any' ? null : 'any' }))}
      </View>
      {sized ? (
        <>
          <SheetLabel>Guests</SheetLabel>
          <View style={styles.wrap}>{GUESTS.map(([id, label]) => chip(label, f.guests === id, () => setF({ ...f, guests: f.guests === id ? null : id })))}</View>
        </>
      ) : null}
      {venues ? (
        <>
          <SheetLabel>Kind of venue</SheetLabel>
          <View style={styles.wrap}>{VENUE_KINDS.map((k) => chip(k, f.kinds.includes(k), () => setF({ ...f, kinds: toggleIn(f.kinds, k) })))}</View>
        </>
      ) : null}
      {areas.length > 1 ? (
        <>
          <SheetLabel>Based in</SheetLabel>
          <View style={styles.wrap}>{areas.map((a) => chip(a, f.areas.includes(a), () => setF({ ...f, areas: toggleIn(f.areas, a) })))}</View>
        </>
      ) : null}
      {plated ? (
        <>
          <SheetLabel>Per plate</SheetLabel>
          <View style={styles.wrap}>{PLATES.map(([id, label]) => chip(label, f.plate === id, () => setF({ ...f, plate: f.plate === id ? null : id })))}</View>
        </>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  head: { paddingHorizontal: layout.gutter },
  filterBtn: { marginRight: -8 },
  filterDot: { position: 'absolute', right: 14, top: 14, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.sindoor },
  // A horizontal strip beside a list that takes the rest of the height: without flexShrink it
  // gets squeezed to a sliver and the chips are cut off, on a phone as much as on a desktop.
  chipScroll: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', marginTop: 6 },
  chips: { paddingHorizontal: layout.gutter, gap: 8, paddingBottom: 6 },
  list: { paddingTop: 4, paddingBottom: 24 },
  grid: { paddingTop: 12, paddingHorizontal: layout.gutter, gap: 20 },
  gridRow: { gap: 20 },
  trade: { height: 132, marginHorizontal: layout.gutter, marginTop: 8, marginBottom: 6, borderRadius: 14, backgroundColor: colors.lineSoft },
  tradeWide: { height: 220, marginHorizontal: 0, marginTop: 0, marginBottom: 8 },
  separator: { height: 1, marginHorizontal: layout.gutter, backgroundColor: colors.lineSoft },
  empty: { paddingTop: 56, paddingHorizontal: 36, alignItems: 'center', gap: 6 },
  emptyNe: { marginTop: 10 },
  emptyCta: { alignSelf: 'stretch', marginTop: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  clear: { paddingHorizontal: 20 },
});
