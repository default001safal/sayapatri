import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, NeWord } from '@/components/AppText';
import { PrimaryButton, TextButton } from '@/components/buttons';
import { useColumnWidth } from '@/components/decor';
import { Mark } from '@/components/Mark';
import { PreviewUnlock } from '@/components/PreviewUnlock';
import { usePreview } from '@/lib/preview';
import { SayapatriBadge } from '@/components/ui';
import { getCategory } from '@/data/categories';
import { MalaMark } from '@/components/MalaMark';
import { TRADE_PHOTO, WELCOME_TRADES } from '@/data/trade-photos';
import { bothCalendars, useLaunchInfo } from '@/lib/launch';
import { DEMO } from '@/lib/mode';
import { track } from '@/lib/track';
import { colors } from '@/theme/tokens';
import { SIGN_IN } from '@/lib/auth';

const DHAKA = require('../../../assets/images/dhaka-tone.png');

/** The same welcome as the couple app, marked "for vendors". */
export default function VendorWelcome() {
  const insets = useSafeAreaInsets();
  const l = useLaunchInfo();
  // Before Magh 1, listing waits: vendors pre-enrol on the website and hold a founding place.
  const unlocked = usePreview((s) => s.unlocked);
  const early = !DEMO && !unlocked && new Date().toISOString().slice(0, 10) < l.vendorsOpen;
  const width = useColumnWidth();
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <Image source={DHAKA} accessible={false} style={[styles.dhaka, { width, height: (width * 400) / 390 }]} contentFit="cover" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.namasteRow}>
          <View style={styles.dash} />
          <AppText font="ne" weight="semibold" size={18} lineHeight={23} color={colors.sindoor}>
            नमस्ते
          </AppText>
          <View style={styles.dash} />
        </View>
        <AppText size={14} weight="medium" color={colors.muted}>
          Welcome to
        </AppText>
        <PreviewUnlock onUnlocked={() => undefined}>
          <Mark size={84} style={styles.mark} />
        </PreviewUnlock>
        <AppText font="ne" weight="semibold" size={44} lineHeight={52} accessibilityLabel="सयपत्री, Sayapatri" style={styles.wordmark}>
          सयपत्री
        </AppText>
        <View style={styles.pill}>
          <AppText size={13} weight="bold" color={colors.white}>
            for vendors
          </AppText>
          <AppText font="neBody" size={13} weight="semibold" color={colors.marigold}>
            · व्यवसाय
          </AppText>
        </View>
        <AppText font="display" size={29} lineHeight={35} align="center" accessibilityRole="header" style={styles.title}>
          Families with a date,{'\n'}looking for you
        </AppText>
        <AppText size={15.5} lineHeight={22} color={colors.muted} align="center" style={styles.sub}>
          A wedding, a pasni, a puja: every request comes with its <NeWord>साइत</NeWord>, guest count and budget.
        </AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.trades} contentContainerStyle={styles.tradesRow} accessibilityLabel="For florists, caterers, panche baja, makeup artists, jewellers and more">
          {WELCOME_TRADES.map((id) => (
            <View key={id} style={styles.trade}>
              <Image source={TRADE_PHOTO[id]} accessible={false} contentFit="cover" style={styles.tradePhoto} />
              <AppText font="neBody" size={13} weight="semibold" align="center" numberOfLines={1}>
                {getCategory(id).ne}
              </AppText>
            </View>
          ))}
        </ScrollView>
        <View style={styles.mala}>
          <MalaMark size={30} />
          <AppText size={14} lineHeight={20} style={styles.malaText}>
            <AppText size={14} weight="bold">
              Mala
            </AppText>
            {' writes your page for you, in Nepali and English. Free.'}
          </AppText>
        </View>
        <View style={styles.promises}>
          {(
            [
              ['calendar-heart', 'Requests with a date'],
              ['calendar-03', 'Your calendar, your prices'],
              ['checkmark-badge-01', 'A verified badge'],
            ] as const
          ).map(([icon, label]) => (
            <View key={label} style={styles.promise}>
              <SayapatriBadge icon={icon} size={56} />
              <AppText size={13} weight="semibold" align="center" lineHeight={17}>
                {label}
              </AppText>
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 22 }]}>
        {early ? (
          <>
            <AppText size={13.5} lineHeight={19} color={colors.muted} align="center">
              {`Listing opens ${bothCalendars(l.vendorsOpen)}. Pre-enrol now to hold a founding place.`}
            </AppText>
            <PrimaryButton
              label="Pre-enrol my business"
              onPress={() => {
                track('preenrol_opened');
                Linking.openURL(`${l.siteUrl}/join?utm_source=vendor_app`).catch(() => undefined);
              }}
            />
          </>
        ) : (
          <PrimaryButton
            label="List my business"
            onPress={() => {
              track('signup_started');
              router.push('/onboarding/business');
            }}
          />
        )}
        <View style={styles.links}>
          <TextButton label="I have an account" size={14.5} onPress={() => router.push({ pathname: SIGN_IN.phone ? '/onboarding/phone' : '/onboarding/signin', params: { returning: '1' } })} />
          <View style={styles.dot} />
          <TextButton label="I have an invite code" size={14.5} onPress={() => router.push('/onboarding/claim')} />
        </View>
        <AppText size={12} lineHeight={17} color={colors.muted} align="center">
          By continuing, you agree to our{' '}
          <AppText size={12} color={colors.ink} style={styles.link} accessibilityRole="link" onPress={() => router.push({ pathname: '/onboarding/legal', params: { doc: 'terms' } })}>
            Terms
          </AppText>{' '}
          and{' '}
          <AppText size={12} color={colors.ink} style={styles.link} accessibilityRole="link" onPress={() => router.push({ pathname: '/onboarding/legal', params: { doc: 'privacy' } })}>
            Privacy Policy
          </AppText>
          .
        </AppText>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.lokta },
  dhaka: { position: 'absolute', top: 0, left: 0 },
  content: { paddingTop: 80, paddingHorizontal: 26, paddingBottom: 24, alignItems: 'center' },
  namasteRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dash: { width: 12, height: 1, backgroundColor: '#D7C8B2', marginTop: -3 },
  mark: { marginTop: 16 },
  wordmark: { marginTop: 12 },
  pill: { marginTop: 6, height: 28, paddingHorizontal: 12, borderRadius: 14, backgroundColor: colors.sindoor, flexDirection: 'row', alignItems: 'center', gap: 4 },
  title: { marginTop: 28 },
  sub: { marginTop: 10 },
  trades: { marginTop: 24, marginHorizontal: -26, alignSelf: 'stretch', flexGrow: 0 },
  tradesRow: { paddingHorizontal: 26, gap: 10 },
  trade: { width: 108, gap: 6 },
  tradePhoto: { width: 108, height: 136, borderRadius: 14, backgroundColor: colors.lineSoft },
  mala: { marginTop: 18, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignSelf: 'center' },
  malaText: { flexShrink: 1 },
  promises: { marginTop: 20, flexDirection: 'row', alignSelf: 'stretch', gap: 8 },
  promise: { flex: 1, alignItems: 'center', gap: 8 },
  footer: { paddingHorizontal: 20, paddingTop: 12, gap: 6 },
  link: { textDecorationLine: 'underline' },
  links: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', columnGap: 10 },
  dot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: colors.lineStrong },
});
