import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { MalaMark } from '@/components/MalaMark';
import { TeamBeads } from '@/components/team';
import { BackHeader, DateNumeral } from '@/components/ui';
import { getVendor, isVendor } from '@/data/vendors';
import { fromKey, toNepaliDigits } from '@/lib/bs-calendar';
import { page } from '@/lib/web';
import { formatMoney, plural } from '@/lib/format';
import { useDay } from '@/lib/place';
import { goToTab } from '@/lib/navigation';
import { malaPackage, usePlanner, type SavedMala } from '@/store/planner';
import { colors, layout, radius } from '@/theme/tokens';

const STATUS: Record<SavedMala['status'], string> = { sent: ' · sent', saved: ' · saved', draft: '' };

/** Every mala Mala has strung. Tap one to open it in Mala again. */
export default function MalaHistoryScreen() {
  const say = useDay();
  const p = usePlanner();
  const groups = (['Today', 'Earlier'] as const).map((when) => ({ when, list: p.malas.filter((m) => m.when === when) })).filter((g) => g.list.length);

  const open = (m: SavedMala) => {
    const pkg = malaPackage(m, p.guests);
    p.setMalaTurns(() => [{ id: m.id, prompt: '', request: m.request, pkg, sent: m.status === 'sent', saved: m.status === 'saved' }]);
    goToTab('/mala');
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.pad}>
        <BackHeader ne="माला" title="Your malas" sub="Everything Mala has strung for you" />
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            p.setMalaTurns(() => []);
            goToTab('/mala');
          }}
          style={({ pressed }) => [styles.new, pressed && { backgroundColor: colors.lokta }]}>
          <MalaMark size={24} />
          <AppText size={15} weight="semibold">
            Start a new mala
          </AppText>
        </Pressable>

        {groups.map(({ when, list }) => (
          <View key={when}>
            <AppText size={14} weight="semibold" color={colors.muted} style={styles.label}>
              {when}
            </AppText>
            {list.map((m) => {
              const pkg = malaPackage(m, p.guests);
              const cats = m.vendorIds.map(getVendor).filter(isVendor).map((v) => v.category);
              return (
                <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`${m.title}, ${say(m.dateKey)}, ${formatMoney(pkg.total, pkg.currency)}. Open in Mala`} onPress={() => open(m)} style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
                  <View style={styles.cardHead}>
                    <DateNumeral size={26}>{toNepaliDigits(fromKey(m.dateKey).day)}</DateNumeral>
                    <View style={[styles.flex, styles.cardTitle]}>
                      <AppText font="display" size={18} lineHeight={22} numberOfLines={1}>
                        {m.title}
                      </AppText>
                      <AppText size={12.5} color={colors.muted}>
                        {`${say(m.dateKey)} · ${m.vendorIds.length} ${plural(m.vendorIds.length, 'vendor')}${STATUS[m.status]}`}
                      </AppText>
                    </View>
                    <AppText size={14} weight="bold">
                      {formatMoney(pkg.total, pkg.currency)}
                    </AppText>
                  </View>
                  <View style={styles.beads}>
                    <TeamBeads needs={cats} booked={[]} size={32} />
                    <View style={styles.tail} />
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  pad: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingTop: 8, paddingBottom: 32 },
  new: {
    height: 52,
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  label: { marginTop: 22, marginBottom: 8 },
  card: { marginBottom: 10, padding: 14, borderRadius: radius.xl, backgroundColor: colors.fill },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { marginLeft: 6 },
  beads: { marginTop: 12, flexDirection: 'row', alignItems: 'center' },
  tail: { flex: 1, height: 1.4, backgroundColor: colors.sindoor, marginLeft: 0 },
});
