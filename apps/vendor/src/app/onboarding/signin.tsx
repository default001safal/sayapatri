import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { SecondaryButton } from '@/components/buttons';
import { GoogleButton } from '@/components/GoogleButton';
import { Icon, type IconName } from '@/components/Icon';
import { OnboardingScreen } from '@/components/onboarding';
import { afterSignIn } from '@/lib/afterSignIn';
import { isEmail, sendEmailCode, SIGN_IN, signInWithGoogle, useGoogleSignIn } from '@/lib/auth';
import { DEMO } from '@/lib/mode';
import { colors, fonts, radius } from '@/theme/tokens';

/**
 * Signing in: Continue with Google. A code by email is parked behind EXPO_PUBLIC_SIGN_IN and comes
 * back below Google when it's listed.
 */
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
    // On the web the page leaves for Google; these say what to do when it comes back.
    const result = await signInWithGoogle({ returning, claim });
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

  // Google switched off in Supabase, or its settings unreachable: say so rather than show nothing.
  const noWayIn = !googleOn && !SIGN_IN.email && !DEMO;

  return (
    <OnboardingScreen
      step={claim ? 3 : returning ? 1 : 5}
      eyebrow={returning ? 'फेरि स्वागत छ' : 'साइन इन'}
      title={returning ? 'Welcome back' : claim ? 'Sign in to claim it' : 'Sign in'}
      lead={
        returning
          ? 'Sign in with the Google account you used before, and your business opens where you left it.'
          : claim
            ? 'One tap with Google and the listing is yours to fill in.'
            : 'One tap with Google keeps your business safe and on any phone or computer you use.'
      }
      footer={
        <View style={styles.footer}>
          {error ? (
            <AppText size={14} lineHeight={20} color={colors.sindoor} accessibilityLiveRegion="polite" align="center">
              {error}
            </AppText>
          ) : null}
          {noWayIn ? (
            <AppText size={14} lineHeight={20} color={colors.muted} align="center">
              Signing in isn’t available right now. Check your connection, then come back to this screen.
            </AppText>
          ) : (
            <GoogleButton onPress={withGoogle} busy={google} />
          )}
          <AppText size={12.5} lineHeight={18} color={colors.muted} align="center">
            We only use your name and email. Families never see your email.
          </AppText>
        </View>
      }>
      {returning ? null : (
        <View style={styles.points}>
          <Point icon="bubble-chat" text="Reply to families from your phone or from a computer" />
          <Point icon="calendar-03" text="Your calendar and prices, the same everywhere you sign in" />
          <Point icon="user-add-01" text="Add your team later, so more than one of you can reply" />
        </View>
      )}
      {SIGN_IN.email ? (
        <>
          <View style={styles.or} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={styles.rule} />
            <AppText size={13} color={colors.muted}>
              or get a code by email
            </AppText>
            <View style={styles.rule} />
          </View>
          <TextInput
            accessibilityLabel="Email"
            placeholder="Email"
            placeholderTextColor={colors.placeholder}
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
          <SecondaryButton label={sending ? 'Sending…' : 'Email me a code'} onPress={!ready || sending ? undefined : next} style={styles.send} />
        </>
      ) : null}
    </OnboardingScreen>
  );
}

function Point({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.point}>
      <View style={styles.well}>
        <Icon name={icon} size={18} color={colors.sindoor} strokeWidth={1.7} />
      </View>
      <AppText size={15} lineHeight={21} style={styles.flex}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  footer: { gap: 12 },
  points: { marginTop: 26, gap: 16 },
  point: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  well: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  send: { marginTop: 12 },
  or: { marginTop: 28, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rule: { flex: 1, height: 1, backgroundColor: colors.line },
  input: {
    marginTop: 14,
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
