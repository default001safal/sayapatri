import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Share, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/buttons';
import { Icon } from '@/components/Icon';
import { MalaMark } from '@/components/MalaMark';
import { Sheet } from '@/components/sheet';
import { PLAN_NAME, planNow, type Plan } from '@/lib/launch';
import { askMala, type CaptionDraft, type Lang, type ReportDraft } from '@/lib/mala';
import { useBusiness } from '@/store/business';
import { colors, radius } from '@/theme/tokens';

/** What Mala does on each plan, in the order a vendor meets it. */
export const MALA_PLANS: { plan: Plan; title: string; sub: string }[] = [
  { plan: 'free', title: 'Your page, written for you', sub: 'In Nepali and English, from a few lines in your own words' },
  { plan: 'pro', title: 'Replies and quotes, drafted', sub: 'For every request, with your own packages and prices' },
  { plan: 'premium', title: 'Your month explained, captions written', sub: 'What your numbers mean, and posts for your Instagram' },
];
const RANK: Record<Plan, number> = { free: 0, pro: 1, premium: 2, business: 3 };

/** Mala, introduced: on Home for a new page, and at the top of her own screen. */
export function MalaIntro({ compact = false }: { compact?: boolean }) {
  const b = useBusiness();
  const now = planNow(b.plan, b.planUntil);
  return (
    <View style={styles.intro}>
      <View style={styles.introHead}>
        <MalaMark size={compact ? 44 : 56} />
        <View style={styles.flex}>
          <AppText font="ne" weight="semibold" size={15} color={colors.sindoor}>
            माला, तपाईंको सहयोगी
          </AppText>
          <AppText size={compact ? 18 : 21} lineHeight={compact ? 24 : 27} weight="bold">
            Meet Mala
          </AppText>
        </View>
      </View>
      <AppText size={14.5} lineHeight={21} color={colors.muted} style={styles.introLead}>
        Tell Mala about your business the way you’d tell a family. She writes your page, and you check it before anything goes live.
      </AppText>
      {!compact
        ? MALA_PLANS.map((m) => {
            const has = RANK[now] >= RANK[m.plan];
            return (
              <View key={m.plan} style={styles.planRow}>
                <Icon name={has ? 'checkmark-circle-02' : 'lock-key'} size={20} color={has ? colors.green : colors.muted} />
                <View style={styles.flex}>
                  <AppText size={14.5} weight="semibold">
                    {m.title}
                  </AppText>
                  <AppText size={13} lineHeight={18} color={colors.muted}>
                    {m.sub}
                  </AppText>
                </View>
                <AppText size={12} weight="bold" color={m.plan === 'free' ? colors.green : colors.marigoldDeep}>
                  {m.plan === 'free' ? 'FREE' : PLAN_NAME[m.plan].toUpperCase()}
                </AppText>
              </View>
            );
          })
        : null}
      {compact ? <PrimaryButton label="Set up my page with Mala" onPress={() => router.push('/mala')} style={styles.introButton} /> : null}
    </View>
  );
}

/** When a task needs a better plan: say which, and where to see it. */
export function lockedToast(need: Plan) {
  useBusiness.getState().showToast({
    text: need === 'pro' ? 'Mala drafts replies on Pro and Premium.' : 'Mala does this on Premium.',
    icon: 'information-circle',
    action: { label: 'See plans', onPress: () => router.push('/plan') },
  });
}

function LangSwitch({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  return (
    <View style={styles.langs}>
      {(['en', 'ne'] as Lang[]).map((l) => (
        <Pressable key={l} accessibilityRole="button" accessibilityState={{ selected: lang === l }} onPress={() => onChange(l)} style={[styles.lang, lang === l && styles.langOn]}>
          <AppText font={l === 'ne' ? 'neBody' : 'body'} size={14} weight="semibold" color={lang === l ? colors.white : colors.ink}>
            {l === 'ne' ? 'नेपाली' : 'English'}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

function Working() {
  return (
    <View style={styles.working}>
      <ActivityIndicator color={colors.sindoor} />
      <AppText size={14} color={colors.muted}>
        Mala is writing…
      </AppText>
    </View>
  );
}

/** Premium: the last 30 days in plain words, and what to do next. */
export function MonthSheet({ stats, onClose }: { stats: { views: number; saves: number; requests: number; replied: number; booked: number } | null; onClose: () => void }) {
  const b = useBusiness();
  const [lang, setLang] = useState<Lang>('en');
  const [draft, setDraft] = useState<ReportDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const ask = async (l: Lang) => {
    setLang(l);
    setBusy(true);
    const res = await askMala('report', { stats: stats ?? { views: 0, saves: 0, requests: 0, replied: 0, booked: 0 }, photos: b.photos.length, packages: b.packages.length, days: 30 }, l, planNow(b.plan, b.planUntil));
    setBusy(false);
    if (res.ok) setDraft(res.draft);
    else if (res.locked) {
      onClose();
      lockedToast(res.locked);
    } else b.showToast({ text: res.error ?? 'Mala couldn’t answer just now.', icon: 'information-circle' });
  };
  return (
    <Sheet visible onClose={onClose} ne="तपाईंको महिना" title="Your month, explained" sub="Mala reads your last 30 days and says what to do next.">
      <LangSwitch lang={lang} onChange={(l) => (draft ? ask(l) : setLang(l))} />
      {busy ? <Working /> : null}
      {draft && !busy ? (
        <View style={styles.result}>
          <AppText font={lang === 'ne' ? 'neBody' : 'body'} size={15.5} lineHeight={23}>
            {draft.summary}
          </AppText>
          {draft.tips.map((t) => (
            <View key={t} style={styles.tip}>
              <Icon name="sparkles" size={16} color={colors.marigoldDeep} />
              <AppText font={lang === 'ne' ? 'neBody' : 'body'} size={14.5} lineHeight={21} style={styles.flex}>
                {t}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
      {!draft && !busy ? <PrimaryButton label="Explain my month" onPress={() => ask(lang)} style={styles.sheetButton} /> : null}
    </Sheet>
  );
}

/** Premium: an Instagram caption from the listing, to copy or share. */
export function CaptionSheet({ onClose }: { onClose: () => void }) {
  const b = useBusiness();
  const [lang, setLang] = useState<Lang>('en');
  const [draft, setDraft] = useState<CaptionDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const ask = async (l: Lang) => {
    setLang(l);
    setBusy(true);
    const res = await askMala(
      'caption',
      { name: b.name, category: b.category, area: b.area, about: b.about, events: b.events, packages: b.packages.map((p) => ({ name: p.name, price: p.price, unit: p.unit })) },
      l,
      planNow(b.plan, b.planUntil),
    );
    setBusy(false);
    if (res.ok) setDraft(res.draft);
    else if (res.locked) {
      onClose();
      lockedToast(res.locked);
    } else b.showToast({ text: res.error ?? 'Mala couldn’t answer just now.', icon: 'information-circle' });
  };
  const text = draft ? `${draft.caption}\n\n${draft.hashtags.join(' ')}` : '';
  return (
    <Sheet
      visible
      onClose={onClose}
      ne="इन्स्टाग्राम क्याप्सन"
      title="A caption for Instagram"
      sub="From your page. Post it with your best photo."
      footer={draft && !busy ? <PrimaryButton label="Share caption" onPress={() => Share.share({ message: text })} /> : undefined}>
      <LangSwitch lang={lang} onChange={(l) => (draft ? ask(l) : setLang(l))} />
      {busy ? <Working /> : null}
      {draft && !busy ? (
        <View style={styles.result}>
          <AppText font={lang === 'ne' ? 'neBody' : 'body'} size={15.5} lineHeight={23} selectable>
            {draft.caption}
          </AppText>
          <AppText size={14} lineHeight={20} color={colors.sindoor} selectable>
            {draft.hashtags.join(' ')}
          </AppText>
          <SecondaryButton label="Write another" icon="sparkles" onPress={() => ask(lang)} />
        </View>
      ) : null}
      {!draft && !busy ? <PrimaryButton label="Write my caption" onPress={() => ask(lang)} style={styles.sheetButton} /> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  intro: { padding: 20, borderRadius: radius.xl, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, gap: 10 },
  introHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  introLead: { marginBottom: 4 },
  introButton: { marginTop: 6 },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.lineSoft },
  langs: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  lang: { paddingHorizontal: 16, height: 38, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, justifyContent: 'center', backgroundColor: colors.white },
  langOn: { backgroundColor: colors.sindoor, borderColor: colors.sindoor },
  working: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 20 },
  result: { gap: 12, paddingBottom: 8 },
  tip: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: radius.md, backgroundColor: colors.tint },
  sheetButton: { marginTop: 6 },
});
