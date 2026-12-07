import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { BackHeader } from '@/components/ui';
import { CATEGORIES, CATEGORY_GROUPS, NEW_CATEGORIES, offers, useVendors } from '@/data/vendors';
import { servingPlace, shippingTo, usePlace } from '@/lib/place';
import { page } from '@/lib/web';
import { getEvent } from '@/data/events';
import { usePlanner } from '@/store/planner';
import { colors, layout, radius } from '@/theme/tokens';

/** Everyone a wedding needs: every kind of vendor, grouped, with how many work this place. */
export default function CategoriesScreen() {
  const kind = usePlanner((s) => s.kind);
  const all = useVendors();
  const place = usePlace();
  const here = [...servingPlace(all, place), ...(place.abroad ? shippingTo(all, place) : [])];
  const count = (id: string) => here.filter((v) => offers(v, id)).length;

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={[styles.head, page]}>
        <BackHeader
          ne="सबै किसिम"
          title={`Everyone your ${getEvent(kind).noun} needs`}
          sub={`${CATEGORIES.length} kinds of vendors · ${place.abroad ? `around ${place.city}` : place.city}`}
        />
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        {CATEGORY_GROUPS.map((g) => (
          <View key={g.id} style={styles.group}>
            <View style={styles.groupHead}>
              <AppText size={15} weight="bold" accessibilityRole="header">
                {g.label}
              </AppText>
              <AppText font="ne" weight="semibold" size={13} color={colors.sindoor}>
                {g.ne}
              </AppText>
            </View>
            <View style={styles.grid}>
              {CATEGORIES.filter((c) => c.group === g.id).map((c) => {
                const n = count(c.id);
                return (
                  <Pressable
                    key={c.id}
                    accessibilityRole="link"
                    accessibilityLabel={`${c.label}${n ? `, ${n} here` : ''}${NEW_CATEGORIES.has(c.id) ? ', new' : ''}`}
                    onPress={() => router.push({ pathname: '/browse', params: { category: c.id } })}
                    style={({ pressed }) => [styles.tile, pressed && { opacity: 0.8 }]}>
                    {NEW_CATEGORIES.has(c.id) ? (
                      <View style={styles.newBadge}>
                        <AppText size={10.5} weight="bold" color="#8A4B0F">
                          New
                        </AppText>
                      </View>
                    ) : null}
                    <Icon name={c.icon} size={26} color={colors.sindoor} strokeWidth={1.5} />
                    <View>
                      <AppText size={13.5} lineHeight={16} weight="bold">
                        {c.label}
                      </AppText>
                      <AppText font="neBody" size={12} lineHeight={16} color={colors.muted}>
                        {n ? `${c.ne} · ${n}` : c.ne}
                      </AppText>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.lokta },
  head: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 32 },
  group: { marginTop: 20 },
  groupHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '31.5%', flexGrow: 1, maxWidth: '33%', minHeight: 104, padding: 12, borderRadius: radius.md, backgroundColor: colors.white, gap: 8 },
  newBadge: { position: 'absolute', top: 8, right: 8, height: 18, paddingHorizontal: 6, borderRadius: 9, backgroundColor: colors.tint, justifyContent: 'center' },
});
