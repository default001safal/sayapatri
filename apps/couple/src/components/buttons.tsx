import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { Tika } from '@/components/decor';
import { Icon, type IconName } from '@/components/Icon';
import { colors, radius, shadow } from '@/theme/tokens';

type ButtonProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/** The one main action on a screen, in sindoor. */
export function PrimaryButton({ label, onPress, disabled, style, accessibilityLabel, height = 54 }: ButtonProps & { height?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primary,
        { height },
        !disabled && shadow.primary,
        pressed && { backgroundColor: colors.primaryPressed },
        disabled && { opacity: 0.45 },
        style,
      ]}>
      <AppText size={16} weight="bold" color={colors.white} style={styles.primaryLabel}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** White and floating, no outline. For a second option under the main one. */
export function SecondaryButton({ label, onPress, icon, style, accessibilityLabel }: ButtonProps & { icon?: IconName }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.secondary, pressed && { backgroundColor: colors.fill }, style]}>
      {icon ? <Icon name={icon} size={20} color={colors.ink} strokeWidth={1.6} /> : null}
      <AppText size={15.5} weight="semibold">
        {label}
      </AppText>
    </Pressable>
  );
}

/** Plain text action, e.g. "I already have an account". */
export function TextButton({ label, onPress, size = 15, style, color = colors.ink }: ButtonProps & { size?: number; color?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.text, pressed && { opacity: 0.6 }, style]}>
      <AppText size={size} weight="semibold" color={color}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** Round 44pt icon button. */
export function IconButton({
  icon,
  label,
  onPress,
  size = 44,
  iconSize = 22,
  color = colors.ink,
  strokeWidth = 1.8,
  bordered = false,
  background = 'transparent',
  style,
  children,
}: {
  icon?: IconName;
  label: string;
  onPress?: () => void;
  size?: number;
  iconSize?: number;
  color?: string;
  strokeWidth?: number;
  bordered?: boolean;
  background?: string;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: pressed ? colors.fill : background,
          alignItems: 'center',
          justifyContent: 'center',
        },
        // "Bordered" buttons float: white, with a soft shadow instead of an outline.
        bordered && [{ backgroundColor: pressed ? colors.fill : colors.white }, shadow.float],
        style,
      ]}>
      {icon ? <Icon name={icon} size={iconSize} color={color} strokeWidth={strokeWidth} /> : children}
    </Pressable>
  );
}

/** Selected = solid sindoor with a marigold tika; unselected = white, quietly outlined. */
export function Chip({
  label,
  selected,
  onPress,
  full = false,
  size = 15,
  height = 44,
  tika = true,
  style,
}: {
  label: string;
  selected: boolean;
  onPress?: () => void;
  full?: boolean;
  size?: number;
  height?: number;
  tika?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          height,
          borderRadius: height / 2,
          paddingHorizontal: full ? 8 : 16,
          justifyContent: full ? 'center' : 'flex-start',
        },
        selected ? styles.chipOn : styles.chipOff,
        pressed && !selected && { backgroundColor: colors.fill },
        full && styles.flex,
        style,
      ]}>
      {selected && tika ? <Tika color={colors.tikaOnChip} /> : null}
      <AppText size={size} weight={selected ? 'bold' : 'medium'} color={selected ? colors.white : colors.ink}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** A small pill button with a sparkle, used for Mala suggestions and follow-ups. */
export function SparkPill({ label, onPress }: { label: string; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.spark, pressed && { backgroundColor: colors.fillPressed }]}>
      <Icon name="sparkles" size={14} color={colors.marigoldDeep} strokeWidth={1.8} />
      <AppText size={14} weight="semibold">
        {label}
      </AppText>
    </Pressable>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  primary: {
    borderRadius: radius.button,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  primaryLabel: { letterSpacing: 0.2 },
  secondary: {
    height: 52,
    borderRadius: radius.button,
    backgroundColor: colors.white,
    ...shadow.float,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 18,
  },
  text: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  chipOn: { backgroundColor: colors.sindoor },
  chipOff: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  spark: {
    height: 38,
    paddingLeft: 12,
    paddingRight: 15,
    borderRadius: 19,
    backgroundColor: colors.fill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
