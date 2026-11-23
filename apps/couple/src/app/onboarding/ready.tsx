import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/buttons';
import { Icon } from '@/components/Icon';
import { useColumnWidth } from '@/components/decor';
import { LaganCard } from '@/components/LaganCard';
import { MalaMark } from '@/components/MalaMark';
import { Mark } from '@/components/Mark';
import { getCategory, useVendors, vendorCurrency } from '@/data/vendors';
import { money } from '@/data/world';
import { freeCount } from '@/lib/availability';
import { dateLabel } from '@/lib/bs-calendar';
import { formatMoney } from '@/lib/format';
import { buildPackage, readPrompt } from '@/lib/mala';
import { servingPlace, usePlace } from '@/lib/place';
import { completeOnboarding } from '@/data/sync';
import { greetName, usePlanner } from '@/store/planner';
import { colors, radius } from '@/theme/tokens';

const DHAKA = require('../../../assets/images/dhaka-tone.png');

/** The finale: your lagan card, then Mala, inline, with a first mala for the best date. Leads to Home or Mala. */
export default function ReadyScreen() {
  const insets = useSafeAreaInsets();
  const width = useColumnWidth();
  const planner = usePlanner();
  const { needs, setMalaTurns, rememberMala } = planner;
  const place = usePlace();
  const laganDates = place.dates;
  const guests = place.celebration?.guests ?? planner.guests;
  const [saving, setSaving] = useState(false);
  /** Saves the wedding (outside demo mode), then opens the app at `to`. */
  const finish = async (to: '/mala' | '/') => {
    if (saving) return;
    setSaving(true);
    const ok = await completeOnboarding();
    setSaving(false);
    if (ok) router.replace(to);
  };
  const VENDORS = useVendors();
  const free = servingPlace(VENDORS, place).filter((v) => freeCount(v, laganDates) > 0).length;
  const request = { ...readPrompt('', laganDates, needs, { celebrationId: place.celebration?.id, place: { country: place.country, city: place.city } }), title: 'Your first mala' };
  const pkg = buildPackage(request, guests);
  const shown = pkg.items.slice(0, 3);
  const more = pkg.items.length - shown.length;

  const openMala = () => {
    setMalaTurns(() => [{ id: 'first-mala', prompt: '', request, pkg, sent: false, saved: false }]);
    rememberMala({ id: 'first-mala', title: pkg.title, dateKey: pkg.dateKey, vendorIds: pkg.items.map((i) => i.vendor.id), request, status: 'draft', when: 'Today' });
    finish('/mala');
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <Image source={DHAKA} accessible={false} style={[styles.dhaka, { width, height: (width * 400) / 390 }]} contentFit="cover" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.brand} accessible accessibilityLabel="Sayapatri">
          <Mark size={44} />
          <AppText font="ne" weight="semibold" size={32} lineHeight={38}>
            सयपत्री
          </AppText>
        </View>
        <AppText font="ne" weight="semibold" size={16} lineHeight={21} color={colors.sindoor} style={styles.eyebrow}>
          शुभकामना!
        </AppText>
        <AppText font="display" size={28} lineHeight={32} accessibilityRole="header" style={styles.title}>
          {`Your plan is ready, ${greetName(planner)}`}
        </AppText>
        <View style={styles.card}>
          <LaganCard />
        </View>

        <AppText size={15} lineHeight={22} style={styles.lead}>
          <AppText size={15} weight="bold">{`${free} verified vendors`}</AppText>
          {pkg.items.length ? ' are free on your dates.' : ' are free on your dates. Ask Mala for a team whenever you’re ready.'}
        </AppText>

        {pkg.items.length ? (
          // One card for Mala's first team: who it's for, what's in it at a glance, and the total.
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Mala strung ${pkg.items.length} vendors for ${dateLabel(pkg.dateKey)}, ${formatMoney(pkg.total, pkg.currency)}. Open mala`}
            onPress={openMala}
            style={({ pressed }) => [styles.mala, pressed && { opacity: 0.85 }]}>
            <View style={styles.malaTop}>
              <MalaMark size={28} />
              <View style={styles.flex}>
                <AppText size={16} lineHeight={21} weight="semibold">
                  Your first mala
                </AppText>
                <AppText size={13} lineHeight={18} color={colors.muted}>
                  {`${pkg.items.length} vendors for ${dateLabel(pkg.dateKey).replace(/ /g, '\u00A0')}, strung by Mala`}
                </AppText>
              </View>
              <Icon name="arrow-right-01" size={18} color={colors.sindoor} strokeWidth={2} />
            </View>
            <View style={styles.list}>
              {shown.map(({ vendor, amount }) => (
                <View key={vendor.id} style={styles.item}>
                  <View style={styles.well}>
                    <Icon name={getCategory(vendor.category).icon} size={16} color={colors.sindoor} strokeWidth={1.6} />
                  </View>
                  <AppText size={14.5} weight="semibold" numberOfLines={1} style={styles.flex}>
                    {vendor.name}
                  </AppText>
                  <AppText size={13.5} color={colors.muted}>
                    {money(amount, vendorCurrency(vendor))}
                  </AppText>
                </View>
              ))}
            </View>
            <View style={styles.total}>
              <AppText size={13.5} color={colors.muted} style={styles.flex}>
                {more > 0 ? `+ ${more} more` : 'Total'}
              </AppText>
              <AppText size={17} lineHeight={22} weight="bold">
                {formatMoney(pkg.total, pkg.currency)}
              </AppText>
            </View>
          </Pressable>
        ) : null}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 32 }]}>
        <PrimaryButton label={saving ? 'Saving your plan…' : 'See my wedding team'} disabled={saving} onPress={() => finish('/')} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.lokta },
  dhaka: { position: 'absolute', top: 0, left: 0 },
  content: { paddingTop: 40, paddingHorizontal: 20, paddingBottom: 24 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eyebrow: { marginTop: 18 },
  title: { marginTop: 2, letterSpacing: -0.28 },
  card: { marginTop: 18 },
  lead: { marginTop: 24 },
  mala: { marginTop: 12, padding: 16, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.line },
  malaTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  list: { marginTop: 12, borderTopWidth: 1, borderTopColor: colors.lineSoft },
  item: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  total: { marginTop: 12, flexDirection: 'row', alignItems: 'center' },
  well: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.lokta, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: 20, paddingTop: 12 },
});
