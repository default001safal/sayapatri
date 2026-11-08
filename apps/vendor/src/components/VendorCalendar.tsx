import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/buttons';
import { adDayLabel, adRangeLabel, addMonths, daysInMonth, isMonthInRange, monthLabel, monthLabelNe, toKey, toNepaliDigits, weekdayOf, WEEKDAYS_MIN, type DateKey } from '@/lib/bs-calendar';
import { saaitDays } from '@/lib/saait';
import type { DayState } from '@/store/business';
import { colors } from '@/theme/tokens';

const FILL: Record<DayState, { bg: string; fg: string; border?: string }> = {
  free: { bg: colors.white, fg: colors.ink },
  booked: { bg: colors.sindoor, fg: colors.white },
  held: { bg: colors.tint, fg: colors.ink, border: colors.marigold },
  closed: { bg: colors.bookedBg, fg: colors.placeholder },
};

/**
 * The vendor's patro: every day of a BS month with its state (booked, held, closed, free), the patro's
 * saait days as orange dots, and how many couples asked about each day.
 */
export function VendorCalendar({
  view,
  onView,
  states,
  requests,
  selected,
  onSelect,
}: {
  view: { year: number; month: number };
  onView: (v: { year: number; month: number }) => void;
  states: Record<DateKey, DayState>;
  requests: Record<DateKey, number>;
  selected?: DateKey;
  onSelect: (key: DateKey) => void;
}) {
  const { year, month } = view;
  const lead = weekdayOf({ year, month, day: 1 });
  const length = daysInMonth(year, month);
  const saait = saaitDays(year, month);
  const go = (d: number) => {
    const next = addMonths(year, month, d);
    if (isMonthInRange(next.year, next.month)) onView(next);
  };
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length }, (_, i) => i + 1)];

  return (
    <View>
      <View style={styles.head}>
        <IconButton icon="arrow-left-01" label="Previous month" background={colors.white} iconSize={18} strokeWidth={1.9} onPress={() => go(-1)} />
        <View style={styles.month} accessibilityRole="header">
          <AppText font="ne" weight="semibold" size={20} lineHeight={24} accessibilityLabel={monthLabel(year, month)}>
            {monthLabelNe(year, month)}
          </AppText>
          <AppText size={12} color={colors.muted}>{`${adRangeLabel(year, month)} · ${saait.length} saait days`}</AppText>
        </View>
        <IconButton icon="arrow-right-01" label="Next month" background={colors.white} iconSize={18} strokeWidth={1.9} onPress={() => go(1)} />
      </View>
      <View style={styles.weekdays} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {WEEKDAYS_MIN.map((w) => (
          <AppText key={w} size={11.5} weight="semibold" color={colors.muted} align="center" style={styles.col}>
            {w}
          </AppText>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((day, i) => {
          if (day === null) return <View key={`b${i}`} style={styles.col} />;
          const date = { year, month, day };
          const key = toKey(date);
          const state = states[key] ?? 'free';
          const f = FILL[state];
          const asks = requests[key] ?? 0;
          const on = key === selected;
          return (
            <View key={key} style={styles.col}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${monthLabel(year, month).split(' ')[0]} ${day}, ${state}${asks ? `, ${asks} requests` : ''}${saait.includes(day) ? ', saait' : ''}`}
                accessibilityState={{ selected: on }}
                onPress={() => onSelect(key)}
                style={[styles.day, { backgroundColor: f.bg }, f.border && { borderWidth: 1.5, borderColor: f.border }, on && styles.dayOn]}>
                <AppText font="ne" weight="semibold" size={16} lineHeight={19} color={f.fg} style={state === 'closed' && styles.struck}>
                  {toNepaliDigits(day)}
                </AppText>
                <AppText size={9} lineHeight={11} color={state === 'booked' ? 'rgba(255,255,255,0.8)' : colors.muted}>
                  {adDayLabel(date)}
                </AppText>
                {saait.includes(day) ? <View style={[styles.saait, state === 'booked' && { backgroundColor: colors.marigold }]} /> : null}
                {asks && state !== 'booked' ? (
                  <View style={styles.asks}>
                    <AppText size={9} lineHeight={11} weight="bold" color={colors.white}>
                      {String(asks)}
                    </AppText>
                  </View>
                ) : null}
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function CalendarKey() {
  const item = (swatch: object, label: string) => (
    <View style={styles.keyItem}>
      <View style={[styles.swatch, swatch]} />
      <AppText size={12} color={colors.muted}>
        {label}
      </AppText>
    </View>
  );
  return (
    <View style={styles.key} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {item({ backgroundColor: colors.sindoor }, 'Booked')}
      {item({ backgroundColor: colors.tint, borderWidth: 1.5, borderColor: colors.marigold }, 'Held')}
      {item({ backgroundColor: colors.bookedBg }, 'Closed')}
      {item({ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.marigoldDeep }, 'Saait')}
      {item({ width: 12, height: 12, borderRadius: 6, backgroundColor: colors.sindoor }, 'Requests')}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  month: { alignItems: 'center' },
  weekdays: { marginTop: 10, flexDirection: 'row' },
  grid: { marginTop: 4, flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 },
  col: { width: `${100 / 7}%`, alignItems: 'center' },
  day: { width: 44, height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dayOn: { borderWidth: 1.5, borderColor: colors.ink },
  struck: { textDecorationLine: 'line-through' },
  saait: { position: 'absolute', top: 4, right: 5, width: 5, height: 5, borderRadius: 3, backgroundColor: colors.marigoldDeep },
  asks: { position: 'absolute', top: -4, left: -3, minWidth: 15, height: 15, paddingHorizontal: 3, borderRadius: 8, borderWidth: 1.5, borderColor: colors.lokta, backgroundColor: colors.sindoor, alignItems: 'center', justifyContent: 'center' },
  key: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  keyItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 12, height: 12, borderRadius: 4 },
});
