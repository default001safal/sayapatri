import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/buttons';
import { SearchBox } from '@/components/fields';
import { Mark } from '@/components/Mark';
import { RequestRow } from '@/components/requests';
import { RequestPane } from '@/app/request/[id]';
import { LoktaGroup, TabTitle, TikaChip } from '@/components/ui';
import { adChipLabel, adShort, dateLabel, fromKey, toAD, toNepaliDigits, weekdayShort, type DateKey } from '@/lib/bs-calendar';
import { page, useVeryWide } from '@/lib/web';
import { plural } from '@/lib/format';
import { coupleName, packageFor, useBusiness, type CoupleRequest, type RequestStatus } from '@/store/business';
import { colors, layout } from '@/theme/tokens';

type Filter = 'open' | 'held' | 'booked' | 'past';
const FILTERS: { id: Filter; label: string; statuses: RequestStatus[] }[] = [
  { id: 'open', label: 'Open', statuses: ['new', 'replied', 'quoted'] },
  { id: 'held', label: 'Held', statuses: ['held'] },
  { id: 'booked', label: 'Booked', statuses: ['booked'] },
  { id: 'past', label: 'Closed', statuses: ['declined', 'cancelled'] },
];

/** Every request, filtered by where it stands and grouped by the date they asked for. */
export default function RequestsScreen() {
  const { requests, calendar, packages, country } = useBusiness();
  const ad = country !== 'NP';
  const [filter, setFilter] = useState<Filter>('open');
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const groups = useMemo(() => {
    const statuses = FILTERS.find((f) => f.id === filter)!.statuses;
    const list = requests.filter((r) => (q ? coupleName(r.couple).toLowerCase().includes(q) || dateLabel(r.dateKey).toLowerCase().includes(q) || adChipLabel(r.dateKey).toLowerCase().includes(q) : statuses.includes(r.status)));
    const by = new Map<DateKey, CoupleRequest[]>();
    [...list].sort((a, b) => a.dateKey.localeCompare(b.dateKey)).forEach((r) => by.set(r.dateKey, [...(by.get(r.dateKey) ?? []), r]));
    return [...by.entries()];
  }, [requests, filter, q]);

  const count = (f: Filter) => requests.filter((r) => FILTERS.find((x) => x.id === f)!.statuses.includes(r.status)).length;

  // With room for both, the conversation opens beside the list instead of on top of it: a vendor
  // works down the day's requests without losing their place, which is the point of a desk.
  const split = useVeryWide();
  const [openId, setOpenId] = useState<string | undefined>();
  const shown = groups.some(([, list]) => list.some((r) => r.id === openId)) ? openId : undefined;

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, split && styles.split]}>
      <ScrollView
        contentContainerStyle={[styles.content, split ? styles.listPane : page]}
        style={split ? styles.listCol : undefined}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <TabTitle
          title="Requests"
          ne="रिक्वेस्ट"
          right={<IconButton icon={searching ? 'cancel-01' : 'search-01'} label={searching ? 'Close search' : 'Search requests'} onPress={() => { setSearching(!searching); setQuery(''); }} style={styles.edge} />}
        />
        {searching ? (
          <SearchBox value={query} onChangeText={setQuery} placeholder="Search by name or date" autoFocus style={styles.search} />
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsWrap} contentContainerStyle={styles.chips}>
            {FILTERS.map((f) => (
              <TikaChip key={f.id} label={f.label} on={filter === f.id} count={count(f.id)} onPress={() => setFilter(f.id)} />
            ))}
          </ScrollView>
        )}

        {groups.length ? (
          groups.map(([key, list]) => {
            const state = calendar[key] ?? 'free';
            const d = fromKey(key);
            return (
              <LoktaGroup
                key={key}
                numeral={ad ? String(toAD(d).getDate()) : toNepaliDigits(d.day)}
                title={ad ? adChipLabel(key) : dateLabel(key)}
                sub={`${weekdayShort(key)} · ${ad ? dateLabel(key) : adShort(key)} · ${state}${list.length > 1 ? ` · ${list.length} couples` : ''}`}
                style={styles.group}>
                {list.map((r, i) => (
                  <RequestRow
                    key={r.id}
                    r={r}
                    first={i === 0}
                    showDate={false}
                    packageName={r.packageId ? packageFor(packages, r.packageId)?.name : undefined}
                    onOpen={split ? setOpenId : undefined}
                    selected={split && r.id === shown}
                  />
                ))}
              </LoktaGroup>
            );
          })
        ) : (
          <View style={styles.empty}>
            <Mark size={44} muted />
            <AppText size={15} weight="semibold" align="center">
              {q ? `No requests match “${query.trim()}”` : `No ${FILTERS.find((f) => f.id === filter)!.label.toLowerCase()} requests`}
            </AppText>
            <AppText size={14} lineHeight={20} color={colors.muted} align="center">
              {filter === 'booked' ? 'When you mark a request booked, it moves here.' : filter === 'held' ? 'Dates you hold for a family show here.' : `Families who ask for your date show up here, ${plural(2, 'grouped')} by the date they want.`}
            </AppText>
          </View>
        )}
      </ScrollView>
      {split ? (
        <View style={styles.detailCol}>
          <RequestPane id={shown} pane />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  split: { flexDirection: 'row' },
  listCol: { width: 404, flexGrow: 0, borderRightWidth: 1, borderRightColor: colors.line },
  listPane: { paddingHorizontal: layout.gutter, paddingBottom: 32, paddingRight: 16 },
  detailCol: { flex: 1, minWidth: 0, backgroundColor: colors.canvas },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 32 },
  edge: { marginRight: -10 },
  search: { marginTop: 8 },
  chipsWrap: { marginTop: 8, marginHorizontal: -layout.gutter },
  chips: { paddingHorizontal: layout.gutter, gap: 8 },
  group: { marginTop: 14 },
  empty: { marginTop: 40, paddingHorizontal: 20, alignItems: 'center', gap: 8 },
});
