import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/buttons';
import { Tika } from '@/components/decor';
import { CalendarLegend, PatroCalendar } from '@/components/PatroCalendar';
import { datesSentence } from '@/lib/bs-calendar';
import { page } from '@/lib/web';
import { BackHeader } from '@/components/ui';
import { usePlanner } from '@/store/planner';
import { colors, layout, radius } from '@/theme/tokens';

/** My lagan: the pandit's dates in a patro calendar. Every vendor's availability is checked against them. */
export default function LaganScreen() {
  const kind = usePlanner((s) => s.kind);
  const laganDates = usePlanner((s) => s.laganDates);
  const toggleLaganDate = usePlanner((s) => s.toggleLaganDate);
  const n = laganDates.length;

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView style={styles.flex} contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <BackHeader ne={kind === 'wedding' ? 'मेरो लगन' : 'मेरो साइत'} title={kind === 'wedding' ? 'My lagan' : 'My saait'} sub="Tap the dates your pandit gave you" />

        <View style={styles.calendar}>
          <PatroCalendar selected={laganDates} onToggle={toggleLaganDate} />
          <CalendarLegend />
        </View>

        <View style={styles.summary} accessibilityLiveRegion="polite">
          {n ? (
            <>
              <View style={styles.summaryLine}>
                <Tika />
                <AppText size={15} weight="bold">
                  {datesSentence(laganDates)}
                </AppText>
              </View>
              <AppText size={13.5} color={colors.muted} style={styles.summaryHint}>
                Tap a date again to remove it.
              </AppText>
            </>
          ) : (
            <AppText size={14} color={colors.muted}>
              Tap the dates your pandit gave you. You can pick a few.
            </AppText>
          )}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <PrimaryButton
          label={n === 0 ? 'Pick at least one date' : `Show who’s free on ${n === 1 ? 'this date' : `these ${n} dates`}`}
          disabled={n === 0}
          onPress={() => router.push({ pathname: '/browse', params: { list: 'free' } })}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.lokta },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 24 },
  calendar: { marginTop: 12, paddingHorizontal: 4, paddingTop: 10, paddingBottom: 12, borderRadius: radius.xl, backgroundColor: colors.white },
  summary: { marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.lineWarm },
  summaryLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  summaryHint: { marginTop: 2, marginLeft: 15 },
  footer: { paddingHorizontal: layout.gutter, paddingTop: 12, paddingBottom: 12 },
});
