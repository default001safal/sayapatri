import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/buttons';
import { Icon } from '@/components/Icon';
import { BackHeader } from '@/components/ui';
import { EVENT_KINDS, defaultEvents, type EventKind } from '@/data/events';
import { getCategory } from '@/data/categories';
import { page } from '@/lib/web';
import { useBusiness } from '@/store/business';
import { colors, layout, radius } from '@/theme/tokens';

/**
 * Which ceremonies this business works. Families planning anything else never see the listing, so
 * a mandap maker isn't offered for a shraddha and a pandit turns up for all of them.
 */
export default function CeremoniesScreen() {
  const category = useBusiness((s) => s.category);
  const events = useBusiness((s) => s.events);
  const update = useBusiness((s) => s.update);
  const chosen = events.length ? events : defaultEvents(category);

  const toggle = (kind: EventKind) => {
    const next = chosen.includes(kind) ? chosen.filter((k) => k !== kind) : [...chosen, kind];
    // Never leave it empty: with nothing ticked no couple could ever find them.
    update({ events: next.length ? next : defaultEvents(category) });
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.pad}>
        <BackHeader ne="कुन-कुन कार्यक्रम?" title="What you work" />
      </View>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <AppText size={14.5} lineHeight={20} color={colors.muted}>
          {`Families see you when they're planning one of these. Most ${getCategory(category).label.toLowerCase()} work more than one.`}
        </AppText>
        <View style={styles.chips}>
          {EVENT_KINDS.map((e) => (
            <Chip key={e.kind} label={e.label} selected={chosen.includes(e.kind)} onPress={() => toggle(e.kind)} />
          ))}
        </View>
        <View style={styles.note}>
          <Icon name="information-circle" size={16} color={colors.muted} strokeWidth={1.7} />
          <AppText size={13} lineHeight={18} color={colors.muted} style={styles.flex}>
            {chosen.length === EVENT_KINDS.length
              ? 'You turn up for every ceremony.'
              : `You won't be shown to families planning the ${EVENT_KINDS.filter((e) => !chosen.includes(e.kind)).map((e) => e.label.toLowerCase()).join(', ')}.`}
          </AppText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  pad: { paddingHorizontal: layout.gutter },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 40 },
  chips: { marginTop: 18, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { marginTop: 20, padding: 14, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
});
