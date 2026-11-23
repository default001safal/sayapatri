import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { BackHeader } from '@/components/ui';
import { PRIVACY, TERMS, UPDATED } from '@/data/legal';
import { colors, layout } from '@/theme/tokens';

/** The whole of the terms or the privacy policy. Open to everyone, signed in or not. */
export function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc?: string }>();
  const d = doc === 'privacy' ? PRIVACY : TERMS;
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.head}>
        <BackHeader title={d.title} ne={d.ne} sub={`Updated ${UPDATED}`} />
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {d.sections.map((s) => (
          <View key={s.heading} style={styles.section}>
            <AppText size={16} weight="bold" accessibilityRole="header">
              {s.heading}
            </AppText>
            {s.body.map((p) => (
              <AppText key={p} size={15} lineHeight={22} color={colors.ink}>
                {p}
              </AppText>
            ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  head: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 48, gap: 22 },
  section: { gap: 8 },
});
