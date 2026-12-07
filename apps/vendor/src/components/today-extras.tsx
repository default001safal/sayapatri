import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/buttons';
import { Icon } from '@/components/Icon';
import * as api from '@/data/api';
import type { Demand } from '@/data/api';
import { addMonths, dateLabel, monthName, toKey, todayBs, weekdayShort, type DateKey } from '@/lib/bs-calendar';
import { plural } from '@/lib/format';
import { DEMO } from '@/lib/mode';
import { saaitDays } from '@/lib/saait';
import { track } from '@/lib/track';
import { useBusiness } from '@/store/business';
import { colors, radius } from '@/theme/tokens';

const CEREMONY: Record<string, [string, string]> = {
  wedding: ['wedding', 'weddings'], pasni: ['pasni', 'pasnis'], bratabandha: ['bratabandha', 'bratabandhas'], housewarming: ['griha pravesh', 'griha pravesh'],
  birthday: ['birthday', 'birthdays'], puja: ['puja', 'pujas'], rites: ['rites', 'rites'], other: ['other ceremony', 'other ceremonies'],
};
const STALE_DAYS = 7;

/** The next few saait days from today, across months. */
export function comingSaait(count = 6): DateKey[] {
  const t = todayBs();
  const out: DateKey[] = [];
  for (let i = 0; i < 12 && out.length < count; i++) {
    const { year, month } = addMonths(t.year, t.month, i);
    for (const day of saaitDays(year, month)) {
      const key = toKey({ year, month, day });
      if (key >= toKey(t) && out.length < count) out.push(key);
    }
  }
  return out;
}

/**
 * Today's two cards from the gameplan: whether the calendar is still right (shown when nobody has
 * touched it in a week), and how many families on the waitlist are planning near this business.
 */
export function TodayExtras() {
  const b = useBusiness();
  // Stale: nobody has touched the calendar in a week. Worked out when it loads, not on every render.
  const [stale, setStale] = useState(DEMO);
  const [demand, setDemand] = useState<Demand[]>(DEMO ? [{ ceremony: 'wedding', month: '2083-11', families: 14 }, { ceremony: 'pasni', month: '2083-10', families: 5 }] : []);
  const [newAsks, setNewAsks] = useState(0);
  useEffect(() => {
    if (DEMO || !b.vendorId) return;
    api.loadLinkInfo(b.vendorId).then((i) => setStale(!i.calendarUpdatedAt || Date.now() - new Date(i.calendarUpdatedAt).getTime() > STALE_DAYS * 86400000)).catch(() => undefined);
    api.loadDemand().then(setDemand).catch(() => undefined);
    api.loadLinkAsks(b.vendorId).then((a) => setNewAsks(a.filter((x) => x.status === 'new').length)).catch(() => undefined);
  }, [b.vendorId]);

  return (
    <>
      {newAsks ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/link')} style={({ pressed }) => [styles.card, styles.asks, pressed && { opacity: 0.88 }]}>
          <Icon name="share-08" size={20} color={colors.sindoor} strokeWidth={1.8} />
          <View style={styles.flex}>
            <AppText size={14.5} weight="bold">{`${newAsks} ${plural(newAsks, 'family', 'families')} asked from your link`}</AppText>
            <AppText size={13} color={colors.muted}>They’re waiting for a call or a message</AppText>
          </View>
          <Icon name="arrow-right-01" size={16} color={colors.muted} strokeWidth={2} />
        </Pressable>
      ) : null}
      {stale ? <CalendarCheck onDone={() => setStale(false)} /> : null}
      <DemandCard demand={demand} />
    </>
  );
}

function CalendarCheck({ onDone }: { onDone: () => void }) {
  const { calendar, setDay, showToast } = useBusiness();
  const days = useMemo(() => comingSaait(6), []);
  const [busy, setBusy] = useState(false);
  if (!days.length) return null;
  const confirm = async () => {
    setBusy(true);
    track('calendar_confirmed');
    try {
      if (!DEMO) await api.confirmCalendar();
      onDone();
      showToast({ text: 'Thanks. Families see your calendar as up to date.', icon: 'tick-02' });
    } catch (err) {
      showToast({ text: err instanceof Error ? err.message : 'Something went wrong. Please try again.', icon: 'information-circle' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.card}>
      <AppText size={15} weight="bold">Is your calendar still right?</AppText>
      <AppText size={13.5} lineHeight={19} color={colors.muted}>
        Families choose by who’s free on their date. Tap a day you’ve booked elsewhere, then say it’s right.
      </AppText>
      <View style={styles.days}>
        {days.map((k) => {
          const taken = (calendar[k] ?? 'free') !== 'free';
          return (
            <Pressable
              key={k}
              accessibilityRole="button"
              aria-pressed={taken}
              accessibilityLabel={`${dateLabel(k)}, ${taken ? 'booked' : 'free'}`}
              onPress={() => setDay(k, taken ? 'free' : 'booked')}
              style={[styles.day, taken && styles.dayTaken]}>
              <AppText size={13} weight="bold" color={taken ? colors.white : colors.ink}>{dateLabel(k)}</AppText>
              <AppText size={11.5} color={taken ? colors.white : colors.muted}>{`${weekdayShort(k)} · ${taken ? 'Booked' : 'Free'}`}</AppText>
            </Pressable>
          );
        })}
      </View>
      <PrimaryButton label={busy ? 'Saving…' : 'It’s right'} disabled={busy} onPress={confirm} height={46} />
    </View>
  );
}

function DemandCard({ demand }: { demand: Demand[] }) {
  const total = demand.reduce((n, d) => n + d.families, 0);
  if (!total) return null;
  const byKind = Object.entries(demand.reduce<Record<string, number>>((m, d) => ((m[d.ceremony ?? 'other'] = (m[d.ceremony ?? 'other'] ?? 0) + d.families), m), {}))
    .sort((a, b) => b[1] - a[1]).slice(0, 3)
    .map(([k, n]) => `${n} ${(CEREMONY[k] ?? CEREMONY.other)[n === 1 ? 0 : 1]}`);
  const months = Object.entries(demand.reduce<Record<string, number>>((m, d) => (d.month ? ((m[d.month] = (m[d.month] ?? 0) + d.families), m) : m), {}))
    .sort((a, b) => b[1] - a[1])[0];
  return (
    <View style={styles.card}>
      <AppText size={13} weight="semibold" color={colors.marigoldDeep}>Families planning near you</AppText>
      <AppText size={22} weight="bold">{`${total} ${plural(total, 'family', 'families')}`}</AppText>
      <AppText size={13.5} lineHeight={19} color={colors.muted}>
        {`${byKind.join(', ')}${months ? `. Busiest month: ${monthName(Number(months[0].slice(5)))}` : ''}. They’re on the list for when families open; keep your calendar and prices ready.`}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { marginTop: 12, padding: 16, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, gap: 8 },
  asks: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.tint },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 4 },
  day: { width: '31%', flexGrow: 1, minHeight: 52, padding: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.canvas, justifyContent: 'center' },
  dayTaken: { backgroundColor: colors.sindoor, borderColor: colors.sindoor },
});
