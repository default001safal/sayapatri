import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { OnboardingScreen } from '@/components/onboarding';
import { DIAL_CODES } from '@/data/places';
import { sendCode, SIGN_IN, toE164 } from '@/lib/auth';
import { useBusiness } from '@/store/business';
import { colors, fonts, radius } from '@/theme/tokens';

/** Step 3: the number requests arrive on. Also the sign-in for a returning vendor. */
export default function PhoneStep() {
  const { returning, claim } = useLocalSearchParams<{ returning?: string; claim?: string }>();
  const { phone, update } = useBusiness();
  // Vendors are in Nepal.
  const [dial, setDial] = useState(() => Math.max(0, DIAL_CODES.findIndex((d) => d.id === 'NP')));
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(false);
  const [sending, setSending] = useState(false);
  const d = DIAL_CODES[dial];
  const digits = phone.replace(/\D/g, '');

  const next = async () => {
    // Without texted codes, the number is only where requests go; sign-in is the next screen.
    if (!SIGN_IN.phone) {
      router.push({ pathname: '/onboarding/signin', params: { returning, claim } });
      return;
    }
    setSending(true);
    setError('');
    const e164 = toE164(d.code, phone);
    const result = await sendCode(e164);
    setSending(false);
    if (!result.ok) return setError(result.message);
    router.push({ pathname: '/onboarding/code', params: { to: `${d.code} ${phone}`, e164, returning, claim } });
  };

  return (
    <OnboardingScreen
      step={claim ? 2 : returning ? 1 : 4}
      eyebrow={returning ? 'फेरि स्वागत छ' : 'तपाईंको नम्बर'}
      title={returning ? 'Welcome back' : 'Where should requests go?'}
      lead={
        returning
          ? 'Enter the number you signed up with. We’ll text you a code.'
          : !SIGN_IN.phone
            ? 'The number couples’ requests come to. We’ll tell you here, too, when a couple asks for your date.'
            : claim
              ? 'The number couples’ requests should come to. We’ll text you a code to sign in.'
              : 'We’ll text you a code to sign in, and tell you here when a couple asks for your date.'
      }
      cta={sending ? 'Sending…' : SIGN_IN.phone ? 'Send code' : 'Continue'}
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
        <AppText size={14} color={colors.sindoor} accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </AppText>
      ) : null}
      <View style={styles.hint}>
        <Icon name="lock-key" size={15} color={colors.muted} strokeWidth={1.7} />
        <AppText size={13} lineHeight={18} color={colors.muted} style={styles.flex}>
          Couples message you in the app. Your number is only shared when you choose to share it.
        </AppText>
      </View>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  label: { marginTop: 24 },
  row: { marginTop: 8, flexDirection: 'row', gap: 8 },
  dial: { height: 52, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 4 },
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
  hint: { marginTop: 12, flexDirection: 'row', gap: 8 },
  error: { marginTop: 10 },
});
