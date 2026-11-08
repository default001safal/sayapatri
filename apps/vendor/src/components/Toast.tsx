import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { useBusiness } from '@/store/business';
import { colors } from '@/theme/tokens';

/** The one toast on screen: a short dark note above the tab bar, with an optional action. */
export function ToastHost() {
  const toast = useBusiness((s) => s.toast);
  const hide = useBusiness((s) => s.hideToast);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(hide, toast.action ? 4500 : 3000);
    return () => clearTimeout(t);
  }, [toast, hide]);

  if (!toast) return null;
  const { action } = toast;
  return (
    <View pointerEvents="box-none" style={[styles.host, { bottom: insets.bottom + 90 }]}>
      <Animated.View key={toast.id} entering={FadeInDown.duration(220)} exiting={FadeOut.duration(160)} accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.toast}>
        {toast.icon ? <Icon name={toast.icon} size={18} color={colors.marigold} fill={toast.icon === 'favourite' ? colors.marigold : undefined} strokeWidth={1.9} /> : null}
        <AppText size={14} lineHeight={19} weight="medium" color={colors.white} style={styles.text}>
          {toast.text}
        </AppText>
        {action ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={10}
            onPress={() => {
              hide();
              action.onPress();
            }}>
            <AppText size={14} weight="bold" color={colors.marigold}>
              {action.label}
            </AppText>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toast: {
    width: '100%',
    minHeight: 48,
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 18,
    borderRadius: 14,
    backgroundColor: '#211B17',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    boxShadow: '0 8px 24px rgba(31, 26, 23, 0.25)',
  },
  text: { flex: 1 },
});
