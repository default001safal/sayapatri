import { useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, layout } from '@/theme/tokens';

/** App column width: the window, capped to the phone-width column in a desktop browser. */
export function useColumnWidth() {
  const { width } = useWindowDimensions();
  return Math.min(width, layout.webMaxWidth);
}

/** Small sindoor dot: a selected chip, a lagan date. */
export function Tika({ size = 7, color = colors.sindoor, style }: { size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]} />;
}

