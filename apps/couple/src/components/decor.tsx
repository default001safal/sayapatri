import { Image } from 'expo-image';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { colors, layout } from '@/theme/tokens';

const DHAKA = require('../../assets/images/dhaka-tone.png');

/** The dhaka weave behind the top of a screen, fading into the paper instead of stopping at a line. */
export function DhakaBackdrop({ height = 340, opacity = 0.6, paper = colors.canvas }: { height?: number; opacity?: number; paper?: string }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height, opacity }}>
      <Image source={DHAKA} accessible={false} contentFit="cover" contentPosition="top" style={StyleSheet.absoluteFill} />
      <Svg width="100%" height={Math.round(height * 0.45)} style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }} accessible={false}>
        <Defs>
          <LinearGradient id="dhaka-melt" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={paper} stopOpacity={0} />
            <Stop offset="1" stopColor={paper} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#dhaka-melt)" />
      </Svg>
    </View>
  );
}

/** App column width: the window, capped to the phone-width column in a desktop browser. */
export function useColumnWidth() {
  const { width } = useWindowDimensions();
  return Math.min(width, layout.webMaxWidth);
}

/** Small sindoor dot: a selected chip, a lagan date. */
export function Tika({ size = 7, color = colors.sindoor, style }: { size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]} />;
}

