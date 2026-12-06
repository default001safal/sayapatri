import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/buttons';
import { Icon } from '@/components/Icon';
import { Cover, PackageCard, unitLabel } from '@/components/listing';
import { getCategory } from '@/data/categories';
import { money } from '@/data/world';
import { goBack } from '@/lib/navigation';
import { page } from '@/lib/web';
import { fromLabel, packageTotal, useBusiness } from '@/store/business';
import { colors, layout, radius } from '@/theme/tokens';

/** Your listing as a couple sees it in the Sayapatri app, with a 300-guest estimate on each package. */
export default function PreviewScreen() {
  const b = useBusiness();
  const cat = getCategory(b.category);
  const v = b.verification;
  const guests = 300;

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.bar}>
        <IconButton icon="arrow-left-01" label="Back" onPress={() => goBack('/business')} />
        <AppText size={14} weight="semibold" color={colors.muted} style={styles.flex}>
          As couples see it
        </AppText>
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <Cover height={220} style={styles.cover} />
        <View style={styles.body}>
          <AppText font="ne" weight="semibold" size={14} color={colors.sindoor}>
            {cat.ne}
          </AppText>
          <AppText font="display" size={26} lineHeight={32} accessibilityRole="header">
            {b.name}
          </AppText>
          <AppText size={14} color={colors.muted}>{`${b.place || b.area}${b.category === 'venue' ? ` · up to ${b.capacity} guests` : ''}`}</AppText>
          <View style={styles.badges}>
            {v.status === 'approved' ? (
              <View style={[styles.badge, { backgroundColor: colors.greenBg }]}>
                <Icon name="checkmark-badge-01" size={14} color={colors.green} strokeWidth={1.8} />
                <AppText size={12.5} weight="bold" color={colors.green}>{`Verified ${v.badge ?? ''}`}</AppText>
              </View>
            ) : (
              <View style={[styles.badge, { backgroundColor: colors.bookedBg }]}>
                <Icon name="clock-01" size={14} color={colors.muted} strokeWidth={1.8} />
                <AppText size={12.5} weight="bold" color={colors.muted}>
                  Hidden from couples until verified
                </AppText>
              </View>
            )}
            <View style={[styles.badge, { backgroundColor: colors.lokta }]}>
              <AppText size={12.5} weight="bold">
                {fromLabel(b.packages, b.prices, b.currency)}
              </AppText>
            </View>
          </View>

          {b.about ? (
            <AppText size={15} lineHeight={22} style={styles.about}>
              {b.about}
            </AppText>
          ) : null}

          {b.packages.length ? (
            <>
              <AppText size={17} weight="bold" style={styles.section}>
                Packages
              </AppText>
              <View style={styles.list}>
                {b.packages.map((p) => (
                  <PackageCard key={p.id} pkg={p} estimate={p.unit !== 'event' ? `About ${money(packageTotal(p, guests), b.currency)} for ${guests} guests` : undefined} />
                ))}
              </View>
            </>
          ) : null}

          {b.prices.length ? (
            <>
              <AppText size={17} weight="bold" style={styles.section}>
                {b.packages.length ? 'Extras' : 'Prices'}
              </AppText>
              <View style={styles.prices}>
                {b.prices.map((p, i) => (
                  <View key={p.id} style={[styles.priceRow, i > 0 && styles.rule]}>
                    <View style={styles.flex}>
                      <AppText size={15} weight="semibold">
                        {p.label}
                      </AppText>
                      {p.note ? (
                        <AppText size={12.5} color={colors.muted}>
                          {p.note}
                        </AppText>
                      ) : null}
                    </View>
                    <AppText size={15} weight="bold">{money(p.amount, b.currency)}</AppText>
                    <AppText size={12} color={colors.muted}>
                      {unitLabel(p.unit)}
                    </AppText>
                  </View>
                ))}
              </View>
            </>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  bar: { minHeight: 52, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 4, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  content: { paddingBottom: 40 },
  cover: {},
  body: { paddingHorizontal: layout.gutter, paddingTop: 16 },
  badges: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badge: { height: 28, paddingHorizontal: 10, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 5 },
  about: { marginTop: 16 },
  section: { marginTop: 24, marginBottom: 10 },
  list: { gap: 10 },
  prices: { paddingHorizontal: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line },
  priceRow: { minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  rule: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
});
