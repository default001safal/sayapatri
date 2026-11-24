import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors } from '@/theme/tokens';

/** A white card with a thin warm outline, as in the couple app. */
export function OutlineCard({ children, style }: { children: ReactNode; size?: 'short' | 'card' | 'tall'; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 16, backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.line },
});
