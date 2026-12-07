import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Chip, PrimaryButton, SecondaryButton } from '@/components/buttons';
import { Stepper } from '@/components/controls';
import { BackHeader } from '@/components/ui';
import { todayBs } from '@/lib/bs-calendar';
import { addMonths, BS_MONTHS, monthLabel, saaitCount } from '@/lib/saait-finder';
import { track } from '@/lib/track';
import { page } from '@/lib/web';
import { colors, layout, radius } from '@/theme/tokens';

type Kind = 'pasni' | 'bratabandha' | 'griha' | 'wedding';
const KINDS: [Kind, string, string][] = [['pasni', 'Pasni', 'पास्नी'], ['bratabandha', 'Bratabandha', 'ब्रतबन्ध'], ['griha', 'Griha pravesh', 'गृहप्रवेश'], ['wedding', 'Wedding', 'बिहे']];

/**
 * The saait finder: the window a ceremony usually falls in, worked out from what the family knows
 * (a baby's birth month, a son's age), and a pandit to fix the exact day. Wedding lagan days come
 * from the published patro. We never invent a saait: a pandit gives it.
 */
export default function SaaitFinder() {
  const t = todayBs();
  const [kind, setKind] = useState<Kind>('pasni');
  const [girl, setGirl] = useState(false);
  const [born, setBorn] = useState({ year: t.year, month: t.month });
  const [age, setAge] = useState(7);

  // Pasni: usually the sixth month for a boy, the fifth for a girl (some families wait to the
  // eighth or seventh). Counted from the birth month.
  const pasni = [girl ? 5 : 6, girl ? 7 : 8].map((n) => addMonths(born.year, born.month, n - 1));
  const pandit = () => {
    track('saait_pandit', { kind });
    router.push({ pathname: '/browse', params: { category: 'pandit' } });
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, page]} showsVerticalScrollIndicator={false}>
        <BackHeader title="Find a saait" ne="साइत हेर्नुहोस्" sub="The window first, then a pandit for the day" />
        <View style={styles.chips}>
          {KINDS.map(([id, en, ne]) => <Chip key={id} label={`${en} · ${ne}`} selected={kind === id} onPress={() => setKind(id)} height={40} size={14} />)}
        </View>

        {kind === 'pasni' ? (
          <View style={styles.card}>
            <View style={styles.chips}>
              <Chip label="Son · छोरा" selected={!girl} onPress={() => setGirl(false)} height={38} size={14} />
              <Chip label="Daughter · छोरी" selected={girl} onPress={() => setGirl(true)} height={38} size={14} />
            </View>
            <AppText size={14} weight="semibold" style={styles.gap}>Born in</AppText>
            <View style={styles.chips}>
              {Array.from({ length: 9 }, (_, i) => addMonths(t.year, t.month, i - 8)).map((m) => (
                <Chip key={`${m.year}-${m.month}`} label={monthLabel(m.year, m.month)} selected={born.year === m.year && born.month === m.month} onPress={() => setBorn(m)} height={36} size={13} tika={false} />
              ))}
            </View>
            <Result
              title={`${monthLabel(pasni[0].year, pasni[0].month)}`}
              line={`Most families do a ${girl ? 'daughter’s' : 'son’s'} pasni in the ${girl ? 'fifth' : 'sixth'} month, so ${BS_MONTHS[pasni[0].month - 1]}. If that doesn’t suit, the ${girl ? 'seventh' : 'eighth'}: ${monthLabel(pasni[1].year, pasni[1].month)}.`}
            />
          </View>
        ) : null}

        {kind === 'bratabandha' ? (
          <View style={styles.card}>
            <View style={styles.ageRow}>
              <AppText size={14} weight="semibold">His age now</AppText>
              <Stepper value={age} onChange={setAge} step={1} min={3} max={16} label="Age" />
            </View>
            <Result
              title={age % 2 === 1 ? 'This year works' : 'Next year is the usual one'}
              line={`Many families keep to an odd age (5, 7, 9, 11). Most bratabandhas fall between Magh and Jestha, and Shree Panchami is a favourite day. ${age % 2 === 1 ? `At ${age}, this season fits.` : `At ${age}, next season, when he’s ${age + 1}, fits.`}`}
            />
          </View>
        ) : null}

        {kind === 'griha' ? (
          <View style={styles.card}>
            <Result title="Your pandit picks the day" line="A griha pravesh saait depends on the house and on the family’s stars, so there’s no list to look up. Ask a pandit with the move-in month in mind." />
          </View>
        ) : null}

        {kind === 'wedding' ? (
          <View style={styles.card}>
            <Result title={`${saaitCount(t.year)} lagan days in ${t.year}`} line="Wedding lagan days come from the patro: Sayapatri carries this year’s list. Pick yours and see who’s free on each." />
            <SecondaryButton label="See the lagan days" icon="calendar-heart" onPress={() => router.push('/lagan')} />
          </View>
        ) : null}

        {kind !== 'wedding' ? <PrimaryButton label="Ask a pandit for the exact day" onPress={pandit} style={styles.gapBig} /> : null}
        <AppText size={12.5} lineHeight={18} color={colors.muted} style={styles.gap}>
          These are the usual windows, not a saait. Customs differ by family and community; your pandit has the final word.
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

function Result({ title, line }: { title: string; line: string }) {
  return (
    <View style={styles.result}>
      <AppText size={19} weight="bold">{title}</AppText>
      <AppText size={14} lineHeight={20} color={colors.muted}>{line}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: layout.gutter, paddingBottom: 48 },
  chips: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { marginTop: 16, padding: 16, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, gap: 4 },
  gap: { marginTop: 12 },
  gapBig: { marginTop: 20 },
  ageRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  result: { marginTop: 14, padding: 14, borderRadius: radius.md, backgroundColor: colors.tint, gap: 4 },
});
