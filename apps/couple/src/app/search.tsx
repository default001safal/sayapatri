import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PrimaryButton, TextButton } from '@/components/buttons';
import { Tika } from '@/components/decor';
import { SearchBox } from '@/components/fields';
import { Icon } from '@/components/Icon';
import { MalaInline } from '@/components/MalaInline';
import { MalaMark } from '@/components/MalaMark';
import { NeEyebrow } from '@/components/ui';
import { VendorCard, VendorRow } from '@/components/vendors';
import { CATEGORIES, countVerified, getCategory, getVendor, offers, useVendors } from '@/data/vendors';
import { getEvent } from '@/data/events';
import { availabilityFor, freeCount } from '@/lib/availability';
import { page, useWide } from '@/lib/web';
import { fromKey, toNepaliDigits, type DateKey } from '@/lib/bs-calendar';
import { goBack } from '@/lib/navigation';
import { servingPlace, shippingTo, useDay, usePlace } from '@/lib/place';
import { searchVendors } from '@/lib/search';
import { suggestionsFor, type Suggestion } from '@/lib/suggest';
import { bestDate } from '@/lib/mala';
import { usePlanner } from '@/store/planner';
import { colors, layout, radius, shadow } from '@/theme/tokens';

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
  // With no date picked, counts are for the best of their lagan dates, the one the suggestions use.
  const focus = date ?? bestDate(laganDates) ?? laganDates[0];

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

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.top}>
        <SearchBox
          autoFocus={!params.q}
          value={query}
          onChangeText={type}
          placeholder={place.abroad ? `Search Nepali vendors near ${place.city}` : 'Search venues, photographers…'}
          accessibilityLabel="Search vendors"
          returnKeyType="search"
          style={styles.flex}
        />
        {query ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => type('')} hitSlop={8} style={styles.clear}>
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
            const ad = day.abroad(k);
            return (
              <Pressable
                key={k}
                accessibilityRole="button"
                accessibilityLabel={`Free on ${day(k)}`}
                aria-selected={on}
                onPress={() => setDate(on ? null : k)}
                style={[styles.dateChip, ad && styles.dateChipWide, on ? styles.dateOn : styles.dateOff]}>
                <AppText font={ad ? 'body' : 'ne'} weight="semibold" size={ad ? 13.5 : 17} lineHeight={21}>
                  {ad ? day(k) : toNepaliDigits(fromKey(k).day)}
                </AppText>
                {on ? <Tika size={5} style={styles.dateTika} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        {mala ? (
          <View style={styles.malaWrap}>
            <MalaInline key={mala} prompt={mala} onClose={() => setMala(null)} />
          </View>
        ) : null}

        {resting ? (
          <View style={styles.pad}>
            <NeEyebrow size={14} style={styles.tryLabel}>
              तपाईंको बिहेका लागि
            </NeEyebrow>
            <View style={styles.suggestions}>
              {suggestions.map((s, i) => (
                <Pressable
                  key={s.title}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.title}. ${s.kind === 'mala' ? 'Ask Mala' : s.sub}`}
                  onPress={() => pick(s)}
                  style={({ pressed }) => [styles.suggestion, i > 0 && styles.suggestionRule, pressed && styles.pressed]}>
                  <View style={[styles.well, s.kind === 'mala' && styles.wellMala]}>
                    {s.kind === 'mala' ? (
                      <MalaMark size={22} />
                    ) : (
                      <Icon name={s.kind === 'search' ? s.icon : 'calendar-heart'} size={18} color={colors.sindoor} strokeWidth={1.7} />
                    )}
                  </View>
                  <View style={styles.flex}>
                    <AppText size={15} weight="bold" numberOfLines={1}>
                      {s.title}
                    </AppText>
                    <AppText size={12.5} lineHeight={17} color={colors.muted} numberOfLines={2}>
                      {s.sub}
                    </AppText>
                  </View>
                  {s.kind === 'mala' ? (
                    <View style={styles.askPill}>
                      <AppText size={11.5} weight="bold" color={colors.sindoor}>
                        Ask Mala
                      </AppText>
                    </View>
                  ) : (
                    <Icon name="arrow-right-01" size={16} color={colors.muted} strokeWidth={2} />
                  )}
                </Pressable>
              ))}
            </View>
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

        {q && result.nearMisses ? (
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

        {shown.map(({ category, all: list0, list }) => {
          const c = getCategory(category);
          return (
            <View key={category} style={styles.group}>
              <View style={styles.pad}>
                <NeEyebrow size={15}>{c.ne}</NeEyebrow>
                <AppText size={13} color={colors.muted}>
                  {everyDate && !q
                    ? `${list0.length} free on all your dates`
                    : `${countVerified(list0)} verified · ${focus ? `${list0.filter((v) => availabilityFor(v, focus) === 'free').length} free on ${day(focus)}` : c.label}`}
                </AppText>
              </View>
              {wide ? (
                // Three to a row on a desktop, the same cards as the home page.
                <View style={styles.grid}>
                  {list.map((v) => (
                    <VendorCard key={v.id} vendor={v} dates={laganDates} width={248} />
                  ))}
                </View>
              ) : (
                list.map((v, i) => (
                  <View key={v.id}>
                    {i > 0 ? <View style={styles.separator} /> : null}
                    <VendorRow vendor={v} dates={laganDates} />
                  </View>
                ))
              )}
            </View>
          );
        })}

        {(q || everyDate) && !shown.length && !(q && result.missing.length) && !mala ? (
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
            <PrimaryButton label="Ask Mala" height={48} onPress={q ? askMala : () => setMala(`Everything for ${day(laganDates[0])}.`)} style={styles.emptyCta} />
            {groups.length && date ? <TextButton label="Any of my dates" onPress={() => setDate(null)} /> : null}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  top: { marginTop: 8, paddingLeft: layout.gutter, paddingRight: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  clear: { position: 'absolute', right: 88, width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  cancel: { paddingHorizontal: 6 },
  dates: { marginTop: 12, paddingHorizontal: layout.gutter, flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateChip: { width: 46, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dateChipWide: { width: undefined, paddingHorizontal: 12 },
  dateOn: { borderWidth: 1.5, borderColor: colors.sindoor, backgroundColor: colors.white },
  dateOff: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  dateTika: { position: 'absolute', top: 7, right: 9 },
  content: { paddingBottom: 32 },
  pad: { paddingHorizontal: layout.gutter },
  tryLabel: { marginTop: 22, marginBottom: 8 },
  suggestions: { borderRadius: radius.lg, backgroundColor: colors.white, paddingHorizontal: 14, ...shadow.card },
  suggestion: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  suggestionRule: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  pressed: { opacity: 0.6 },
  well: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.lokta, alignItems: 'center', justifyContent: 'center' },
  wellMala: { backgroundColor: colors.tint },
  askPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, backgroundColor: colors.tint },
  malaWrap: { marginTop: 16, paddingHorizontal: layout.gutter },
  modeRow: { marginTop: 18, flexDirection: 'row', alignItems: 'center' },
  nearMiss: { marginTop: 16 },
  missing: { marginTop: 14, marginHorizontal: layout.gutter, padding: 12, borderRadius: 16, backgroundColor: colors.fill, flexDirection: 'row', alignItems: 'center', gap: 10 },
  group: { marginTop: 22 },
  separator: { height: 1, marginHorizontal: layout.gutter, backgroundColor: colors.lineSoft },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 20, paddingHorizontal: layout.gutter, paddingTop: 12 },
  empty: { paddingTop: 56, paddingHorizontal: 36, alignItems: 'center', gap: 6 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  emptyNe: { marginTop: 10 },
  emptyCta: { alignSelf: 'stretch', marginTop: 12 },
});
