import type { ReactNode } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

const PAPER = require('../../assets/images/lokta-card.png');
const PAPER_SHORT = require('../../assets/images/lokta-card-short.png');
const PAPER_TALL = require('../../assets/images/lokta-card-tall.png');

/** Content on lokta paper with the red dhago down the left, as in the couple app. */
export function LoktaPaper({ children, size = 'tall', style }: { children: ReactNode; size?: 'short' | 'card' | 'tall'; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.loktaPaper, style]}>
      <View style={styles.paper}>
        <Image source={size === 'short' ? PAPER_SHORT : size === 'card' ? PAPER : PAPER_TALL} style={styles.fill} resizeMode="stretch" accessible={false} />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  loktaPaper: { paddingTop: 16, paddingRight: 16, paddingBottom: 14, paddingLeft: 42 },
  paper: { position: 'absolute', left: -6, top: -6, right: -6, bottom: -6 },
  fill: { width: '100%', height: '100%' },
});
