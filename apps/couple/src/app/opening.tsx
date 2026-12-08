import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { PrimaryButton, TextButton } from '@/components/buttons';
import { TextField } from '@/components/fields';
import { Mark } from '@/components/Mark';
import { PreviewUnlock } from '@/components/PreviewUnlock';
import { CITIES } from '@/data/places';
import { bothCalendars, LAUNCH_CITIES, useLaunchInfo, VENDOR_WEB } from '@/lib/launch';
import { DEMO } from '@/lib/mode';
import * as api from '@/data/api';
import { addMonths, monthName, todayBs } from '@/lib/bs-calendar';
import { track } from '@/lib/track';
import { page } from '@/lib/web';
import { colors, festive, radius } from '@/theme/tokens';

const ne = (city: string) => CITIES.find(([en]) => en === city)?.[1] ?? city;
const CEREMONIES: [string, string, string][] = [
  ['wedding', 'Wedding', 'बिहे'], ['pasni', 'Pasni', 'पास्नी'], ['bratabandha', 'Bratabandha', 'ब्रतबन्ध'], ['housewarming', 'Griha pravesh', 'गृहप्रवेश'],
  ['birthday', 'Birthday', 'जन्मदिन'], ['puja', 'Puja', 'पूजा'], ['rites', 'Rites', 'काजकिरिया'],
];
/** The next eight Nepali months, from this one. */
const MONTHS = Array.from({ length: 8 }, (_, i) => {
  const t = todayBs();
  const { year, month } = addMonths(t.year, t.month, i);
  return { key: `${year}-${String(month).padStart(2, '0')}`, en: monthName(month), year: String(year) };
});

function Choice({ on, en, ne: nep, onPress }: { on: boolean; en: string; ne: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" aria-checked={on} onPress={onPress} style={[styles.city, on && styles.cityOn]}>
      <AppText size={14} weight="semibold" color={on ? colors.white : colors.ink}>{en}</AppText>
      <AppText font="neBody" size={12} color={on ? 'rgba(255,255,255,0.85)' : colors.muted}>{nep}</AppText>
    </Pressable>
  );
}

const looksLikeContact = (s: string) => /\S+@\S+\.\S+/.test(s) || s.replace(/\D/g, '').length >= 9;

/**
 * Before couples open (Falgun 1, 2083), the couple app is this one page: when it opens, where,
 * and a way to hear on the day. Vendors are signing up in the meantime, so couples arrive to a
 * full marketplace.
 */
export default function OpeningScreen() {
  const l = useLaunchInfo();
  const [contact, setContact] = useState('');
  const [city, setCity] = useState<string | undefined>();
  const [ceremony, setCeremony] = useState<string | undefined>();
  const [month, setMonth] = useState<string | undefined>();
  const [state, setState] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const ok = looksLikeContact(contact.trim());

  const join = async () => {
    if (!ok || state === 'saving') return;
    setState('saving');
    track('launch_list_joined', { city: city ?? '', ceremony: ceremony ?? '', month: month ?? '' });
    if (DEMO) return setState('done');
    // Vendors see only counts: how many families near them plan which ceremony, in which month.
    api.joinWaitlist(contact, city, ceremony, month).then(() => setState('done'), () => setState('error'));
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, page]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.brand}>
          <PreviewUnlock onUnlocked={() => router.replace('/')}>
            <Mark size={44} />
          </PreviewUnlock>
          <AppText font="ne" weight="semibold" size={28} lineHeight={34} color={festive.heading}>
            सयपत्री
          </AppText>
        </View>

        <AppText font="ne" weight="semibold" size={17} lineHeight={23} color={colors.sindoor} style={styles.eyebrow}>
          फागुन १ गतेदेखि खुल्दैछ
        </AppText>
        <AppText size={30} lineHeight={36} weight="bold" color={festive.heading} accessibilityRole="header" style={styles.tight}>
          {`Opening ${bothCalendars(l.couplesOpen).replace(' (', '\n(')}`}
        </AppText>
        <AppText size={15.5} lineHeight={23} color={colors.muted} style={styles.lead}>
          Pasni, bratabandha, weddings, pujas: every ceremony, planned in one place. See who’s free on your saait, their prices upfront, and ask them in one tap. Vendors are setting up now, so it’s full when you arrive.
        </AppText>

        <AppText size={14} weight="bold" style={styles.label}>
          Opening in
        </AppText>
        <View style={styles.cities}>
          {LAUNCH_CITIES.map((c) => {
            const on = city === c;
            return (
              <Pressable key={c} accessibilityRole="radio" aria-checked={on} onPress={() => setCity(on ? undefined : c)} style={[styles.city, on && styles.cityOn]}>
                <AppText size={14} weight="semibold" color={on ? colors.white : colors.ink}>
                  {c}
                </AppText>
                <AppText font="neBody" size={12} color={on ? 'rgba(255,255,255,0.85)' : colors.muted}>
                  {ne(c)}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <AppText size={14} weight="bold" style={styles.label}>
          Planning
        </AppText>
        <View style={styles.cities}>
          {CEREMONIES.map(([id, en, nep]) => (
            <Choice key={id} on={ceremony === id} en={en} ne={nep} onPress={() => setCeremony(ceremony === id ? undefined : id)} />
          ))}
        </View>
        <AppText size={14} weight="bold" style={styles.label}>
          Around
        </AppText>
        <View style={styles.cities}>
          {MONTHS.map((m) => (
            <Choice key={m.key} on={month === m.key} en={m.en} ne={m.year} onPress={() => setMonth(month === m.key ? undefined : m.key)} />
          ))}
        </View>

        <View style={styles.card}>
          {state === 'done' ? (
            <>
              <AppText size={18} weight="bold">
                You’re on the list
              </AppText>
              <AppText size={14.5} lineHeight={21} color={colors.muted}>
                {`We’ll tell you on ${bothCalendars(l.couplesOpen)}${city ? `, with who’s free in ${city}` : ''}.`}
              </AppText>
            </>
          ) : (
            <>
              <AppText size={17} weight="bold">
                Tell me when it opens
              </AppText>
              <AppText size={14} lineHeight={20} color={colors.muted} style={styles.hint}>
                {city ? `Your email or phone. We’ll message once, on the day, about ${city}.` : 'Your email or phone. Pick your city above if you like. We’ll message once, on the day.'}
              </AppText>
              <TextField label="Email or phone" value={contact} onChangeText={setContact} placeholder="you@example.com or 98…" autoCapitalize="none" keyboardType="email-address" />
              {state === 'error' ? (
                <AppText size={13.5} color={colors.sindoor} style={styles.hint}>
                  That didn’t go through. Try again in a moment.
                </AppText>
              ) : null}
              <PrimaryButton label={state === 'saving' ? 'Adding you…' : 'Remind me'} disabled={!ok || state === 'saving'} onPress={join} style={styles.cta} />
            </>
          )}
        </View>

        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(VENDOR_WEB)} style={({ pressed }) => [styles.vendor, pressed && { opacity: 0.85 }]}>
          <View style={styles.flex}>
            <AppText size={15} weight="bold" color={festive.maroon}>
              Run a business? Vendors open first
            </AppText>
            <AppText size={13.5} lineHeight={19} color={colors.muted}>
              {`The first ${l.foundingCap.toLocaleString('en-US')} get Premium free until ${bothCalendars(l.foundingUntil)}; venues get Business.`}
            </AppText>
          </View>
          <AppText size={18} color={festive.maroon}>
            ›
          </AppText>
        </Pressable>

        <View style={styles.links}>
          <TextButton label="Terms" size={13.5} color={colors.muted} onPress={() => router.push({ pathname: '/legal', params: { doc: 'terms' } })} />
          <TextButton label="Privacy" size={13.5} color={colors.muted} onPress={() => router.push({ pathname: '/legal', params: { doc: 'privacy' } })} />
          <TextButton label="Help" size={13.5} color={colors.muted} onPress={() => router.push('/help')} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tight: { letterSpacing: -0.6 },
  screen: { flex: 1, backgroundColor: colors.lokta },
  content: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 48 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  eyebrow: { marginTop: 32 },
  lead: { marginTop: 12 },
  label: { marginTop: 26, marginBottom: 10 },
  cities: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  city: { minHeight: 48, paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: festive.border, justifyContent: 'center' },
  cityOn: { backgroundColor: colors.sindoor, borderColor: colors.sindoor },
  card: { marginTop: 24, padding: 18, borderRadius: radius.lg, backgroundColor: colors.white, gap: 6 },
  hint: { marginBottom: 6 },
  cta: { marginTop: 10 },
  vendor: { marginTop: 16, padding: 16, borderRadius: radius.lg, borderWidth: 1.5, borderColor: festive.border, flexDirection: 'row', alignItems: 'center', gap: 12 },
  links: { marginTop: 20, flexDirection: 'row', justifyContent: 'center', gap: 18 },
});
