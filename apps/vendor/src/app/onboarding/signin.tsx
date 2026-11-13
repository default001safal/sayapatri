import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { SecondaryButton } from '@/components/buttons';
import { OnboardingScreen } from '@/components/onboarding';
import { afterSignIn } from '@/lib/afterSignIn';
import { isEmail, sendEmailCode, SIGN_IN, signInWithGoogle, useGoogleSignIn } from '@/lib/auth';
import { colors, fonts, radius } from '@/theme/tokens';

/** Signing in when codes don't come by text: Google in one tap, or a code by email. */
export default function SignInStep() {
  const { returning, claim } = useLocalSearchParams<{ returning?: string; claim?: string }>();
  const [email, setEmail] = useState('');
  const [focused, setFocused] = useState(false);
  const [sending, setSending] = useState(false);
  const [google, setGoogle] = useState(false);
  const [error, setError] = useState('');
  const ready = isEmail(email);
  const googleOn = useGoogleSignIn();

  const next = async () => {
    setSending(true);
    setError('');
    const result = await sendEmailCode(email);
    setSending(false);
    if (!result.ok) return setError(result.message);
    router.push({ pathname: '/onboarding/code', params: { to: email.trim(), email: email.trim(), returning, claim } });
  };

  const withGoogle = async () => {
    setGoogle(true);
    setError('');
    const result = await signInWithGoogle();
    if (!result.ok) {
      setGoogle(false);
      if (!('cancelled' in result)) setError(result.message);
      return;
    }
    // The browser's link back may still be settling the screen underneath; let it.
    await new Promise((r) => setTimeout(r, 300));
    await afterSignIn({ returning, claim, by: 'google' });
    setGoogle(false);
  };

  return (
    <OnboardingScreen
      step={claim ? 3 : returning ? 1 : 5}
      eyebrow={returning ? 'फेरि स्वागत छ' : 'साइन इन'}
      title={returning ? 'Welcome back' : 'Sign in'}
      lead={returning ? 'Sign in the way you did before.' : 'So your business is safe and on any phone you use. Couples never see your email.'}
      cta={sending ? 'Sending…' : 'Email me a code'}
      ctaDisabled={!ready || sending || google}
      onNext={next}>
      {googleOn ? (
        <>
          <SecondaryButton label={google ? 'Opening Google…' : 'Continue with Google'} icon="google" onPress={google ? undefined : withGoogle} style={styles.google} />
          {SIGN_IN.email ? (
            <View style={styles.or} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <View style={styles.rule} />
              <AppText size={13} color={colors.muted}>
                or get a code by email
              </AppText>
              <View style={styles.rule} />
            </View>
          ) : null}
        </>
      ) : null}
      {SIGN_IN.email ? (
        <>
          <AppText size={14} weight="semibold" style={styles.label}>
            Email
          </AppText>
          <TextInput
            accessibilityLabel="Email"
            value={email}
            onChangeText={(t) => {
              setEmail(t);
              setError('');
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onSubmitEditing={() => ready && next()}
            style={[styles.input, (focused || email.length > 0) && styles.inputOn]}
          />
        </>
      ) : null}
      {error ? (
        <AppText size={14} color={colors.sindoor} accessibilityLiveRegion="polite" style={styles.hint}>
          {error}
        </AppText>
      ) : null}
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  google: { marginTop: 22 },
  or: { marginTop: 22, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rule: { flex: 1, height: 1, backgroundColor: colors.line },
  label: { marginTop: 22 },
  input: {
    marginTop: 8,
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
});
