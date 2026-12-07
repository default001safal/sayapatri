import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/buttons';
import { DhakaBand } from '@/components/discover';
import { startEventFlow } from '@/components/events';
import { EventIcon } from '@/components/EventIcon';
import { Icon } from '@/components/Icon';
import { BackHeader } from '@/components/ui';
import { VendorCard } from '@/components/vendors';
import { categoriesFor, eventTitle, EVENT_KINDS, getEvent, servesEvent, type EventKind } from '@/data/events';
import { openEvent } from '@/data/sync';
import { CATEGORIES, getCategory, offers, useVendors, type CategoryId, type Vendor } from '@/data/vendors';
import { money } from '@/data/world';
import { freeCount } from '@/lib/availability';
import { page } from '@/lib/web';
import { useColumnWidth } from '@/components/decor';
import { plural } from '@/lib/format';
import { usePlace } from '@/lib/place';
import { useEvents } from '@/store/events';
import { usePlanner } from '@/store/planner';
import { colors, festive, layout, radius, shadow } from '@/theme/tokens';
import { sawKind } from '@/store/browsing';

/** The cheapest this vendor starts at, for this many guests. */
function fromAmount(v: Vendor, guests: number): number {
  const pkg = v.packages?.length ? [...v.packages].sort((a, b) => a.price - b.price)[0] : undefined;
  if (pkg) return pkg.unit === 'plate' ? pkg.price * guests : pkg.price;
  const price = v.prices[0];
  if (!price) return 0;
  return price.unit === 'plate' ? price.amount * guests : price.amount;
}

/**
 * One ceremony: how the day goes, what it takes, who works it and who's free. Reached from a tile
 * on Home, so someone can read about a pasni before deciding to plan one.
 */
export default function EventKindScreen() {
  const { kind: raw } = useLocalSearchParams<{ kind: string }>();
  // A link to a ceremony we don't have (an old link, a typo) shouldn't quietly show a wedding.
  const known = EVENT_KINDS.includes(raw as EventKind);
  const kind = (known ? raw : 'wedding') as EventKind;
  const spec = getEvent(kind);
  useEffect(() => {
    if (known) sawKind(kind);
  }, [known, kind]);
  const place = usePlace();
  const guests = usePlanner((s) => s.guests);
  const vendors = useVendors({ all: true });
  const events = useEvents((s) => s.events);
  const activeId = useEvents((s) => s.activeId);
  const width = useColumnWidth() - layout.gutter * 2;
  const [openStep, setOpenStep] = useState(0);

  const mine = events.find((e) => e.kind === kind);
  const isActive = mine?.id === activeId;
  // Reading about a ceremony you aren't planning: use its own usual size, and don't claim
  // anyone is "free", because the dates on file belong to a different ceremony.
  const headcount = isActive ? guests : spec.guests;
  const yours = isActive && place.dates.length > 0;
  const who = vendors.filter((v) => servesEvent(v, kind));
  const free = yours ? who.filter((v) => freeCount(v, place.dates) > 0) : who;
  const cats = categoriesFor(kind, CATEGORIES.map((c) => c.id));
  // What the eight or so things it takes would start at, from real listings.
  const core = spec.needs.filter((id) => cats.includes(id));
  const starts = core.reduce((sum, id) => {
    const cheapest = who.filter((v) => offers(v, id)).map((v) => fromAmount(v, headcount)).filter((n) => n > 0);
    return sum + (cheapest.length ? Math.min(...cheapest) : 0);
  }, 0);
  const countIn = (id: CategoryId) => free.filter((v) => offers(v, id)).length;

  if (!known) {
    return (
      <SafeAreaView edges={['top']} style={styles.screen}>
        <View style={styles.pad}>
          <BackHeader title="Not found" />
          <AppText size={15} lineHeight={21} color={colors.muted} style={styles.gone}>
            We don’t have that ceremony. Here’s everything Sayapatri plans.
          </AppText>
          <PrimaryButton label="See every ceremony" onPress={() => router.replace('/events')} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.pad}>
        <BackHeader ne={spec.ne} title={spec.label} />
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <EventIcon kind={kind} size={44} />
          </View>
          <View style={styles.flex}>
            <AppText size={15} lineHeight={21} color={festive.heading}>
              {spec.blurb}
            </AppText>
            {who.length ? (
              <AppText size={13} lineHeight={18} color={colors.muted} style={styles.heroSub}>
                {`${who.length} ${plural(who.length, 'vendor')} work ${spec.nouns}${place.city ? ` around ${place.city}` : ''}`}
              </AppText>
            ) : null}
          </View>
        </View>

        {/* How the day goes: tap a step to read it. */}
        <AppText size={18} lineHeight={24} weight="semibold" color={festive.heading} accessibilityRole="header" style={styles.head}>
          How the day goes
        </AppText>
        <View style={styles.steps}>
          {spec.steps.map((step, i) => {
            const on = i === openStep;
            // Who this step calls for, among the vendors who actually work this ceremony here.
            const forStep = (step.needs ?? []).filter((id) => cats.includes(id));
            return (
              <View key={step.text} style={i > 0 ? styles.stepLine : undefined}>
                <Pressable
                  accessibilityRole="button"
                  aria-expanded={on}
                  accessibilityLabel={`Step ${i + 1}: ${step.text}`}
                  onPress={() => setOpenStep(on ? -1 : i)}
                  style={({ pressed }) => [styles.step, pressed && { backgroundColor: colors.fill }]}>
                  <View style={[styles.num, on && styles.numOn]}>
                    <AppText size={12.5} weight="bold" color={on ? colors.white : festive.maroon}>
                      {String(i + 1)}
                    </AppText>
                  </View>
                  <AppText size={on ? 15 : 14.5} lineHeight={20} weight={on ? 'semibold' : 'regular'} color={on ? festive.heading : colors.muted} style={styles.flex}>
                    {step.text}
                  </AppText>
                  {forStep.length ? (
                    <Icon name={on ? 'arrow-up-02' : 'arrow-down-01'} size={15} color={colors.muted} strokeWidth={2} />
                  ) : null}
                </Pressable>
                {on && forStep.length ? (
                  <View style={styles.who}>
                    {forStep.map((id) => {
                      const n = countIn(id);
                      return (
                        <Pressable
                          key={id}
                          accessibilityRole="link"
                          accessibilityLabel={`${getCategory(id).label} for this${n ? `, ${n} ${yours ? 'free' : plural(n, 'vendor')}` : ''}`}
                          onPress={() => router.push({ pathname: '/browse', params: { category: id, event: kind } })}
                          style={({ pressed }) => [styles.chip, pressed && styles.pressedIn]}>
                          <Icon name={getCategory(id).icon} size={14} color={colors.sindoor} strokeWidth={1.8} />
                          <AppText size={13} weight="semibold">
                            {getCategory(id).short}
                          </AppText>
                          {n ? (
                            <AppText size={12} color={colors.muted}>
                              {yours ? `${n} free` : String(n)}
                            </AppText>
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
        <AppText size={12.5} lineHeight={17} color={colors.muted} style={styles.vary}>
          Every family does it a little differently — this is the shape of it.
        </AppText>

        <AppText size={18} lineHeight={24} weight="semibold" color={festive.heading} accessibilityRole="header" style={styles.head}>
          {`What a ${spec.noun} takes`}
        </AppText>
        <View style={styles.cards}>
          {cats.map((id) => {
            const n = countIn(id);
            const needed = spec.needs.includes(id);
            return (
              <Pressable
                key={id}
                accessibilityRole="link"
                accessibilityLabel={`${getCategory(id).label}, ${n} free`}
                onPress={() => router.push({ pathname: '/browse', params: { category: id, event: kind } })}
                style={({ pressed }) => [styles.cat, needed && styles.catCore, pressed && styles.pressedIn]}>
                <View style={styles.catWell}>
                  <Icon name={getCategory(id).icon} size={18} color={colors.sindoor} strokeWidth={1.7} />
                </View>
                <View style={styles.flex}>
                  <AppText size={14} weight="semibold" numberOfLines={1}>
                    {getCategory(id).short}
                  </AppText>
                  <AppText size={11.5} color={colors.muted} numberOfLines={1}>
                    {n ? (yours ? `${n} free` : `${n} ${plural(n, 'vendor')}`) : 'See who’s there'}
                  </AppText>
                </View>
              </Pressable>
            );
          })}
        </View>

        {starts > 0 ? (
          <View style={styles.cost}>
            <DhakaBand width={width - 28} height={8} />
            <AppText size={14} lineHeight={20} color={festive.heading} style={styles.costText}>
              {`The ${core.length} things it takes start at about `}
              <AppText size={15} weight="bold" color={festive.maroon}>
                {money(starts, place.currency)}
              </AppText>
              {` for ${headcount} guests, at today’s listed prices.`}
            </AppText>
          </View>
        ) : null}

        {free.length ? (
          <>
            <AppText size={18} lineHeight={24} weight="semibold" color={festive.heading} accessibilityRole="header" style={styles.head}>
              {yours ? `Free on your ${spec.dateWord === 'lagan' ? 'lagan dates' : 'saait'}` : `Who works a ${spec.noun}`}
            </AppText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {free.slice(0, 8).map((v) => (
                <VendorCard key={v.id} vendor={v} dates={yours ? place.dates : []} />
              ))}
            </ScrollView>
          </>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        {mine ? (
          <PrimaryButton
            label={isActive ? `Open ${eventTitle(mine)}` : `Switch to ${eventTitle(mine)}`}
            onPress={async () => {
              if (!isActive) await openEvent(mine.id);
              router.dismissTo('/');
            }}
          />
        ) : (
          <PrimaryButton label={`Plan a ${spec.noun}`} onPress={() => startEventFlow(kind)} />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: festive.bg },
  pad: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 30 },
  hero: { marginTop: 8, padding: 16, borderRadius: radius.lg, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 14, ...shadow.lift },
  heroIcon: { width: 64, height: 64, borderRadius: 20, backgroundColor: festive.petal, alignItems: 'center', justifyContent: 'center' },
  heroSub: { marginTop: 4 },
  head: { marginTop: 26 },
  steps: { marginTop: 12, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  step: { paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  who: { paddingHorizontal: 14, paddingBottom: 12, paddingLeft: 50, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 11, height: 34, borderRadius: 17, backgroundColor: festive.bg, borderWidth: 1, borderColor: colors.line },
  stepLine: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  num: { width: 24, height: 24, borderRadius: 12, backgroundColor: festive.petal, alignItems: 'center', justifyContent: 'center' },
  numOn: { backgroundColor: colors.sindoor },
  vary: { marginTop: 8 },
  cards: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cat: { width: '48%', flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  catCore: { borderColor: festive.marigold },
  catWell: { width: 34, height: 34, borderRadius: 11, backgroundColor: festive.petal, alignItems: 'center', justifyContent: 'center' },
  pressedIn: { backgroundColor: colors.fill },
  cost: { marginTop: 20, padding: 14, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  costText: { marginTop: 10 },
  row: { gap: 12, paddingTop: 12, paddingBottom: 4 },
  footer: { paddingHorizontal: layout.gutter, paddingTop: 10, paddingBottom: 26 },
  gone: { marginTop: 10, marginBottom: 18 },
});
