import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/buttons';
import { colors, radius } from '@/theme/tokens';

/** An on/off switch: ink track when on, as on the Settings board. */
export function Toggle({ value, onChange, label }: { value: boolean; onChange: () => void; label: string }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={onChange}
      hitSlop={8}
      style={[styles.track, value ? styles.trackOn : styles.trackOff]}>
      <View style={[styles.thumb, value ? styles.thumbOn : styles.thumbOff]} />
    </Pressable>
  );
}

/** Minus, the number, plus: for guests. */
export function Stepper({ value, onChange, step = 25, min = 10, max = 3000, label, big = false }: { value: number; onChange: (n: number) => void; step?: number; min?: number; max?: number; label: string; big?: boolean }) {
  return (
    <View style={styles.stepper} accessibilityLabel={`${label}: ${value}`}>
      <IconButton icon="minus-sign" label={`Fewer ${label.toLowerCase()}`} size={big ? 44 : 38} iconSize={18} bordered background={colors.white} onPress={() => onChange(Math.max(min, value - step))} />
      <AppText font={big ? 'display' : 'body'} size={big ? 26 : 17} weight="bold" align="center" style={big ? styles.valueBig : styles.value} accessibilityLiveRegion="polite">
        {String(value)}
      </AppText>
      <IconButton icon="plus-sign" label={`More ${label.toLowerCase()}`} size={big ? 44 : 38} iconSize={18} bordered background={colors.white} onPress={() => onChange(Math.min(max, value + step))} />
    </View>
  );
}

/** Two or three options in a lokta well, the chosen one raised in white: the language switch. */
export function Segmented<T extends string>({ options, value, onChange, style }: { options: { value: T; label: string; ne?: boolean }[]; value: T; onChange: (v: T) => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View accessibilityRole="radiogroup" style={[styles.segment, style]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(o.value)} style={[styles.segmentItem, on && styles.segmentOn]}>
            <AppText font={o.ne ? 'neBody' : 'body'} size={15} weight={on ? 'bold' : 'semibold'} color={on ? colors.ink : colors.muted}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: 46, height: 28, borderRadius: 14, padding: 3, justifyContent: 'center' },
  trackOn: { backgroundColor: colors.ink },
  trackOff: { backgroundColor: colors.loktaDeep },
  thumb: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.white, boxShadow: '0 1px 3px rgba(31, 26, 23, 0.25)' },
  thumbOn: { alignSelf: 'flex-end' },
  thumbOff: { alignSelf: 'flex-start' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  value: { minWidth: 48 },
  valueBig: { flex: 1 },
  segment: { height: 46, padding: 4, borderRadius: radius.md, backgroundColor: colors.loktaDeep, flexDirection: 'row' },
  segmentItem: { flex: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { backgroundColor: colors.white, boxShadow: '0 1px 3px rgba(31, 26, 23, 0.12)' },
});
