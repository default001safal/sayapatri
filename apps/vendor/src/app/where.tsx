import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/ui';
import { WhereForm } from '@/components/where';
import { page } from '@/lib/web';
import { colors, layout } from '@/theme/tokens';

/** Where you work, from Business: changes save as you make them. */
export default function WhereScreen() {
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={[styles.head, page]}>
        <BackHeader title="Where you work" ne="काम गर्ने ठाउँ" sub="Country, area, how far you go" />
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <WhereForm />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.lokta },
  head: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 40 },
});
