import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { adShort, datesSentence, fromKey, toNepaliDigits, weekdayShort, type DateKey } from '@/lib/bs-calendar';
import { usePlanner } from '@/store/planner';
import { colors } from '@/theme/tokens';

const PAPER = require('../../assets/images/lokta-card.png');
/** The same paper cut shorter (for a pinned strip) or stretched taller through the middle (for lists), so the bow keeps its shape. */
const PAPER_SHORT = require('../../assets/images/lokta-card-short.png');
const PAPER_TALL = require('../../assets/images/lokta-card-tall.png');
const CARD_HEIGHT = 124;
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

function DateCell({ dateKey, first }: { dateKey: DateKey; first: boolean }) {
  const { day } = fromKey(dateKey);
  return (
    <View style={[styles.cell, !first && styles.cellRule]}>
      {!first ? (
        <View style={styles.rule}>
          <DashedLine vertical length={34} />
        </View>
      ) : null}
      <View>
        <AppText font="ne" weight="semibold" size={30} lineHeight={34} color={colors.paperInk}>
          {toNepaliDigits(day)}
        </AppText>
        <View style={styles.tika} />
      </View>
      <View>
        <AppText size={12.5} lineHeight={16} weight="bold" color={colors.paperInk}>
          {weekdayShort(dateKey)}
        </AppText>
        <AppText size={12.5} lineHeight={16} color={colors.paperMuted}>
          {adShort(dateKey)}
        </AppText>
      </View>
    </View>
  );
}

/**
 * Your lagan dates on lokta paper: a torn edge, a red dhago knotted down the side,
 * headed तपाईंले छान्नुभएका लगन in red.
 */
export function LaganCard({ onPress }: { onPress?: () => void }) {
  const laganDates = usePlanner((s) => s.laganDates);
  const shown = laganDates.slice(0, 3);
  const more = laganDates.length - shown.length;
  const year = shown[0] ? fromKey(shown[0]).year : undefined;

  const body = (
    <>
      <View style={styles.paper}>
        <Image source={PAPER} style={styles.fill} resizeMode="stretch" accessible={false} />
      </View>
      <View style={styles.content}>
        <View style={styles.top}>
          <AppText font="ne" weight="semibold" size={15} lineHeight={20} color={colors.sindoor}>
            तपाईंले छान्नुभएका लगन
          </AppText>
          {onPress ? (
            <View style={styles.change}>
              <AppText size={14} weight="semibold" color={colors.paperInk}>
                {more > 0 ? `+${more} more` : 'Change'}
              </AppText>
              <Icon name="arrow-right-01" size={16} color={colors.paperInk} strokeWidth={2} />
            </View>
          ) : null}
        </View>
        <View style={styles.divider}>
          <DashedLine length={0} />
        </View>
        {shown.length ? (
          <View style={styles.dates}>
            {shown.map((k, i) => (
              <DateCell key={k} dateKey={k} first={i === 0} />
            ))}
            {Array.from({ length: 3 - shown.length }, (_, i) => (
              <View key={`e${i}`} style={styles.cell} />
            ))}
          </View>
        ) : (
          <AppText size={14} color={colors.paperMuted} style={styles.empty}>
            Add the dates your pandit gave you.
          </AppText>
        )}
      </View>
    </>
  );

  const label = shown.length
    ? `Your selected lagan dates: ${datesSentence(laganDates)}${year ? `, ${year}` : ''}.`
    : 'No lagan dates yet.';

  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} Change dates`} onPress={onPress} style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}>
      {body}
    </Pressable>
  ) : (
    <View accessible accessibilityLabel={label} style={styles.card}>
      {body}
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
  card: { height: CARD_HEIGHT },
  loktaPaper: { paddingTop: 16, paddingRight: 16, paddingBottom: 14, paddingLeft: 42 },
  // The image sits in an inset box and fills it: on web an Image would otherwise take its file's own size.
  paper: { position: 'absolute', left: -SHADOW, top: -SHADOW, right: -SHADOW, bottom: -SHADOW },
  fill: { width: '100%', height: '100%' },
  content: { paddingTop: 20, paddingRight: 20, paddingBottom: 15, paddingLeft: 42 },
  top: { minHeight: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  change: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  divider: { marginTop: 16 },
  dates: { marginTop: 16, flexDirection: 'row' },
  cell: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 13 },
  cellRule: { paddingLeft: 11 },
  rule: { position: 'absolute', left: 0, top: 0, bottom: 0, justifyContent: 'center' },
  tika: { position: 'absolute', top: 2, right: -9, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.sindoor },
  empty: { marginTop: 16 },
});
