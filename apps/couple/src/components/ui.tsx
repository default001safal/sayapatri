import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/buttons';
import { Tika } from '@/components/decor';
import { Icon, type IconName } from '@/components/Icon';
import { goBack } from '@/lib/navigation';
import { colors, layout, radius, shadow } from '@/theme/tokens';

/** A sindoor icon in a lokta well: category tiles, vendor avatars, list rows. */
export function LoktaWell({ icon, size = 42, iconSize, style }: { icon: IconName; size?: number; iconSize?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ width: size, height: size, borderRadius: Math.round(size * 0.32), backgroundColor: colors.lokta, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Icon name={icon} size={iconSize ?? Math.round(size * 0.48)} color={colors.sindoor} strokeWidth={1.6} />
    </View>
  );
}

/** Small red Devanagari line over a title, as in onboarding. */
export function NeEyebrow({ children, size = 14, style }: { children: string; size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <AppText font="ne" weight="semibold" size={size} lineHeight={Math.round(size * 1.35)} color={colors.sindoor} style={style}>
      {children}
    </AppText>
  );
}

/** Title for a tab: red Nepali eyebrow, then the English title in Fraunces. */
export function TabTitle({ title, ne, right }: { title: string; ne: string; right?: ReactNode }) {
  return (
    <View style={styles.tabTitle}>
      <View>
        <NeEyebrow size={15}>{ne}</NeEyebrow>
        <AppText font="display" size={30} lineHeight={36} accessibilityRole="header" style={styles.tight}>
          {title}
        </AppText>
      </View>
      {right}
    </View>
  );
}

/** Header for a pushed screen: back, then the title with its Nepali eyebrow and a short line under it. */
export function BackHeader({ title, ne, sub, right, onBack }: { title: string; ne?: string; sub?: string; right?: ReactNode; onBack?: () => void }) {
  return (
    <View style={styles.backHeader}>
      <IconButton icon="arrow-left-01" label="Back" size={40} iconSize={20} bordered onPress={onBack ?? (() => goBack())} style={styles.back} />
      <View style={styles.flex}>
        {ne ? <NeEyebrow>{ne}</NeEyebrow> : null}
        <AppText font="display" size={22} lineHeight={27} numberOfLines={2} accessibilityRole="header" style={styles.tight}>
          {title}
        </AppText>
        {sub ? (
          <AppText size={13} color={colors.muted} numberOfLines={1}>
            {sub}
          </AppText>
        ) : null}
      </View>
      {right}
    </View>
  );
}

/** Filter chip in the app's selection style: solid ink with a tika when on, tonal when off. */
export function TikaChip({ label, on, count, onPress }: { label: string; on: boolean; count?: number; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, on ? styles.chipOn : styles.chipOff, pressed && !on && { backgroundColor: colors.fillPressed }]}>
      {on ? <Tika size={6} color={colors.tikaOnChip} /> : null}
      <AppText size={14} weight={on ? 'bold' : 'semibold'} color={on ? colors.white : colors.ink}>
        {label}
      </AppText>
      {count ? (
        <AppText size={12.5} weight="bold" color={on ? 'rgba(255,255,255,0.7)' : colors.muted}>
          {String(count)}
        </AppText>
      ) : null}
    </Pressable>
  );
}

/** A patro numeral with its tika, as on the lagan card. */
export function DateNumeral({ children, size = 28, tika = true }: { children: string; size?: number; tika?: boolean }) {
  return (
    <View>
      <AppText font="ne" weight="semibold" size={size} lineHeight={Math.round(size * 1.15)}>
        {children}
      </AppText>
      {tika ? <View style={[styles.numTika, { right: -8 }]} /> : null}
    </View>
  );
}

/** A lokta card with a white list inside, headed by a patro date: used for a mala's requests and the compare grid. */
export function LoktaGroup({ numeral, title, sub, right, children, style }: { numeral?: string; title: ReactNode; sub?: string; right?: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.group, style]}>
      <View style={styles.groupHead}>
        {numeral ? <DateNumeral>{numeral}</DateNumeral> : null}
        <View style={[styles.flex, numeral ? { marginLeft: 6 } : null]}>
          <AppText font="display" size={17} lineHeight={21}>
            {title}
          </AppText>
          {sub ? (
            <AppText size={13} color={colors.muted}>
              {sub}
            </AppText>
          ) : null}
        </View>
        {right}
      </View>
      <View style={styles.groupInner}>{children}</View>
    </View>
  );
}

/** A white list card with hairline rules, for settings and profile rows. */
export function ListCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.listCard, style]}>{children}</View>;
}

/** Values longer than this go under the label, so neither gets squeezed on a narrow phone. */
const SIDE_VALUE_MAX = 16;

/** A row with a lokta icon well, a label, an optional value and chevron. */
export function ListRow({ icon, iconNode, label, sub, value, right, onPress, first }: { icon?: IconName; iconNode?: ReactNode; label: string; sub?: string; value?: string; right?: ReactNode; onPress?: () => void; first?: boolean }) {
  const below = Boolean(value && value.length > SIDE_VALUE_MAX);
  const body = (
    <>
      <View style={styles.rowWell}>{iconNode ?? (icon ? <Icon name={icon} size={18} color={colors.sindoor} strokeWidth={1.7} /> : null)}</View>
      <View style={styles.rowText}>
        <AppText size={15} weight="semibold">
          {label}
        </AppText>
        {sub ? (
          <AppText size={13} color={colors.muted}>
            {sub}
          </AppText>
        ) : null}
        {below ? (
          <AppText size={13} color={colors.muted} numberOfLines={1}>
            {value}
          </AppText>
        ) : null}
      </View>
      {value && !below ? (
        <AppText size={14} color={colors.muted} numberOfLines={1} style={styles.rowValue}>
          {value}
        </AppText>
      ) : null}
      {right}
      {onPress ? <Icon name="arrow-right-01" size={16} color={colors.muted} strokeWidth={2} /> : null}
    </>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.canvas }]}>
      {!first ? <View style={styles.rowRule} /> : null}
      {body}
    </Pressable>
  ) : (
    <View style={styles.row}>
      {!first ? <View style={styles.rowRule} /> : null}
      {body}
    </View>
  );
}

/** A sayapatri silhouette (twelve rounded petals) behind an icon: the welcome promises. */
export function SayapatriBadge({ icon, size = 56 }: { icon: IconName; size?: number }) {
  const petals = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return <Circle key={i} cx={32 + Math.cos(a) * 23} cy={32 + Math.sin(a) * 23} r={6.2} />;
  });
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 64 64" style={StyleSheet.absoluteFill}>
        <G fill="#EFE2CB">
          {petals}
          <Circle cx={32} cy={32} r={24} />
        </G>
      </Svg>
      {/* Above the petals: on web an absolutely positioned SVG would otherwise paint over it. */}
      <View style={styles.badgeIcon}>
        <Icon name={icon} size={22} color={colors.sindoor} strokeWidth={1.7} />
      </View>
    </View>
  );
}

/** A white bar pinned to the bottom with the screen's main action. */
export function BottomBar({ children, bottom }: { children: ReactNode; bottom: number }) {
  return <View style={[styles.bottomBar, { paddingBottom: bottom }]}>{children}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabTitle: { minHeight: 56, marginTop: 6, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  tight: { letterSpacing: -0.3 },
  backHeader: { minHeight: 60, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { marginLeft: -2 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipOn: { paddingLeft: 12, backgroundColor: colors.sindoor },
  chipOff: { backgroundColor: colors.fill },
  numTika: { position: 'absolute', top: 2, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.sindoor },
  group: { paddingTop: 14, paddingHorizontal: 12, paddingBottom: 12, borderRadius: radius.xl, backgroundColor: colors.lokta },
  groupHead: { paddingHorizontal: 4, flexDirection: 'row', alignItems: 'center', gap: 10 },
  groupInner: { marginTop: 12, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: colors.white, overflow: 'hidden' },
  listCard: { borderRadius: radius.lg, backgroundColor: colors.white, overflow: 'hidden', ...shadow.card },
  row: { minHeight: 56, paddingHorizontal: 16, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 12 },
  // Rules start at the text, not the edge, as in grouped lists everywhere.
  rowRule: { position: 'absolute', top: 0, left: 62, right: 0, height: 1, backgroundColor: colors.lineSoft },
  rowText: { flex: 1, minWidth: 0 },
  rowValue: { flexShrink: 0, maxWidth: 150, textAlign: 'right' },
  rowWell: { width: 34, height: 34, borderRadius: 12, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  badgeIcon: { zIndex: 1 },
  bottomBar: { paddingHorizontal: layout.gutter, paddingTop: 12, backgroundColor: colors.white, flexDirection: 'row', gap: 10, ...shadow.bar },
});
