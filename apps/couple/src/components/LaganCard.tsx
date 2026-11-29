import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, G, Line } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { adShort, BS_MONTHS_NE, datesSentence, fromKey, toAD, toNepaliDigits, weekdayShort, type DateKey } from '@/lib/bs-calendar';
import { datesTitle, getEvent } from '@/data/events';
import { usePlanner } from '@/store/planner';
import { colors, festive as fest } from '@/theme/tokens';

/** A hairline of dashes, for dividers inside outlined cards. */
export function DashedLine({ vertical = false, length }: { vertical?: boolean; length: number }) {
  return vertical ? (
    <Svg width={1} height={length}>
      <Line x1={0.5} y1={0} x2={0.5} y2={length} stroke={colors.paperDash} strokeWidth={1} strokeDasharray="3 3" />
    </Svg>
  ) : (
    <Svg width="100%" height={1}>
      <Line x1={0} y1={0.5} x2="100%" y2={0.5} stroke={colors.paperDash} strokeWidth={1} strokeDasharray="3 3" />
    </Svg>
  );
}

/** Whole days from today to a lagan date (negative once it has passed). */
function daysAway(key: DateKey): number {
  const then = new Date(toAD(fromKey(key))).setHours(0, 0, 0, 0);
  return Math.round((then - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
}

function countdown(n: number): string {
  if (n < 0) return 'Passed';
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  return `in ${n} days`;
}

const RING = 96;
const C = RING / 2;
const PETALS = Array.from({ length: 16 }, (_, i) => i * 22.5);

/** Two rings of pointed petals: pale ones behind, set half a step round, marigold ones in front. */
function Lotus({ marigold }: { marigold: string }) {
  return (
    <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
      {/* A petal-shaped shadow: the back ring again, faintly, a little lower. */}
      <G y={2}>
        {PETALS.map((a) => (
          <G key={`s${a}`} rotation={a + 11.25} origin={`${C}, ${C}`}>
            <Ellipse cx={C} cy={10} rx={6} ry={11} fill="rgba(107, 15, 26, 0.08)" />
          </G>
        ))}
      </G>
      {PETALS.map((a) => (
        <G key={`b${a}`} rotation={a + 11.25} origin={`${C}, ${C}`}>
          <Ellipse cx={C} cy={10} rx={6} ry={11} fill={fest.petal} stroke={marigold} strokeWidth={1.2} />
        </G>
      ))}
      {PETALS.map((a) => (
        <G key={`f${a}`} rotation={a} origin={`${C}, ${C}`}>
          <Ellipse cx={C} cy={14} rx={5.5} ry={10} fill={marigold} />
        </G>
      ))}
      <Circle cx={C} cy={C} r={31} fill={colors.white} />
      <Circle cx={C} cy={C} r={27.5} fill="none" stroke={fest.maroon} strokeWidth={1} opacity={0.35} />
    </Svg>
  );
}

/** One lagan date at the heart of a lotus, with a chip saying how far off it is. */
export function DateMedallion({ dateKey, festive: f }: { dateKey: DateKey; festive?: boolean }) {
  const { day, month } = fromKey(dateKey);
  return (
    <View style={styles.medallion}>
      <View style={styles.ring}>
        <Lotus marigold={f ? fest.marigold : colors.marigold} />
        <AppText font="neBody" weight="semibold" size={11} lineHeight={13} color={colors.sindoor}>
          {BS_MONTHS_NE[month - 1]}
        </AppText>
        <AppText font="ne" weight="semibold" size={27} lineHeight={30} color={f ? fest.maroon : colors.sindoor}>
          {toNepaliDigits(day)}
        </AppText>
      </View>
      <View style={[styles.chip, f && { backgroundColor: fest.maroon }]}>
        <AppText size={12} lineHeight={16} weight="bold" color={f ? fest.onMaroon : colors.white}>
          {countdown(daysAway(dateKey))}
        </AppText>
      </View>
      <AppText size={12} lineHeight={16} weight="semibold" color={f ? fest.ink : colors.ink} style={styles.when}>
        {`${weekdayShort(dateKey)} · ${adShort(dateKey)}`}
      </AppText>
    </View>
  );
}

/**
 * Your lagan dates as three medallions, each with a countdown. The same block on Home,
 * Profile and the end of onboarding, so the dates always look the same.
 */
export function LaganCard({ onPress, festive: f }: { onPress?: () => void; /** Home's festive look: Space Grotesk and maroon chips. */ festive?: boolean }) {
  const link = f ? fest.maroon : colors.sindoor;
  const laganDates = usePlanner((s) => s.laganDates);
  const kind = usePlanner((s) => s.kind);
  // Only a wedding has a lagan. Everything else has a saait.
  const word = getEvent(kind).dateWord === 'lagan' ? 'lagan dates' : 'saait';
  const shown = laganDates.slice(0, 3);
  const more = laganDates.length - shown.length;
  const year = shown[0] ? fromKey(shown[0]).year : undefined;

  const label = shown.length
    ? `Your selected ${word}: ${datesSentence(laganDates)}${year ? `, ${year}` : ''}.`
    : `No ${word} yet.`;

  return (
    <View accessible={!onPress} accessibilityLabel={onPress ? undefined : label}>
      <View style={styles.top}>
        <AppText size={20} lineHeight={26} weight="semibold" color={f ? fest.heading : colors.ink}>
          {datesTitle(kind)}
        </AppText>
        {onPress ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${label} Change dates`}
            onPress={onPress}
            hitSlop={10}
            style={({ pressed }) => [styles.change, pressed && { opacity: 0.6 }]}>
            <AppText size={14} weight="semibold" color={link}>
              {more > 0 ? `+${more} more` : 'Change'}
            </AppText>
            <Icon name="arrow-right-01" size={16} color={link} strokeWidth={2} />
          </Pressable>
        ) : null}
      </View>
      {shown.length ? (
        <View style={styles.dates}>
          {shown.map((k) => (
            <DateMedallion key={k} dateKey={k} festive={f} />
          ))}
          {Array.from({ length: 3 - shown.length }, (_, i) => (
            <View key={`e${i}`} style={styles.medallion} />
          ))}
        </View>
      ) : (
        <AppText size={14} color={colors.muted} style={styles.empty}>
          Add the dates your pandit gave you.
        </AppText>
      )}
    </View>
  );
}

/** A white card with a thin warm outline: a held date, a pinned request, the help card. */
export function OutlineCard({ children, style }: { children: ReactNode; size?: 'short' | 'card' | 'tall'; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.outline, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  outline: { padding: 16, borderRadius: 16, backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.line },
  top: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  change: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  dates: { marginTop: 14, flexDirection: 'row', justifyContent: 'space-between' },
  medallion: { flex: 1, alignItems: 'center' },
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  chip: { marginTop: 8, height: 24, paddingHorizontal: 11, borderRadius: 999, backgroundColor: colors.sindoor, justifyContent: 'center' },
  when: { marginTop: 6 },
  empty: { marginTop: 12 },
});
