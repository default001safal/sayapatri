import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { SearchBox } from '@/components/fields';
import { Icon } from '@/components/Icon';
import { BackHeader, ListCard, ListRow } from '@/components/ui';
import * as api from '@/data/api';
import type { Partner } from '@/data/api';
import { getCategory } from '@/data/categories';
import { DEMO } from '@/lib/mode';
import { page } from '@/lib/web';
import { useBusiness } from '@/store/business';
import { colors, layout, radius } from '@/theme/tokens';

/**
 * Vendors you work with: the caterer you always recommend, the decorator you trust. Families who
 * book you see them on your page, and see them first when they look for that kind of vendor.
 */
export default function PartnersScreen() {
  const b = useBusiness();
  const [list, setList] = useState<Partner[] | null>(DEMO ? [] : null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Partner[]>([]);
  const say = (err: unknown) => b.showToast({ text: err instanceof Error ? err.message : 'Something went wrong. Please try again.', icon: 'information-circle' });

  useEffect(() => {
    if (DEMO || !b.vendorId) return;
    api.loadPartners(b.vendorId).then(setList).catch(say);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b.vendorId]);
  useEffect(() => {
    if (DEMO || !b.vendorId) return;
    const id = b.vendorId;
    const t = setTimeout(() => api.findVendors(q, id).then(setFound).catch(() => setFound([])), 300);
    return () => clearTimeout(t);
  }, [q, b.vendorId]);

  const add = async (p: Partner) => {
    if (list?.some((x) => x.id === p.id)) return;
    setList((l) => [...(l ?? []), p]);
    setQ('');
    if (!DEMO && b.vendorId) await api.addPartner(b.vendorId, p.id).catch((err) => { say(err); setList((l) => l?.filter((x) => x.id !== p.id) ?? null); });
  };
  const remove = async (p: Partner) => {
    setList((l) => l?.filter((x) => x.id !== p.id) ?? null);
    if (!DEMO && b.vendorId) await api.removePartner(b.vendorId, p.id).catch(say);
  };
  const results = found.filter((f) => !list?.some((x) => x.id === f.id));

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, page]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <BackHeader title="Vendors you work with" ne="सँगै काम गर्ने" sub={`${list?.length ?? 0} of 20`} />
        <AppText size={14.5} lineHeight={21} color={colors.muted} style={styles.lead}>
          Name the caterers, decorators and photographers you trust. Families see them on your page, and once they book you, they see them first when they look for that kind of vendor.
        </AppText>

        <SearchBox value={q} onChangeText={setQ} placeholder="Search Sayapatri by business name" style={styles.search} />
        {results.length ? (
          <ListCard style={styles.list}>
            {results.map((p, i) => (
              <ListRow key={p.id} first={i === 0} icon={getCategory(p.category).icon} label={p.name} sub={`${getCategory(p.category).label} · ${p.area}`}
                right={<Icon name="add-01" size={18} color={colors.sindoor} strokeWidth={2} />} onPress={() => add(p)} />
            ))}
          </ListCard>
        ) : q.trim().length >= 2 ? (
          <AppText size={13.5} color={colors.muted} style={styles.list}>
            Nobody by that name is live on Sayapatri yet. Send them your link: they can list for free.
          </AppText>
        ) : null}

        <AppText size={16} weight="bold" style={styles.section}>
          Your list
        </AppText>
        {list === null ? (
          <ActivityIndicator color={colors.sindoor} />
        ) : list.length ? (
          <ListCard>
            {list.map((p, i) => (
              <ListRow key={p.id} first={i === 0} icon={getCategory(p.category).icon} label={p.name} sub={`${getCategory(p.category).label} · ${p.area}`}
                right={
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${p.name}`} hitSlop={10} onPress={() => remove(p)} style={styles.remove}>
                    <Icon name="delete-02" size={18} color={colors.muted} strokeWidth={1.8} />
                  </Pressable>
                } />
            ))}
          </ListCard>
        ) : (
          <View style={styles.empty}>
            <AppText size={14} color={colors.muted}>Nobody yet. A family planning a pasni needs six kinds of vendor: the ones you name come first.</AppText>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 40 },
  lead: { marginTop: 10 },
  search: { marginTop: 16 },
  list: { marginTop: 10 },
  section: { marginTop: 24, marginBottom: 8 },
  remove: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  empty: { padding: 16, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
});
