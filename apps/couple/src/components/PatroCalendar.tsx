import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/buttons';
import {
  adDayLabel,
  adRangeLabel,
  addMonths,
  daysInMonth,
  fromKey,
  isMonthInRange,
  isPast,
  monthLabel,
  monthLabelNe,
  toKey,
  toNepaliDigits,
  weekdayOf,
  WEEKDAYS_LONG,
  WEEKDAYS_MIN,
  type DateKey,
} from '@/lib/bs-calendar';
import { saaitDays } from '@/lib/saait';
import { usePlanner } from '@/store/planner';
import { colors } from '@/theme/tokens';

type PatroCalendarProps = {
  selected: DateKey[];
  onToggle: (key: DateKey) => void;
  /** Show the patro's wedding saait as small orange dots. */
  showSaait?: boolean;
};

/**
 * A patro month: Devanagari dates with the English date in small type beneath,
 * Saturdays in red, and a tika on each lagan date.
 */
export function PatroCalendar({ selected, onToggle, showSaait }: PatroCalendarProps) {
  // The published saait list is the wedding (bibaha) lagan; it says nothing about a pasni's day.
  const kind = usePlanner((s) => s.kind);
  showSaait = showSaait ?? kind === 'wedding';
  const first = selected[0] ? fromKey(selected[0]) : { year: 2083, month: 11 };
  const [view, setView] = useState({ year: first.year, month: first.month });
  const { year, month } = view;
  const length = daysInMonth(year, month);
  const lead = weekdayOf({ year, month, day: 1 });
  const saait = showSaait ? saaitDays(year, month) : [];

  const go = (delta: number) => {
    const next = addMonths(year, month, delta);
    if (isMonthInRange(next.year, next.month)) setView(next);
  };

  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length }, (_, i) => i + 1)];

  return (
    <View>
      <View style={styles.head}>
        <IconButton icon="arrow-left-01" label="Previous month" bordered background={colors.white} iconSize={18} strokeWidth={1.9} onPress={() => go(-1)} />
        <View style={styles.month} accessibilityRole="header">
          <AppText font="ne" weight="semibold" size={20} lineHeight={24} accessibilityLabel={monthLabel(year, month)}>
            {monthLabelNe(year, month)}
          </AppText>
          <AppText size={12} color={colors.muted}>
            {`${monthLabel(year, month)} · ${adRangeLabel(year, month)}`}
          </AppText>
        </View>
        <IconButton icon="arrow-right-01" label="Next month" bordered background={colors.white} iconSize={18} strokeWidth={1.9} onPress={() => go(1)} />
      </View>

      <View style={styles.weekdays} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {WEEKDAYS_MIN.map((w, i) => (
          <AppText key={w} size={12} weight="semibold" color={i === 6 ? colors.sindoor : colors.muted} align="center" style={styles.col}>
            {w}
          </AppText>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((day, i) => {
          if (day === null) return <View key={`b${i}`} style={styles.col} />;
          const date = { year, month, day };
          const key = toKey(date);
          const wd = (lead + day - 1) % 7;
          const on = selected.includes(key);
          const isSaait = saait.includes(day);
          const past = isPast(date);
          const label = `${monthLabel(year, month).split(' ')[0]} ${day}, ${WEEKDAYS_LONG[wd]}${on ? ', picked' : ''}${isSaait ? ', saait' : ''}`;
          return (
            <View key={key} style={styles.col}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={label}
                aria-selected={on} aria-disabled={past}
                disabled={past}
                onPress={() => onToggle(key)}
                style={({ pressed }) => [
                  styles.day,
                  on && { backgroundColor: colors.tint },
                  pressed && !on && { backgroundColor: colors.lokta },
                  past && { opacity: 0.35 },
                ]}>
                <AppText
                 
                  font="ne"
                  weight={on ? 'semibold' : 'medium'}
                  size={17}
                  lineHeight={19}
                  color={wd === 6 ? colors.sindoor : colors.ink}>
                  {toNepaliDigits(day)}
                </AppText>
                <AppText size={9.5} lineHeight={12} color={colors.muted}>
                  {adDayLabel(date)}
                </AppText>
                {on ? <View style={styles.tika} /> : null}
                {isSaait && !on ? <View style={styles.saait} /> : null}
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function CalendarLegend() {
  const kind = usePlanner((s) => s.kind);
  return (
    <View style={styles.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.legendItem}>
        <View style={[styles.dot, { width: 7, height: 7, backgroundColor: colors.sindoor }]} />
        <AppText size={12.5} color={colors.muted}>
          {kind === 'wedding' ? 'Your lagan' : 'Picked'}
        </AppText>
      </View>
      {kind === 'wedding' ? (
        <View style={styles.legendItem}>
          <View style={[styles.dot, { width: 5, height: 5, backgroundColor: colors.marigoldDeep }]} />
          <AppText size={12.5} color={colors.muted}>
            Wedding saait in the patro
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  month: { alignItems: 'center' },
  weekdays: { marginTop: 10, flexDirection: 'row' },
  grid: { marginTop: 4, flexDirection: 'row', flexWrap: 'wrap', rowGap: 2 },
  col: { width: `${100 / 7}%`, alignItems: 'center' },
  day: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tika: { position: 'absolute', top: 5, right: 5, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.sindoor },
  saait: { position: 'absolute', bottom: 1, width: 4, height: 4, borderRadius: 2, backgroundColor: colors.marigoldDeep },
  legend: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 18 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { borderRadius: 4 },
});
