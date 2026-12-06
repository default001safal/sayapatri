import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { page } from '@/lib/web';
import { AppText } from '@/components/AppText';
import { EventIcon } from '@/components/EventIcon';
import { Icon } from '@/components/Icon';
import { BackHeader } from '@/components/ui';
import { ASTROLOGY, EVENTS, type EventKind } from '@/data/events';
import { colors, festive, layout, radius } from '@/theme/tokens';

/**
 * Every ceremony Sayapatri plans. Tapping one opens what it takes and who's free; starting it
 * happens from there, so nobody begins a plan by accident from a list.
 */
export default function EventsScreen() {
  const open = (kind: EventKind) => router.push({ pathname: '/events/[kind]', params: { kind } });
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.pad}>
        <BackHeader ne="के को तयारी?" title="What are you planning?" />
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <AppText size={14.5} lineHeight={20} color={colors.muted}>
          Each one gets its own saait, its own vendors and its own family chat.
        </AppText>
        <View style={styles.card}>
          {EVENTS.filter((e) => e.kind !== 'other').map((e, i) => (
            <Pressable
              key={e.kind}
              accessibilityRole="link"
              accessibilityLabel={`${e.label}. ${e.blurb}`}
              onPress={() => open(e.kind)}
              style={({ pressed }) => [styles.row, i > 0 && styles.line, pressed && { backgroundColor: colors.fill }]}>
              <View style={styles.well}>
                <EventIcon kind={e.kind} size={30} />
              </View>
              <View style={styles.flex}>
                <AppText size={15.5} weight="bold">
                  {e.label}
                  <AppText font="neBody" size={13.5} weight="medium" color={colors.muted}>
                    {` · ${e.ne}`}
                  </AppText>
                </AppText>
                <AppText size={13} lineHeight={18} color={colors.muted}>
                  {e.blurb}
                </AppText>
              </View>
              <Icon name="arrow-right-01" size={16} color={colors.muted} strokeWidth={2} />
            </Pressable>
          ))}

          {/* The jyotishi isn't a ceremony — it's who you ask before you fix one. */}
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${ASTROLOGY.label}. ${ASTROLOGY.blurb}`}
            onPress={() => router.push({ pathname: '/browse', params: { category: 'astrologer' } })}
            style={({ pressed }) => [styles.row, styles.line, pressed && { backgroundColor: colors.fill }]}>
            <View style={styles.well}>
              <EventIcon kind="astrology" size={30} />
            </View>
            <View style={styles.flex}>
              <AppText size={15.5} weight="bold">
                {ASTROLOGY.label}
                <AppText font="neBody" size={13.5} weight="medium" color={colors.muted}>
                  {` · ${ASTROLOGY.ne}`}
                </AppText>
              </AppText>
              <AppText size={13} lineHeight={18} color={colors.muted}>
                {ASTROLOGY.blurb}
              </AppText>
            </View>
            <Icon name="arrow-right-01" size={16} color={colors.muted} strokeWidth={2} />
          </Pressable>

          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Something else. A chhewar, a reception, an anniversary."
            onPress={() => open('other')}
            style={({ pressed }) => [styles.row, styles.line, pressed && { backgroundColor: colors.fill }]}>
            <View style={[styles.well, styles.wellDashed]}>
              <AppText size={20} weight="bold" color={festive.maroon}>
                +
              </AppText>
            </View>
            <View style={styles.flex}>
              <AppText size={15.5} weight="bold">
                Something else
              </AppText>
              <AppText size={13} lineHeight={18} color={colors.muted}>
                A chhewar, a reception, an anniversary — name it yourself.
              </AppText>
            </View>
            <Icon name="arrow-right-01" size={16} color={colors.muted} strokeWidth={2} />
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: festive.bg },
  pad: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 40 },
  card: { marginTop: 16, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  row: { minHeight: 72, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 13 },
  line: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  well: { width: 50, height: 50, borderRadius: 16, backgroundColor: festive.petal, alignItems: 'center', justifyContent: 'center' },
  wellDashed: { backgroundColor: colors.white, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#D9B98A' },
});
