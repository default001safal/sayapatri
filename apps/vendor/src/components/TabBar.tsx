import type { TabListProps, TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { colors } from '@/theme/tokens';

/** Bottom bar for the headless expo-router tabs. */
export function TabBar({ children, style, ...props }: TabListProps) {
  const insets = useSafeAreaInsets();
  return (
    <View {...props} style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 16) }, style]}>
      {children}
    </View>
  );
}

type TabButtonProps = TabTriggerSlotProps & {
  /** Phosphor icon name without "-fill". */
  icon: 'sun-horizon' | 'tray' | 'calendar-dots' | 'storefront';
  label: string;
  /** A count on the icon, e.g. new requests. */
  count?: number;
};

/** Outlined at rest, filled in sindoor when active, as in the couple app. */
export function TabButton({ icon, label, count, isFocused, ref, ...props }: TabButtonProps) {
  const on = !!isFocused;
  return (
    <Pressable
      {...props}
      ref={ref as never}
      accessibilityRole="tab"
      accessibilityLabel={count ? `${label}, ${count} new` : label}
      accessibilityState={{ selected: on }}
      style={styles.tab}>
      <View style={styles.icon}>
        <Icon name={`ph-${icon}${on ? '-fill' : ''}` as IconName} size={24} color={on ? colors.sindoor : colors.muted} />
        {count ? (
          <View style={styles.count}>
            <AppText size={10.5} lineHeight={13} weight="bold" color={colors.white}>
              {String(count)}
            </AppText>
          </View>
        ) : null}
      </View>
      <AppText size={12} lineHeight={15} weight={on ? 'bold' : 'semibold'} color={on ? colors.ink : colors.muted}>
        {label}
      </AppText>
      <View style={[styles.dot, !on && styles.dotHidden]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-start', paddingTop: 7, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.line },
  tab: { minWidth: 64, minHeight: 44, alignItems: 'center', gap: 2 },
  icon: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.sindoor },
  dotHidden: { opacity: 0 },
  count: {
    position: 'absolute',
    top: -5,
    left: 15,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.white,
    backgroundColor: colors.sindoor,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
