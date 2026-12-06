import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { page } from '@/lib/web';
import { AppText } from '@/components/AppText';
import { RadioRow } from '@/components/family';
import { BackHeader, ListCard } from '@/components/ui';
import { type Notify } from '@/data/family';
import { useFamily, useMe } from '@/store/family';
import { colors, festive } from '@/theme/tokens';

const OPTIONS: { value: Notify; title: string; sub: string }[] = [
  { value: 'all', title: 'Everything', sub: 'Every vendor reply, every message, every vote.' },
  { value: 'mine', title: 'My jobs and votes', sub: 'Only the vendors handed to you, and anything the family asks you to decide.' },
  { value: 'evening', title: 'Once in the evening', sub: 'One summary at 8 pm. Nothing during the day.' },
];

/** What pings you, for this plan. Reached from your own card in the family. */
export default function NotifyScreen() {
  const me = useMe();
  const setNotify = useFamily((s) => s.setNotify);
  const current = me?.notify ?? 'all';

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.pad}>
        <BackHeader ne="के-को सूचना?" title="What pings you" sub="Only for this plan. Everyone picks their own." />
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <ListCard>
          {OPTIONS.map((o, i) => (
            <RadioRow
              key={o.value}
              first={i === 0}
              title={o.title}
              sub={o.sub}
              on={current === o.value}
              onPress={() => setNotify(o.value)}
            />
          ))}
        </ListCard>
        <AppText size={13} lineHeight={18} color={colors.muted} style={styles.note}>
          A vendor confirming a date reaches you whatever you pick here — that one can’t wait.
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: festive.bg },
  pad: { paddingHorizontal: 20 },
  content: { paddingHorizontal: 20, paddingBottom: 30, paddingTop: 10 },
  note: { marginTop: 14 },
});
