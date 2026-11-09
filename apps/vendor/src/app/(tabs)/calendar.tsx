import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Segmented } from '@/components/controls';
import { RequestRow } from '@/components/requests';
import { DateNumeral, TabTitle } from '@/components/ui';
import { CalendarKey, VendorCalendar } from '@/components/VendorCalendar';
import { adShort, dateLabel, fromKey, todayBs, toKey, toNepaliDigits, weekdayLong, type DateKey } from '@/lib/bs-calendar';
import { plural } from '@/lib/format';
import { saaitDays } from '@/lib/saait';
import { isClosed, packageFor, useBusiness, type DayState } from '@/store/business';
import { colors, layout, radius } from '@/theme/tokens';

const STATES: { value: DayState; label: string }[] = [
  { value: 'free', label: 'Free' },
  { value: 'held', label: 'Held' },
  { value: 'booked', label: 'Booked' },
  { value: 'closed', label: 'Closed' },
];

const SAID: Record<DayState, string> = {
  free: 'is free again. Couples can ask for it.',
  held: 'is held. Couples see it as taken for now.',
  booked: 'is booked. Couples see it as taken.',
  closed: 'is closed. Couples won’t be able to ask for it.',
};

/** Your patro: tap a day to see who asked for it and set it free, held, booked or closed. */
export default function CalendarScreen() {
  const { day } = useLocalSearchParams<{ day?: string }>();
  const { calendar, requests, packages, setDay, showToast } = useBusiness();

  const asked = useMemo(() => {
    const m: Record<DateKey, number> = {};
    requests.forEach((r) => {
      if (!isClosed(r.status)) m[r.dateKey] = (m[r.dateKey] ?? 0) + 1;
    });
    return m;
  }, [requests]);

  // Open on the day passed in, else the first date a couple asked for, else today.
  const start = useMemo<DateKey>(() => {
    if (day) return day;
    const today = toKey(todayBs());
    return Object.keys(asked).filter((k) => k >= today).sort()[0] ?? today;
  }, [day, asked]);
  const [selected, setSelected] = useState<DateKey>(start);
  const [view, setView] = useState(() => {
    const d = fromKey(start);
    return { year: d.year, month: d.month };
  });
  // A new day passed in (from Today's season strip) moves the calendar to it.
  const [shown, setShown] = useState(day);
  if (day && day !== shown) {
    setShown(day);
    setSelected(day);
    const d = fromKey(day);
    setView({ year: d.year, month: d.month });
  }

  const sel = fromKey(selected);
  const state = calendar[selected] ?? 'free';
  const forDay = requests.filter((r) => r.dateKey === selected && !isClosed(r.status));
  const saait = saaitDays(sel.year, sel.month).includes(sel.day);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TabTitle title="Calendar" ne="पात्रो" />
        <View style={styles.box}>
          <VendorCalendar view={view} onView={setView} states={calendar} requests={asked} selected={selected} onSelect={setSelected} />
          <CalendarKey />
        </View>

        <View style={styles.dayCard} accessibilityLabel={dateLabel(selected)}>
          <View style={styles.dayHead}>
            <DateNumeral size={26}>{toNepaliDigits(sel.day)}</DateNumeral>
            <View style={styles.flex}>
              <AppText size={15} weight="bold">{`${dateLabel(selected)} · ${weekdayLong(selected).slice(0, 3)}, ${adShort(selected)}`}</AppText>
              <AppText size={12.5} color={colors.muted}>
                {[saait ? 'Saait' : 'Not a saait day', forDay.length ? `${forDay.length} ${plural(forDay.length, 'couple')} asked` : 'No requests'].join(' · ')}
              </AppText>
            </View>
          </View>
          <Segmented
            options={STATES}
            value={state}
            onChange={(next) => {
              if (next === state) return;
              setDay(selected, next);
              showToast({ text: `${dateLabel(selected)} ${SAID[next]}`, icon: next === 'closed' ? 'calendar-remove-01' : 'calendar-03' });
            }}
            style={styles.segmented}
          />
          {forDay.length ? (
            <View style={styles.list}>
              {forDay.map((r, i) => (
                <RequestRow key={r.id} r={r} first={i === 0} showDate={false} packageName={r.packageId ? packageFor(packages, r.packageId)?.name : undefined} />
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  screen: { flex: 1, backgroundColor: colors.white },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 32 },
  box: { marginTop: 10, paddingVertical: 12, paddingHorizontal: 10, borderRadius: radius.xl, backgroundColor: colors.lokta },
  dayCard: { marginTop: 14, padding: 14, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  segmented: { marginTop: 14 },
  list: { marginTop: 6 },
});
