import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { SecondaryButton } from '@/components/buttons';
import { Icon } from '@/components/Icon';
import { OnboardingScreen } from '@/components/onboarding';
import { DIAL_CODES } from '@/data/places';
import { sendCode, toE164 } from '@/lib/auth';
import { DEMO } from '@/lib/mode';
import { usePlanner } from '@/store/planner';
import { colors, fonts, radius } from '@/theme/tokens';

/** Phone number first, with Google or Apple as backup. Asked last, once the plan is worth saving. */
export default function PhoneScreen() {
  const { phone, update, abroad, livesIn } = usePlanner();
  // Nepal, unless they told us they're planning from abroad (the same rule as Settings).
  const [dial, setDial] = useState(() => {
    const i = DIAL_CODES.findIndex((d) => (abroad ? d.name === livesIn : d.id === 'NP'));
    return i >= 0 ? i : DIAL_CODES.findIndex((d) => d.id === 'NP');
  });
  const [focused, setFocused] = useState(false);
  const d = DIAL_CODES[dial];
  const digits = phone.replace(/\D/g, '');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const next = async () => {
    setSending(true);
    setError('');
    const e164 = toE164(d.code, phone);
    const result = await sendCode(e164);
    setSending(false);
    if (!result.ok) return setError(result.message);
    router.push({ pathname: '/onboarding/code', params: { to: `${d.code} ${phone}`, e164 } });
  };

  return (
    <OnboardingScreen
      step={7}
      eyebrow="योजना बचाऊँ"
      title="Save your plan"
      lead="We’ll text you a code to sign in. Vendors never see your number unless you give it to them."
      cta={sending ? 'Sending…' : 'Send code'}
      ctaDisabled={digits.length < 7 || sending}
      onNext={next}>
      <AppText size={14} weight="semibold" style={styles.label}>
        Mobile number
      </AppText>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Country code: ${d.name}, ${d.code}. Change`}
          onPress={() => setDial((dial + 1) % DIAL_CODES.length)}
          style={styles.dial}>
          <AppText size={16} weight="semibold">{`${d.id} ${d.code}`}</AppText>
          <Icon name="arrow-down-01" size={16} strokeWidth={2} />
        </Pressable>
        <TextInput
          accessibilityLabel="Mobile number"
          value={phone}
          onChangeText={(t) => update({ phone: t })}
          keyboardType="phone-pad"
          autoComplete="tel-national"
          textContentType="telephoneNumber"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, (focused || digits.length > 0) && styles.inputOn]}
        />
      </View>
      {error ? (
        <AppText size={14} color={colors.sindoor} accessibilityLiveRegion="polite" style={styles.hint}>
          {error}
        </AppText>
      ) : d.id === 'NP' ? null : (
        <AppText size={13} color={colors.muted} style={styles.hint}>
          Planning with a Nepal number? Choose +977.
        </AppText>
      )}
      {/* Google and Apple sign-in aren't switched on in Supabase yet; until they are, these
          would skip sign-in altogether, so they only appear in demo mode. */}
      {DEMO ? (
        <>
          <View style={styles.or} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={styles.rule} />
            <AppText size={13} color={colors.muted}>
              or
            </AppText>
            <View style={styles.rule} />
          </View>
          <View style={styles.social}>
            <SecondaryButton label="Continue with Google" icon="google" onPress={() => router.push('/onboarding/ready')} />
            <SecondaryButton label="Continue with Apple" icon="apple" onPress={() => router.push('/onboarding/ready')} />
          </View>
        </>
      ) : null}
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  label: { marginTop: 24 },
  row: { marginTop: 8, flexDirection: 'row', gap: 8 },
  dial: {
    height: 52,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: 52,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    color: colors.ink,
    fontFamily: fonts.body.regular,
    fontSize: 16,
    outlineWidth: 0,
  },
  inputOn: { borderWidth: 1.5, borderColor: colors.ink, paddingHorizontal: 15.5 },
  hint: { marginTop: 8 },
  or: { marginTop: 26, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rule: { flex: 1, height: 1, backgroundColor: colors.line },
  social: { marginTop: 16, gap: 10 },
});
