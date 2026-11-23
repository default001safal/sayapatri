import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { adShort, BS_MONTHS_NE, datesSentence, fromKey, toAD, toNepaliDigits, weekdayShort, type DateKey } from '@/lib/bs-calendar';
import { usePlanner } from '@/store/planner';
import { colors, festive as fest } from '@/theme/tokens';

const PAPER = require('../../assets/images/lokta-card.png');
/** The same paper cut shorter (for a pinned strip) or stretched taller through the middle (for lists), so the bow keeps its shape. */
const PAPER_SHORT = require('../../assets/images/lokta-card-short.png');
const PAPER_TALL = require('../../assets/images/lokta-card-tall.png');
/** The paper image carries 6pt of shadow on every side. */
const SHADOW = 6;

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

const RING = 88;

/** One lagan date: the day inside a dotted marigold ring, with a chip saying how far off it is. */
function DateMedallion({ dateKey, festive: f }: { dateKey: DateKey; festive?: boolean }) {
  const { day, month } = fromKey(dateKey);
  return (
    <View style={styles.medallion}>
      <View style={styles.ring}>
        {/* Drawn rather than a dotted border: rounded dotted borders render unevenly on Android. */}
        <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
          <Circle cx={RING / 2} cy={RING / 2} r={RING / 2 - 2} fill={colors.white} stroke={f ? fest.marigold : colors.marigold} strokeWidth={4} strokeDasharray="0.5 11.5" strokeLinecap="round" />
        </Svg>
        <AppText font="neBody" weight="semibold" size={12} lineHeight={15} color={colors.sindoor}>
          {BS_MONTHS_NE[month - 1]}
        </AppText>
        <AppText font="ne" weight="semibold" size={30} lineHeight={34} color={f ? fest.maroon : colors.sindoor}>
          {toNepaliDigits(day)}
        </AppText>
      </View>
      <View style={[styles.chip, f && { backgroundColor: fest.maroon }]}>
        <AppText font={f ? 'grotesk' : 'body'} size={12} lineHeight={16} weight="bold" color={f ? fest.onMaroon : colors.white}>
          {countdown(daysAway(dateKey))}
        </AppText>
      </View>
      <AppText font={f ? 'grotesk' : 'body'} size={12} lineHeight={16} weight="semibold" color={f ? fest.ink : colors.ink} style={styles.when}>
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
  const font = f ? 'grotesk' : 'body';
  const link = f ? fest.maroon : colors.sindoor;
  const laganDates = usePlanner((s) => s.laganDates);
  const shown = laganDates.slice(0, 3);
  const more = laganDates.length - shown.length;
  const year = shown[0] ? fromKey(shown[0]).year : undefined;

  const label = shown.length
    ? `Your selected lagan dates: ${datesSentence(laganDates)}${year ? `, ${year}` : ''}.`
    : 'No lagan dates yet.';

  return (
    <View accessible={!onPress} accessibilityLabel={onPress ? undefined : label}>
      <View style={styles.top}>
        <AppText font={font} size={20} lineHeight={26} weight="semibold" color={f ? fest.heading : colors.ink}>
          Your lagan dates
        </AppText>
        {onPress ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${label} Change dates`}
            onPress={onPress}
            hitSlop={10}
            style={({ pressed }) => [styles.change, pressed && { opacity: 0.6 }]}>
            <AppText font={font} size={14} weight="semibold" color={link}>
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

/** Any content on lokta paper with the red dhago down the left: lagan dates on a profile, a held date, a pinned request. */
export function LoktaPaper({ children, size = 'tall', style }: { children: ReactNode; size?: 'short' | 'card' | 'tall'; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.loktaPaper, style]}>
      <View style={styles.paper}>
        <Image source={size === 'short' ? PAPER_SHORT : size === 'card' ? PAPER : PAPER_TALL} style={styles.fill} resizeMode="stretch" accessible={false} />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  loktaPaper: { paddingTop: 16, paddingRight: 16, paddingBottom: 14, paddingLeft: 42 },
  // The image sits in an inset box and fills it: on web an Image would otherwise take its file's own size.
  paper: { position: 'absolute', left: -SHADOW, top: -SHADOW, right: -SHADOW, bottom: -SHADOW },
  fill: { width: '100%', height: '100%' },
  top: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  change: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  dates: { marginTop: 14, flexDirection: 'row', justifyContent: 'space-between' },
  medallion: { flex: 1, alignItems: 'center' },
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  // The chip tucks up over the bottom of the ring.
  chip: { marginTop: -12, height: 24, paddingHorizontal: 10, borderRadius: 12, backgroundColor: colors.sindoor, justifyContent: 'center' },
  when: { marginTop: 6 },
  empty: { marginTop: 12 },
});
