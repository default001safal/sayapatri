import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Chip, PrimaryButton } from '@/components/buttons';
import { Stepper } from '@/components/controls';
import { TextField } from '@/components/fields';
import { Icon } from '@/components/Icon';
import { BackHeader, ListCard, ListRow } from '@/components/ui';
import * as api from '@/data/api';
import type { Reminder } from '@/data/api';
import { BS_MONTHS, daysInMonth, todayBs, toAD, toKey } from '@/lib/bs-calendar';
import { DEMO } from '@/lib/mode';
import { page } from '@/lib/web';
import { usePlanner } from '@/store/planner';
import { colors, layout, radius } from '@/theme/tokens';

const KINDS: [Reminder['kind'], string, string][] = [['shraddha', 'Shraddha', 'श्राद्ध'], ['birthday', 'Birthday', 'जन्मदिन'], ['anniversary', 'Anniversary', 'बिहे भएको दिन']];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The day in each of the next five years, in AD, so the server can remind without a patro. */
export function nextDates(month: number, day: number, years = 5): string[] {
  const t = todayBs();
  const out: string[] = [];
  for (let y = t.year; out.length < years && y <= t.year + years; y++) {
    const d = Math.min(day, daysInMonth(y, month));
    if (toKey({ year: y, month, day: d }) >= toKey(t)) out.push(iso(toAD({ year: y, month, day: d })));
  }
  return out;
}

/**
 * Days the family comes back for every year: a shraddha, a birthday, an anniversary. Sayapatri
 * reminds them a fortnight ahead, time to book a pandit or a cake, and again the day before.
 */
export default function RemindersScreen() {
  const toast = usePlanner((s) => s.showToast);
  const [list, setList] = useState<Reminder[]>([]);
  const [kind, setKind] = useState<Reminder['kind']>('shraddha');
  const [name, setName] = useState('');
  const [month, setMonth] = useState(todayBs().month);
  const [day, setDay] = useState(1);
  const say = (err: unknown) => toast({ text: err instanceof Error ? err.message : 'Something went wrong. Please try again.', icon: 'information-circle' });
  useEffect(() => {
    if (!DEMO) api.loadReminders().then(setList).catch(say);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const add = async () => {
    const r = { kind, name: name.trim(), month, day };
    try {
      const id = DEMO ? `${Date.now()}` : await api.addReminder(r, nextDates(month, day));
      setList((l) => [...l, { id, ...r }]);
      setName('');
      toast({ text: `We’ll remind you two weeks before ${BS_MONTHS[month - 1]} ${day}.`, icon: 'tick-02' });
    } catch (err) {
      say(err);
    }
  };
  const remove = (r: Reminder) => {
    setList((l) => l.filter((x) => x.id !== r.id));
    if (!DEMO) api.removeReminder(r.id).catch(say);
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, page]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <BackHeader title="Every year" ne="हरेक वर्ष" sub="Two weeks’ notice, and again the day before" />

        {list.length ? (
          <ListCard style={styles.block}>
            {list.map((r, i) => (
              <ListRow key={r.id} first={i === 0} icon="calendar-heart" label={`${r.name}’s ${KINDS.find((k) => k[0] === r.kind)?.[1].toLowerCase()}`} sub={`${BS_MONTHS[r.month - 1]} ${r.day} every year`}
                right={<Pressable accessibilityRole="button" accessibilityLabel={`Remove ${r.name}`} hitSlop={10} onPress={() => remove(r)}><Icon name="cancel-01" size={18} color={colors.muted} /></Pressable>} />
            ))}
          </ListCard>
        ) : null}

        <View style={styles.card}>
          <View style={styles.chips}>
            {KINDS.map(([id, en, nep]) => <Chip key={id} label={`${en} · ${nep}`} selected={kind === id} onPress={() => setKind(id)} height={40} size={14} />)}
          </View>
          <TextField label="Whose" value={name} onChangeText={setName} maxLength={60} placeholder={kind === 'shraddha' ? 'Hajurba' : 'Aama'} style={styles.field} />
          <AppText size={14} weight="semibold" style={styles.field}>Month</AppText>
          <View style={styles.chips}>
            {BS_MONTHS.map((m, i) => <Chip key={m} label={m} selected={month === i + 1} onPress={() => setMonth(i + 1)} height={36} size={13} tika={false} />)}
          </View>
          <View style={styles.dayRow}>
            <AppText size={14} weight="semibold">Day</AppText>
            <Stepper value={day} onChange={setDay} step={1} min={1} max={32} label="Day" />
          </View>
          {kind === 'shraddha' ? (
            <AppText size={13} lineHeight={18} color={colors.muted}>A shraddha follows the tithi, which moves a little each year. Give the day it fell last year; we’ll remind you early so your pandit can confirm it.</AppText>
          ) : null}
          <PrimaryButton label="Remind me" disabled={!name.trim()} onPress={add} style={styles.field} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 48 },
  block: { marginTop: 14 },
  card: { marginTop: 16, padding: 16, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  field: { marginTop: 12 },
  dayRow: { marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
