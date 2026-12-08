import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PrimaryButton, TextButton } from '@/components/buttons';
import { EventIcon } from '@/components/EventIcon';
import { Icon } from '@/components/Icon';
import { MalaInline } from '@/components/MalaInline';
import { MalaMark } from '@/components/MalaMark';
import { NeEyebrow } from '@/components/ui';
import { VendorCard, VendorRow } from '@/components/vendors';
import { CATEGORIES, getCategory, getVendor, offers, useVendors, type CategoryId } from '@/data/vendors';
import { EVENT_KINDS, getEvent } from '@/data/events';
import { availabilityFor, freeCount } from '@/lib/availability';
import { page, useWide } from '@/lib/web';
import { dateLabel, type DateKey } from '@/lib/bs-calendar';
import { useRecent } from '@/lib/recent';
import { goBack } from '@/lib/navigation';
import { servingPlace, shippingTo, useDay, usePlace } from '@/lib/place';
import { searchVendors } from '@/lib/search';
import { suggestionsFor, type Suggestion } from '@/lib/suggest';
import { bestDate } from '@/lib/mala';
import { usePlanner } from '@/store/planner';
import { colors, festive, fonts, layout, radius, shadow } from '@/theme/tokens';

const DHAKA = require('../../assets/images/dhaka-tone.png');

/**
 * Search. Opens on five suggestions made from the couple's plan (two for Mala, who answers right
 * here, two searches for what they still need, one shortcut). Typing searches the vendors who serve
 * their wedding's place (lib/search: whole words, near misses, best match first), grouped by kind.
 */
export default function SearchScreen() {
  const all = useVendors();
  const place = usePlace();
  const day = useDay();
  const planner = usePlanner();
  const wide = useWide();
  const recent = useRecent();
  // Who works this celebration's place, plus anyone who posts their work there.
  const vendors = useMemo(() => [...servingPlace(all, place), ...(place.abroad ? shippingTo(all, place) : [])], [all, place]);
  const params = useLocalSearchParams<{ q?: string }>();
  const laganDates = place.dates;
  const [query, setQuery] = useState(params.q ?? '');
  const [date, setDate] = useState<DateKey | null>(null);
  const [everyDate, setEveryDate] = useState(false);
  const [mala, setMala] = useState<string | null>(null);
  const q = query.trim();

  const result = useMemo(() => searchVendors(vendors, q, (v) => freeCount(v, laganDates)), [vendors, q, laganDates]);
  const freeOnAll = useMemo(
    () => (everyDate ? vendors.filter((v) => laganDates.length > 0 && laganDates.every((k) => availabilityFor(v, k) === 'free')) : []),
    [everyDate, vendors, laganDates],
  );
  const groups = q
    ? result.groups.map((g) => ({ category: g.category, all: g.hits.map((h) => h.vendor) }))
    : CATEGORIES.map((c) => ({ category: c.id, all: freeOnAll.filter((v) => offers(v, c.id)) })).filter((g) => g.all.length);
  const shown = groups.map((g) => ({ ...g, list: date ? g.all.filter((v) => availabilityFor(v, date) === 'free') : g.all })).filter((g) => g.list.length);

  const suggestions = useMemo(
    () =>
      suggestionsFor({
        dates: laganDates,
        best: bestDate(laganDates),
        needs: planner.needs,
        booked: Object.keys(planner.booked).map((id) => getVendor(id)?.category).filter((c): c is NonNullable<typeof c> => Boolean(c)),
        guests: place.celebration?.guests ?? planner.guests,
        city: place.city,
        abroad: place.abroad,
        noun: getEvent(planner.kind).noun,
        day,
      }),
    [laganDates, planner.needs, planner.booked, planner.guests, planner.kind, place, day],
  );

  const type = (text: string) => {
    setQuery(text);
    setMala(null);
    if (text) setEveryDate(false);
  };
  const pick = (s: Suggestion) => {
    if (s.kind === 'mala') {
      setQuery('');
      setEveryDate(false);
      setMala(s.prompt);
    } else if (s.kind === 'search') {
      setMala(null);
      setQuery(s.query);
      setDate(s.date ?? null);
    } else {
      setMala(null);
      setQuery('');
      setDate(null);
      setEveryDate(true);
    }
  };
  const askMala = () => setMala(`Find ${q}${date ? ` free on ${day(date)}` : ''}.`);
  const resting = !q && !everyDate && !mala;

  // What's still to book, in the plan's order, with how many are free on the date in focus.
  const bookedKinds = new Set(Object.keys(planner.booked).map((id) => getVendor(id)?.category).filter(Boolean));
  const needs = (planner.needs.length ? planner.needs : getEvent(planner.kind).needs).filter((c) => !bookedKinds.has(c));
  const totalNeeds = planner.needs.length ? planner.needs.length : getEvent(planner.kind).needs.length;
  // A date picked: free that day. Any of them: free on at least one.
  const freeOn = (c: CategoryId) =>
    vendors.filter((v) => offers(v, c) && (date ? availabilityFor(v, date) === 'free' : laganDates.length ? freeCount(v, laganDates) > 0 : true)).length;
  const onWhat = date ? day(date) : laganDates.length > 1 ? 'your dates' : laganDates[0] ? day(laganDates[0]) : '';
  const malaIdeas = suggestions.filter((s) => s.kind === 'mala');
  // Kinds of vendor whose name matches what's typed.
  const ql = q.toLowerCase();
  const kinds = ql.length >= 2 ? CATEGORIES.filter((c) => [c.label, c.short, c.ne].some((n) => n?.toLowerCase().includes(ql))).slice(0, 3) : [];
  const flat = shown.flatMap((g) => g.list);
  const highlight = (text: string) => {
    const i = ql ? text.toLowerCase().indexOf(ql) : -1;
    if (i < 0) return text;
    return (
      <>
        {text.slice(0, i)}
        <AppText size={14.5} weight="bold" color={colors.sindoor}>
          {text.slice(i, i + ql.length)}
        </AppText>
        {text.slice(i + ql.length)}
      </>
    );
  };
  const close = () => (query ? type('') : goBack());
  const searchFor = (text: string) => {
    recent.add(text);
    type(text);
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <Image source={DHAKA} accessible={false} contentFit="cover" contentPosition="top" style={styles.dhaka} />
      <View style={[styles.top, page]}>
        <View style={styles.bar}>
          <Icon name="search-01" size={22} color={festive.maroon} strokeWidth={1.9} />
          <TextInput
            autoFocus={!params.q}
            value={query}
            onChangeText={type}
            onSubmitEditing={() => recent.add(query)}
            placeholder={place.abroad ? `Search Nepali vendors near ${place.city}` : 'Search vendors, or ask Mala'}
            placeholderTextColor={festive.barMuted}
            accessibilityLabel="Search vendors"
            returnKeyType="search"
            style={styles.input}
          />
          <Pressable accessibilityRole="button" accessibilityLabel={query ? 'Clear search' : 'Close search'} onPress={close} hitSlop={8} style={styles.x}>
            <Icon name="cancel-01" size={17} color={festive.maroon} strokeWidth={2.2} />
          </Pressable>
        </View>
        {laganDates.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dates} keyboardShouldPersistTaps="handled">
            <AppText size={13} color={colors.muted}>
              Free on
            </AppText>
            {laganDates.map((k) => {
              const on = date === k;
              return (
                <Pressable key={k} accessibilityRole="button" aria-selected={on} accessibilityLabel={`Free on ${day(k)}`} onPress={() => setDate(on ? null : k)} style={[styles.dateChip, on && styles.dateOn]}>
                  <AppText size={13} weight="bold" color={on ? festive.onMaroon : festive.maroon}>
                    {dateLabel(k)}
                  </AppText>
                </Pressable>
              );
            })}
            <Pressable accessibilityRole="button" aria-selected={!date} onPress={() => setDate(null)} style={[styles.dateChip, !date && styles.dateOn]}>
              <AppText size={13} weight="bold" color={!date ? festive.onMaroon : festive.maroon}>
                {laganDates.length > 1 ? 'Any of them' : 'Any day'}
              </AppText>
            </Pressable>
          </ScrollView>
        ) : null}
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        {mala ? (
          <View style={styles.malaWrap}>
            <MalaInline key={mala} prompt={mala} onClose={() => setMala(null)} />
          </View>
        ) : null}

        {resting ? (
          <View style={styles.pad}>
            {needs.length ? (
              <>
                <View style={styles.headRow}>
                  <AppText size={17} weight="bold" color={festive.heading}>Still to book</AppText>
                  <AppText size={13} weight="semibold" color={festive.maroon}>{`${totalNeeds - needs.length} of ${totalNeeds} booked`}</AppText>
                </View>
                <AppText size={12.5} color={colors.muted} style={styles.headSub}>
                  {onWhat ? `Tap one to see who’s free on ${onWhat}` : 'Tap one to see who does it'}
                </AppText>
                <View style={styles.chips}>
                  {needs.map((c) => {
                    const n = freeOn(c);
                    return (
                      <Pressable key={c} accessibilityRole="button" accessibilityLabel={`${getCategory(c).label}, ${n} free`} onPress={() => searchFor(getCategory(c).label)} style={({ pressed }) => [styles.chip, pressed && styles.pressed]}>
                        <View style={styles.chipWell}>
                          <Icon name={getCategory(c).icon} size={15} color={festive.maroon} strokeWidth={1.8} />
                        </View>
                        <AppText size={13.5} weight="semibold">{getCategory(c).short}</AppText>
                        {onWhat ? <AppText size={12} weight="bold" color={n ? colors.green : colors.muted}>{n ? `${n} free` : 'none free'}</AppText> : null}
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : null}

            {malaIdeas.length ? (
              <>
                <AppText size={17} weight="bold" color={festive.heading} style={styles.head}>Ask Mala</AppText>
                <View style={styles.rows}>
                  {malaIdeas.map((s) => (
                    <Pressable key={s.title} accessibilityRole="button" accessibilityLabel={`${s.title}. Ask Mala`} onPress={() => pick(s)} style={({ pressed }) => [styles.malaRow, pressed && styles.pressed]}>
                      <MalaMark size={26} />
                      <View style={styles.flex}>
                        <AppText size={14.5} weight="bold" numberOfLines={2}>{s.title}</AppText>
                        <AppText size={12.5} lineHeight={17} color={colors.muted} numberOfLines={2}>{s.sub}</AppText>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}

            {recent.items.length ? (
              <>
                <View style={[styles.headRow, styles.recentHead]}>
                  <AppText size={17} weight="bold" color={festive.heading}>Recent</AppText>
                  <TextButton label="Clear" size={13} onPress={recent.clear} />
                </View>
                {recent.items.map((r) => (
                  <Pressable key={r} accessibilityRole="button" onPress={() => searchFor(r)} style={({ pressed }) => [styles.recent, pressed && styles.pressed]}>
                    <Icon name="clock-01" size={16} color={colors.muted} strokeWidth={1.8} />
                    <AppText size={14.5} color={colors.muted}>{r}</AppText>
                  </Pressable>
                ))}
              </>
            ) : null}

            <AppText size={17} weight="bold" color={festive.heading} style={styles.head}>Other ceremonies</AppText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cers}>
              {EVENT_KINDS.filter((k) => k !== planner.kind).map((k) => (
                <Pressable key={k} accessibilityRole="link" onPress={() => router.push({ pathname: '/events/[kind]', params: { kind: k } })} style={styles.cer}>
                  <View style={styles.cerWell}>
                    <EventIcon kind={k} size={30} />
                  </View>
                  <AppText size={11.5} lineHeight={14} weight="semibold" align="center" numberOfLines={2}>{getEvent(k).label}</AppText>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {everyDate && !q ? (
          <View style={[styles.pad, styles.modeRow]}>
            <AppText size={14} weight="semibold" style={styles.flex}>
              {`Free on all ${laganDates.length} of your dates`}
            </AppText>
            <TextButton label="Clear" size={14} onPress={() => setEveryDate(false)} />
          </View>
        ) : null}

        {q && kinds.length ? (
          <View style={styles.pad}>
            <AppText size={12} weight="bold" color={colors.muted} style={styles.groupLabel}>KINDS OF VENDOR</AppText>
            {kinds.map((c) => {
              const n = freeOn(c.id);
              return (
                <Pressable key={c.id} accessibilityRole="link" onPress={() => { recent.add(q); router.push({ pathname: '/browse', params: { category: c.id } }); }} style={({ pressed }) => [styles.kind, pressed && styles.pressed]}>
                  <Icon name={c.icon} size={18} color={festive.maroon} strokeWidth={1.8} />
                  <AppText size={14.5} weight="semibold" color={festive.maroon} style={styles.flex} numberOfLines={1}>
                    {highlight(c.label)}
                    {onWhat ? ` · ${n} free on ${onWhat}` : ''}
                  </AppText>
                  <Icon name="arrow-right-01" size={16} color={festive.maroon} strokeWidth={2} />
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {q && result.nearMisses && !kinds.length ? (
          <AppText size={13} color={colors.muted} style={[styles.pad, styles.nearMiss]}>
            {`Close matches for “${q}”`}
          </AppText>
        ) : null}

        {q
          ? result.missing.map((id) => (
              <View key={id} style={styles.missing}>
                <View style={styles.well}>
                  <Icon name={getCategory(id).icon} size={18} color={colors.muted} strokeWidth={1.7} />
                </View>
                <View style={styles.flex}>
                  <AppText size={14.5} weight="bold">
                    {`No ${getCategory(id).label.toLowerCase()} in ${place.city} yet`}
                  </AppText>
                  <AppText size={12.5} lineHeight={17} color={colors.muted}>
                    We’re adding vendors every week. Mala can still look further.
                  </AppText>
                </View>
                <TextButton label="Ask Mala" size={14} color={colors.sindoor} onPress={askMala} />
              </View>
            ))
          : null}

        {flat.length ? (
          <>
            {q ? (
              <AppText size={12} weight="bold" color={colors.muted} style={[styles.pad, styles.groupLabel]}>
                VENDORS
              </AppText>
            ) : null}
            {wide ? (
              <View style={styles.grid}>
                {flat.map((v) => (
                  <VendorCard key={v.id} vendor={v} dates={laganDates} width={248} />
                ))}
              </View>
            ) : (
              <View style={styles.results}>
                {flat.map((v) => (
                  <View key={v.id} style={styles.result} onTouchStart={() => q && recent.add(q)}>
                    <VendorRow vendor={v} dates={laganDates} />
                  </View>
                ))}
              </View>
            )}
          </>
        ) : null}

        {q && !mala ? (
          <View style={styles.pad}>
            <Pressable accessibilityRole="button" onPress={askMala} style={({ pressed }) => [styles.malaRow, styles.askEnd, pressed && styles.pressed]}>
              <MalaMark size={26} />
              <View style={styles.flex}>
                <AppText size={14.5} weight="bold" numberOfLines={1}>{`Ask Mala: “${q}${date ? ` for ${day(date)}` : ''}”`}</AppText>
                <AppText size={12.5} color={colors.muted}>She’ll string it with the rest of your team</AppText>
              </View>
            </Pressable>
          </View>
        ) : null}

        {(q || everyDate) && !flat.length && !(q && result.missing.length) && !kinds.length && !mala ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Icon name="search-01" size={26} color={colors.sindoor} strokeWidth={1.7} />
            </View>
            <NeEyebrow size={15} style={styles.emptyNe}>
              भेटिएन
            </NeEyebrow>
            <AppText font="display" size={21} lineHeight={26} align="center">
              {groups.length && date ? `No one is free on ${day(date)}` : q ? `No one matches “${q}”` : 'No one is free on all of them'}
            </AppText>
            <AppText size={14} lineHeight={20} align="center" color={colors.muted}>
              {groups.length && date ? 'Try another of your dates, or let Mala look.' : q ? 'Check the spelling, or let Mala look for you.' : 'Pick one of your dates instead, or let Mala look.'}
            </AppText>
            {groups.length && date ? <TextButton label="Any of my dates" onPress={() => setDate(null)} /> : null}
            {!q ? <PrimaryButton label="Ask Mala" height={48} onPress={() => setMala(`Everything for ${day(laganDates[0])}.`)} style={styles.emptyCta} /> : null}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  dhaka: { position: 'absolute', top: 0, left: 0, right: 0, height: 520, opacity: 0.75 },
  top: { paddingTop: 10, paddingHorizontal: layout.gutter },
  bar: {
    height: 58, borderRadius: 29, backgroundColor: colors.white, borderWidth: 1.5, borderColor: festive.border, paddingLeft: 20, paddingRight: 9,
    flexDirection: 'row', alignItems: 'center', gap: 10, boxShadow: '0px 10px 22px -14px rgba(107, 15, 26, 0.35)',
  },
  input: { flex: 1, height: 56, fontSize: 15.5, fontFamily: fonts.body.regular, color: colors.ink, outlineStyle: 'none' } as object,
  x: { width: 40, height: 40, borderRadius: 20, backgroundColor: festive.petal, alignItems: 'center', justifyContent: 'center' },
  dates: { marginTop: 12, alignItems: 'center', gap: 8, paddingRight: 8 },
  dateChip: { height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  dateOn: { backgroundColor: festive.maroon, borderColor: festive.maroon },
  content: { paddingBottom: 40 },
  pad: { paddingHorizontal: layout.gutter },
  pressed: { opacity: 0.7 },
  head: { marginTop: 24, marginBottom: 10 },
  headRow: { marginTop: 22, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  headSub: { marginTop: 2, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    height: 40, paddingLeft: 6, paddingRight: 13, borderRadius: 20, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line,
    flexDirection: 'row', alignItems: 'center', gap: 7, boxShadow: '0px 6px 12px -10px rgba(107, 15, 26, 0.4)',
  },
  chipWell: { width: 28, height: 28, borderRadius: 14, backgroundColor: festive.petal, alignItems: 'center', justifyContent: 'center' },
  rows: { gap: 8 },
  malaRow: {
    padding: 13, borderRadius: 16, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 12,
    boxShadow: '0px 10px 20px -16px rgba(107, 15, 26, 0.45)',
  },
  askEnd: { marginTop: 12 },
  recentHead: { marginTop: 24, marginBottom: 4, alignItems: 'center' },
  recent: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 10 },
  cers: { gap: 10, paddingVertical: 4 },
  cer: { width: 82, alignItems: 'center', gap: 6 },
  cerWell: { width: 62, height: 62, borderRadius: 20, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', ...shadow.lift },
  groupLabel: { marginTop: 18, marginBottom: 8, letterSpacing: 0.7 },
  kind: { minHeight: 48, paddingHorizontal: 12, borderRadius: 14, backgroundColor: festive.petal, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  results: { marginHorizontal: layout.gutter, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  result: { borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  well: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.lokta, alignItems: 'center', justifyContent: 'center' },
  malaWrap: { marginTop: 16, paddingHorizontal: layout.gutter },
  modeRow: { marginTop: 18, flexDirection: 'row', alignItems: 'center' },
  nearMiss: { marginTop: 16 },
  missing: { marginTop: 14, marginHorizontal: layout.gutter, padding: 12, borderRadius: 16, backgroundColor: colors.fill, flexDirection: 'row', alignItems: 'center', gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 20, paddingHorizontal: layout.gutter, paddingTop: 12 },
  empty: { paddingTop: 56, paddingHorizontal: 36, alignItems: 'center', gap: 6 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  emptyNe: { marginTop: 10 },
  emptyCta: { alignSelf: 'stretch', marginTop: 12 },
});
