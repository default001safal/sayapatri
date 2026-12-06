import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { page } from '@/lib/web';
import { AppText } from '@/components/AppText';
import { CelebrationList } from '@/components/celebrations';
import { usePlanner } from '@/store/planner';
import { BackHeader } from '@/components/ui';
import { colors, layout } from '@/theme/tokens';

/** Every celebration, editable: kind, place, date, guests. Reached from Home and Profile. */
export default function CelebrationsScreen() {
  const kind = usePlanner((s) => s.kind);
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={[styles.head, page]}>
        <BackHeader ne={kind === 'wedding' ? 'बिहेका कार्यक्रम' : 'कार्यक्रमहरू'} title="Your celebrations" sub="Each one has its own place, date and money." />
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <CelebrationList />
        <AppText size={13} lineHeight={18} color={colors.muted} style={styles.note}>
          Vendors are matched to where each celebration happens. Requests you’ve already sent keep their date.
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.lokta },
  head: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 32 },
  note: { marginTop: 16 },
});
