import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { useColumnWidth } from '@/components/decor';
import { Icon } from '@/components/Icon';
import { NeEyebrow } from '@/components/ui';
import { colors } from '@/theme/tokens';

const DHAKA = require('../../assets/images/dhaka-tone.png');

/**
 * A done moment (request sent, booking confirmed): the tone dhaka behind, a round picture with a
 * green tick, a red Nepali line, the headline, then whatever comes next and two ways forward.
 */
export function Celebrate({ art, ne, title, lead, children, actions }: { art: ReactNode; ne: string; title: string; lead: ReactNode; children?: ReactNode; actions: ReactNode }) {
  const insets = useSafeAreaInsets();
  const width = useColumnWidth();
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <Image source={DHAKA} accessible={false} style={[styles.dhaka, { width, height: (width * 400) / 390 }]} contentFit="cover" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.art}>
          <View style={styles.circle}>{art}</View>
          <View style={styles.tick}>
            <Icon name="tick-02" size={18} color={colors.white} strokeWidth={2.8} />
          </View>
        </View>
        <NeEyebrow size={16} style={styles.ne}>
          {ne}
        </NeEyebrow>
        <AppText font="display" size={28} lineHeight={33} align="center" accessibilityRole="header">
          {title}
        </AppText>
        <AppText size={15} lineHeight={22} align="center" color={colors.muted} style={styles.lead}>
          {lead}
        </AppText>
        {children}
      </ScrollView>
      <View style={[styles.actions, { paddingBottom: insets.bottom + 20 }]}>{actions}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.lokta },
  dhaka: { position: 'absolute', top: 0, left: 0 },
  content: { paddingTop: 72, paddingHorizontal: 20, paddingBottom: 24, alignItems: 'center' },
  art: { width: 120, height: 120 },
  circle: { width: 120, height: 120, borderRadius: 60, borderWidth: 6, borderColor: colors.white, backgroundColor: colors.white, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  tick: { position: 'absolute', right: -2, bottom: 4, width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: colors.white, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  ne: { marginTop: 18 },
  lead: { marginTop: 8 },
  actions: { paddingHorizontal: 20, paddingTop: 12, gap: 10 },
});
