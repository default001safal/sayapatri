import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton, TextButton } from '@/components/buttons';
import { Toggle } from '@/components/controls';
import { TextField } from '@/components/fields';
import { Icon } from '@/components/Icon';
import { MalaIntro } from '@/components/mala';
import { BackHeader, TikaChip } from '@/components/ui';
import { EVENT_KINDS, type EventKind } from '@/data/events';
import { dateLabel, type DateKey } from '@/lib/bs-calendar';
import { LIMITS, planNow } from '@/lib/launch';
import { askMala, EXAMPLES, nextDate, type SetupDraft } from '@/lib/mala';
import { page } from '@/lib/web';
import { useBusiness, type PriceUnit } from '@/store/business';
import { colors, fonts, radius } from '@/theme/tokens';

/** The most a business can show, whatever the plan (the database allows four). */
const MAX_PACKAGES = 4;
type Which = 'both' | 'en' | 'ne';
type PkgDraft = { name: string; price: string; unit: PriceUnit; includes: string; on: boolean };


/**
 * Mala sets up a page from a few lines in the vendor's own words. Free on every plan. Nothing
 * changes until they tap "Use this"; they can edit every line first, and prices are only ever
 * ones they wrote.
 */
export default function MalaScreen() {
  const b = useBusiness();
  const plan = planNow(b.plan, b.planUntil);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<SetupDraft | null>(null);
  const [which, setWhich] = useState<Which>('both');
  const [en, setEn] = useState('');
  const [ne, setNe] = useState('');
  const [events, setEvents] = useState<EventKind[]>(b.events);
  const [pkgs, setPkgs] = useState<PkgDraft[]>([]);
  const [days, setDays] = useState<{ key: DateKey; on: boolean }[]>([]);
  const [left, setLeft] = useState<number | undefined>();

  const write = async () => {
    setBusy(true);
    const res = await askMala('setup', { text, name: b.name, category: b.category, area: b.area }, 'en', plan);
    setBusy(false);
    if (!res.ok) {
      b.showToast({ text: res.error ?? 'Mala couldn’t answer just now.', icon: 'information-circle' });
      return;
    }
    const d = res.draft;
    setDraft(d);
    setLeft(res.runsLeft);
    setEn(d.about_en);
    setNe(d.about_ne);
    setWhich(d.about_en && d.about_ne ? 'both' : d.about_ne ? 'ne' : 'en');
    setEvents([...new Set([...b.events, ...(d.events as EventKind[])])]);
    setPkgs(d.packages.map((p) => ({ name: p.name, price: p.price ? String(p.price) : '', unit: p.unit, includes: p.includes.join(', '), on: true })));
    setDays(d.booked.flatMap((x) => (nextDate(x.month, x.day) ? [{ key: nextDate(x.month, x.day)!, on: true }] : [])));
  };

  const room = Math.max(0, Math.min(MAX_PACKAGES, LIMITS[plan].packages) - b.packages.length);
  const use = () => {
    const about = which === 'both' ? [en.trim(), ne.trim()].filter(Boolean).join('\n\n') : which === 'en' ? en.trim() : ne.trim();
    b.update({ about: about || b.about, events: events.length ? events : b.events });
    const chosen = pkgs.filter((p) => p.on && p.name.trim() && Number(p.price) > 0);
    chosen.slice(0, room).forEach((p, i) =>
      b.savePackage({ id: `pkg-${Date.now().toString(36)}-${i}`, name: p.name.trim(), price: Number(p.price), unit: p.unit, includes: p.includes.split(',').map((x) => x.trim()).filter(Boolean) }),
    );
    days.filter((d) => d.on && b.calendar[d.key] !== 'booked').forEach((d) => b.setDay(d.key, 'booked'));
    const skipped = chosen.length - Math.min(chosen.length, room);
    b.showToast({
      text: skipped ? `Your page is updated. ${skipped === 1 ? 'One package didn’t fit' : `${skipped} packages didn’t fit`} on your plan.` : 'Your page is updated. Have a look at how families see it.',
      icon: 'tick-02',
      action: { label: 'Preview', onPress: () => router.push('/preview') },
    });
    router.back();
  };

  const setPkg = (i: number, patch: Partial<PkgDraft>) => setPkgs((l) => l.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const unitWord = (u: PriceUnit) => (u === 'plate' ? 'a plate' : u === 'piece' ? 'each' : 'for the event');

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, page]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <BackHeader title="Set up with Mala" ne="मालासँग पेज बनाउनुहोस्" sub="Free on every plan" />

        {!draft ? (
          <>
            <MalaIntro />
            <TextField
              label="Your business, in your own words"
              labelNe="आफ्नै शब्दमा"
              value={text}
              onChangeText={setText}
              multiline
              placeholder="What you do, for which ceremonies, where, what you charge, and any dates you’re already booked. Nepali, English or both."
              style={styles.field}
            />
            <TextButton label="Show me an example" size={14} color={colors.sindoor} onPress={() => setText(EXAMPLES[b.category] ?? EXAMPLES.catering)} style={styles.example} />
            {busy ? (
              <View style={styles.working}>
                <ActivityIndicator color={colors.sindoor} />
                <AppText size={14} color={colors.muted}>
                  Mala is writing your page…
                </AppText>
              </View>
            ) : (
              <PrimaryButton label="Write my page" onPress={write} disabled={text.trim().length < 15} style={styles.go} />
            )}
            <AppText size={13} lineHeight={19} color={colors.muted} style={styles.small}>
              Mala never adds a price you didn’t give, and nothing on your page changes until you tap “Use this”.
            </AppText>
          </>
        ) : (
          <>
            <Section title="About your business" ne="परिचय">
              <View style={styles.which}>
                {(['both', 'en', 'ne'] as Which[]).map((w) => (
                  <TikaChip key={w} label={w === 'both' ? 'Both' : w === 'en' ? 'English' : 'नेपाली'} on={which === w} onPress={() => setWhich(w)} />
                ))}
              </View>
              {which !== 'ne' ? <Editable value={en} onChange={setEn} label="In English" /> : null}
              {which !== 'en' ? <Editable value={ne} onChange={setNe} label="नेपालीमा" nepali /> : null}
            </Section>

            <Section title="Ceremonies you work" ne="कुन कुन संस्कार">
              <View style={styles.chips}>
                {EVENT_KINDS.filter((e) => e.kind !== 'other').map((e) => (
                  <TikaChip key={e.kind} label={e.label} on={events.includes(e.kind)} onPress={() => setEvents((l) => (l.includes(e.kind) ? l.filter((x) => x !== e.kind) : [...l, e.kind]))} />
                ))}
              </View>
            </Section>

            {pkgs.length ? (
              <Section title="Packages" ne="प्याकेज" sub={room ? `Room for ${room} more on your plan.` : 'Your plan’s packages are full. Remove one in Prices to add these.'}>
                {pkgs.map((p, i) => (
                  <View key={i} style={[styles.pkg, !p.on && styles.off]}>
                    <View style={styles.pkgHead}>
                      <TextInput value={p.name} onChangeText={(t) => setPkg(i, { name: t })} accessibilityLabel="Package name" style={[styles.input, styles.flex, styles.pkgName]} />
                      <Toggle value={p.on} onChange={() => setPkg(i, { on: !p.on })} label={`Add ${p.name}`} />
                    </View>
                    <View style={styles.priceRow}>
                      <AppText size={15} weight="semibold">
                        Rs
                      </AppText>
                      <TextInput value={p.price} onChangeText={(t) => setPkg(i, { price: t.replace(/[^0-9]/g, '') })} keyboardType="number-pad" placeholder="Add a price" placeholderTextColor={colors.placeholder} accessibilityLabel={`${p.name} price`} style={[styles.input, styles.price]} />
                      <AppText size={14} color={colors.muted}>
                        {unitWord(p.unit)}
                      </AppText>
                    </View>
                    {!p.price ? (
                      <AppText size={13} color={colors.marigoldDeep}>
                        You didn’t say a price for this one. Add it, or leave it off.
                      </AppText>
                    ) : null}
                    <TextInput value={p.includes} onChangeText={(t) => setPkg(i, { includes: t })} placeholder="What’s included, separated by commas" placeholderTextColor={colors.placeholder} accessibilityLabel={`${p.name}: what’s included`} style={styles.input} />
                  </View>
                ))}
              </Section>
            ) : null}

            {days.length ? (
              <Section title="Days you said you’re booked" ne="बुक भएका दिन">
                {days.map((d, i) => (
                  <Pressable key={d.key} accessibilityRole="checkbox" accessibilityState={{ checked: d.on }} onPress={() => setDays((l) => l.map((x, j) => (j === i ? { ...x, on: !x.on } : x)))} style={styles.day}>
                    {d.on ? <Icon name="checkmark-circle-02" size={20} color={colors.sindoor} /> : <View style={styles.ring} />}
                    <AppText size={15}>{dateLabel(d.key)}</AppText>
                  </Pressable>
                ))}
              </Section>
            ) : null}

            {draft.missing.length ? (
              <Section title="Mala would also like to know" ne="अझै थप्न सकिने कुरा">
                {draft.missing.map((m) => (
                  <View key={m} style={styles.ask}>
                    <Icon name="sparkles" size={16} color={colors.marigoldDeep} />
                    <AppText size={14.5} lineHeight={21} style={styles.flex}>
                      {m}
                    </AppText>
                  </View>
                ))}
              </Section>
            ) : null}

            <PrimaryButton label="Use this" onPress={use} style={styles.go} />
            <SecondaryButton label="Start again" icon="sparkles" onPress={() => setDraft(null)} style={styles.again} />
            <AppText size={13} lineHeight={19} color={colors.muted} style={styles.small}>
              {left !== undefined ? `Mala can write ${left} more drafts for you today. ` : ''}Photos are always your own: add them in Photos.
            </AppText>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, ne, sub, children }: { title: string; ne: string; sub?: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText font="ne" size={14} weight="semibold" color={colors.sindoor}>
        {ne}
      </AppText>
      <AppText size={17} weight="bold">
        {title}
      </AppText>
      {sub ? (
        <AppText size={13} lineHeight={18} color={colors.muted}>
          {sub}
        </AppText>
      ) : null}
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

function Editable({ value, onChange, label, nepali = false }: { value: string; onChange: (t: string) => void; label: string; nepali?: boolean }) {
  return (
    <View style={styles.editable}>
      <AppText font={nepali ? 'neBody' : 'body'} size={13} weight="semibold" color={colors.muted}>
        {label}
      </AppText>
      <TextInput value={value} onChangeText={onChange} multiline accessibilityLabel={label} style={[styles.input, styles.about, nepali && { fontFamily: fonts.neBody.regular }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: 20, paddingBottom: 48 },
  flex: { flex: 1 },
  field: { marginTop: 18 },
  example: { alignSelf: 'flex-start', marginTop: 6 },
  go: { marginTop: 20 },
  again: { marginTop: 10 },
  small: { marginTop: 12 },
  working: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 22, padding: 16, borderRadius: radius.lg, backgroundColor: colors.tint },
  section: { marginTop: 20, padding: 18, borderRadius: radius.xl, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, gap: 2 },
  sectionBody: { marginTop: 12, gap: 10 },
  which: { flexDirection: 'row', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  editable: { gap: 6 },
  input: { minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, fontFamily: fonts.body.regular, fontSize: 15, color: colors.ink },
  about: { minHeight: 170, textAlignVertical: 'top', lineHeight: 22 },
  pkg: { gap: 8, padding: 14, borderRadius: radius.lg, backgroundColor: colors.lokta },
  off: { opacity: 0.55 },
  pkgHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pkgName: { fontFamily: fonts.body.semibold },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  price: { width: 130 },
  ring: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: colors.muted },
  day: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  ask: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: radius.md, backgroundColor: colors.tint },
});
