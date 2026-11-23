import { router } from 'expo-router';
import type { TabListProps, TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { Mark } from '@/components/Mark';
import { festive } from '@/theme/tokens';

/** Bottom bar for the headless expo-router tabs: warm paper, a thin line on top, Mala raised in the middle. */
export function TabBar({ children, style, ...props }: TabListProps) {
  const insets = useSafeAreaInsets();
  return (
    <View {...props} style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }, style]}>
      {children}
    </View>
  );
}

type TabButtonProps = TabTriggerSlotProps & {
  /** Phosphor icon name without the "-fill"; omit for the Mala tab, which shows the sayapatri raised in a maroon circle. */
  icon?: 'house-simple' | 'chat-circle-dots' | 'user-circle';
  label: string;
  /** Small marigold dot on the icon, e.g. when Inbox has news. */
  badge?: boolean;
  /** The label is in Nepali. */
  ne?: boolean;
};

function Label({ text, on, ne }: { text: string; on: boolean; ne?: boolean }) {
  return (
    <AppText font={ne ? 'neBody' : 'grotesk'} size={12} lineHeight={15} weight={on ? 'bold' : 'semibold'} color={on ? festive.maroon : festive.barMuted}>
      {text}
    </AppText>
  );
}

/** Outlined at rest, filled in maroon when active. */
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
      {icon ? (
        <View style={styles.icon}>
          <Icon name={`ph-${icon}${on ? '-fill' : ''}` as IconName} size={24} color={on ? festive.maroon : festive.barMuted} />
          {badge ? <View style={styles.badge} /> : null}
        </View>
      ) : (
        <View style={styles.mala}>
          <Mark size={40} />
        </View>
      )}
      <Label text={label} on={on} ne={ne} />
    </Pressable>
  );
}

/** Saved isn't a tab of its own: it opens your shortlist over the tabs. */
export function SavedButton({ label, ne }: { label: string; ne?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => router.push('/shortlist')} style={styles.tab}>
      <View style={styles.icon}>
        <Icon name="favourite" size={23} color={festive.barMuted} strokeWidth={1.8} />
      </View>
      <Label text={label} on={false} ne={ne} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingTop: 8,
    backgroundColor: festive.bar,
    borderTopWidth: 1.5,
    borderTopColor: festive.border,
  },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'flex-end', gap: 3 },
  icon: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  // Raised over the bar's top edge; the paper-coloured ring separates it from the screen behind.
  mala: {
    width: 62,
    height: 62,
    marginTop: -30,
    borderRadius: 31,
    borderWidth: 4,
    borderColor: festive.bar,
    backgroundColor: festive.maroon,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -1,
    right: -3,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: festive.inboxDot,
  },
});
