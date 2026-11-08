import type { TabListProps, TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { MalaMark } from '@/components/MalaMark';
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
  /** Phosphor icon name without the "-fill"; omit for the Mala tab, which shows the sayapatri. */
  icon?: 'house-simple' | 'chat-circle-dots' | 'user-circle';
  label: string;
  /** Small sindoor dot on the icon, e.g. when Inbox has news. */
  badge?: boolean;
  /** The label is in Nepali. */
  ne?: boolean;
};

/** Outlined at rest, filled in sindoor when active; the Mala tab keeps the full sayapatri. */
export function TabButton({ icon, label, badge, ne, isFocused, ref, ...props }: TabButtonProps) {
  const on = !!isFocused;
  return (
    <Pressable
      {...props}
      // expo-router types the slot ref as a View class ref; RN 0.88's Pressable wants its element type.
      ref={ref as never}
      accessibilityRole="tab"
      accessibilityLabel={badge ? `${label}, new activity` : label}
      accessibilityState={{ selected: on }}
      style={styles.tab}>
      <View style={styles.icon}>
        {icon ? (
          <Icon name={`ph-${icon}${on ? '-fill' : ''}` as IconName} size={24} color={on ? colors.sindoor : colors.muted} />
        ) : (
          <MalaMark size={30} style={styles.mark} />
        )}
        {badge ? <View style={styles.badge} /> : null}
      </View>
      <AppText font={ne ? 'neBody' : 'body'} size={12} lineHeight={15} weight={on ? 'bold' : 'semibold'} color={on ? colors.ink : colors.muted}>
        {label}
      </AppText>
      <View style={[styles.dot, !on && styles.dotHidden]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-start',
    paddingTop: 7,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  tab: { minWidth: 64, minHeight: 44, alignItems: 'center', gap: 2 },
  icon: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  mark: { flexShrink: 0 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.sindoor },
  dotHidden: { opacity: 0 },
  badge: {
    position: 'absolute',
    top: -1,
    right: -4,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.sindoor,
    borderWidth: 1.5,
    borderColor: colors.white,
  },
});
