import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, NeWord } from '@/components/AppText';
import { PrimaryButton, TextButton } from '@/components/buttons';
import { useColumnWidth } from '@/components/decor';
import { FaceStack } from '@/components/family';
import { Icon, type IconName } from '@/components/Icon';
import { Mark } from '@/components/Mark';
import { Sheet } from '@/components/sheet';
import { SayapatriBadge } from '@/components/ui';
import { PRIVACY, TERMS } from '@/data/legal';
import { useEvents } from '@/store/events';
import { usePlanner } from '@/store/planner';
import { colors } from '@/theme/tokens';

const DHAKA = require('../../../assets/images/dhaka-tone.png');

/** Every line on Welcome, in English and in Nepali (the toggle top right). */
const COPY = {
  en: {
    toggle: 'नेपाली',
    toggleLabel: 'नेपालीमा हेर्नुहोस् (View in Nepali)',
    hello: 'Welcome to',
    sub: 'Every ceremony, one place to plan it.',
    promises: ['Verified vendors', 'Free on your saait', 'Prices upfront'],
    cta: 'Get started',
    account: 'I already have an account',
    join: 'Joining family? Enter an invite code',
  },
  ne: {
    toggle: 'English',
    toggleLabel: 'View in English',
    hello: 'स्वागत छ',
    sub: 'बिहे, ब्रतबन्ध, पास्नी — सबैको तयारी एकै ठाउँमा।',
    promises: ['जाँचेका मान्छे', 'तपाईंको साइतमा खाली', 'रेट पहिल्यै'],
    cta: 'सुरु गरौं',
    account: 'मेरो खाता पहिले नै छ',
    join: 'परिवारको योजनामा जोडिने? कोड हाल्नुस्',
  },
};
const PROMISE_ICONS: IconName[] = ['checkmark-badge-01', 'calendar-heart', 'wallet-01'];

/** The short version on Welcome; the whole of each is on /legal. */
const LEGAL = { terms: TERMS, privacy: PRIVACY };

/** Opens like a wedding card: a tone-on-tone dhaka at the top, नमस्ते, the flower and three promises. */
export default function WelcomeScreen() {
  // Someone who tapped "Start another", or "Plan a pasni", is mid-way through setting up a second
  // ceremony — Welcome is not where they asked to be.
  const pending = useEvents((s) => s.pendingFrom);
  const picked = usePlanner((s) => s.pickedKind);
  useEffect(() => {
    if (pending) router.replace(picked ? '/onboarding/couple' : '/onboarding/what');
  }, [pending, picked]);
  const insets = useSafeAreaInsets();
  const width = useColumnWidth();
  const lang = usePlanner((s) => s.lang);
  const setLang = usePlanner((s) => s.setLang);
  const [legal, setLegal] = useState<keyof typeof LEGAL | null>(null);
  const ne = lang === 'ne';
  const t = COPY[lang];
  const bodyFont = ne ? 'neBody' : 'body';

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <Image source={DHAKA} accessible={false} style={[styles.dhaka, { width, height: (width * 400) / 390 }]} contentFit="cover" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.toggleLabel}
        onPress={() => setLang(ne ? 'en' : 'ne')}
        style={({ pressed }) => [styles.lang, { top: insets.top + 34 }, pressed && { backgroundColor: colors.lokta }]}>
        <Icon name="globe-02" size={16} strokeWidth={1.7} />
        <AppText font={ne ? 'body' : 'neBody'} size={14} weight="semibold" lineHeight={18}>
          {t.toggle}
        </AppText>
      </Pressable>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.namasteRow}>
          <View style={styles.dash} />
          <AppText font="ne" weight="semibold" size={18} lineHeight={23} color={colors.sindoor}>
            नमस्ते
          </AppText>
          <View style={styles.dash} />
        </View>
        <AppText font={bodyFont} size={14} weight="medium" color={colors.muted}>
          {t.hello}
        </AppText>
        <Mark size={92} style={styles.mark} />
        <AppText font="ne" weight="semibold" size={46} lineHeight={68} accessibilityLabel="सयपत्री, Sayapatri" style={styles.wordmark}>
          सयपत्री
        </AppText>
        <View style={styles.divider} />
        {ne ? (
          <AppText font="ne" weight="semibold" size={30} lineHeight={54} align="center" accessibilityRole="header" style={styles.title}>
            <NeWord>साइत</NeWord> देखि <NeWord>सम्झना</NeWord> सम्म
          </AppText>
        ) : (
          <AppText font="display" size={30} lineHeight={54} align="center" accessibilityRole="header" style={styles.title}>
            From <NeWord>साइत</NeWord> to <NeWord>सम्झना</NeWord>
          </AppText>
        )}
        <AppText font={bodyFont} size={15.5} lineHeight={22} color={colors.muted} align="center" style={styles.sub}>
          {t.sub}
        </AppText>
        <View style={styles.promises}>
          {t.promises.map((label, i) => (
            <View key={label} style={styles.promise}>
              <SayapatriBadge icon={PROMISE_ICONS[i]} size={56} />
              <AppText font={bodyFont} size={13} weight="semibold" align="center" lineHeight={17}>
                {label}
              </AppText>
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 22 }]}>
        <PrimaryButton label={t.cta} onPress={() => router.push('/onboarding/what')} />
        <TextButton label={t.account} onPress={() => router.push('/onboarding/phone')} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.join}
          onPress={() => router.push('/onboarding/join')}
          style={({ pressed }) => [styles.join, pressed && { backgroundColor: colors.fillPressed }]}>
          <FaceStack people={[{ id: 'ama', name: 'Am' }, { id: 'buwa', name: 'Bu' }]} size={24} ring={colors.fill} />
          <AppText font={bodyFont} size={14} weight="semibold" color={colors.sindoor}>
            {t.join}
          </AppText>
        </Pressable>
        {ne ? (
          <AppText font="neBody" size={12} lineHeight={17} color={colors.muted} align="center">
            जारी राख्दा तपाईं हाम्रा{' '}
            <AppText font="neBody" size={12} color={colors.ink} style={styles.link} onPress={() => setLegal('terms')}>
              सर्तहरू
            </AppText>{' '}
            र{' '}
            <AppText font="neBody" size={12} color={colors.ink} style={styles.link} onPress={() => setLegal('privacy')}>
              गोपनीयता नीति
            </AppText>
            मा सहमत हुनुहुन्छ।
          </AppText>
        ) : (
          <AppText size={12} lineHeight={17} color={colors.muted} align="center">
            By continuing, you agree to our{' '}
            <AppText size={12} color={colors.ink} style={styles.link} accessibilityRole="link" onPress={() => setLegal('terms')}>
              Terms
            </AppText>{' '}
            and{' '}
            <AppText size={12} color={colors.ink} style={styles.link} accessibilityRole="link" onPress={() => setLegal('privacy')}>
              Privacy Policy
            </AppText>
            .
          </AppText>
        )}
      </View>

      {legal ? (
        <Sheet visible onClose={() => setLegal(null)} ne={LEGAL[legal].ne} title={LEGAL[legal].title} footer={<PrimaryButton label="Got it" onPress={() => setLegal(null)} style={styles.flex} />}>
          {LEGAL[legal].summary.map((p) => (
            <AppText key={p} size={15} lineHeight={22} style={styles.para}>
              {p}
            </AppText>
          ))}
          <TextButton
            label={`Read the whole ${legal === 'terms' ? 'terms' : 'policy'}`}
            size={15}
            color={colors.sindoor}
            onPress={() => {
              const doc = legal;
              setLegal(null);
              router.push({ pathname: '/onboarding/legal', params: { doc } });
            }}
          />
        </Sheet>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.lokta },
  dhaka: { position: 'absolute', top: 0, left: 0 },
  lang: {
    position: 'absolute',
    right: 14,
    zIndex: 2,
    height: 34,
    marginTop: 5,
    paddingHorizontal: 14,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  content: { paddingTop: 104, paddingHorizontal: 26, paddingBottom: 24, alignItems: 'center' },
  namasteRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dash: { width: 12, height: 1, backgroundColor: '#D7C8B2', marginTop: -3 },
  mark: { marginTop: 18 },
  wordmark: { marginTop: 14 },
  divider: { marginTop: 10, width: 162, height: 1, backgroundColor: '#D7C8B2' },
  title: { marginTop: 34, letterSpacing: -0.3 },
  sub: { marginTop: 10 },
  promises: { marginTop: 30, flexDirection: 'row', alignSelf: 'stretch', gap: 8 },
  promise: { flex: 1, alignItems: 'center', gap: 8 },
  footer: { paddingHorizontal: 20, paddingTop: 12, gap: 6 },
  link: { textDecorationLine: 'underline' },
  join: { alignSelf: 'center', marginBottom: 6, height: 40, paddingLeft: 8, paddingRight: 14, borderRadius: 20, backgroundColor: colors.fill, flexDirection: 'row', alignItems: 'center', gap: 8 },
  para: { marginBottom: 12 },
});
