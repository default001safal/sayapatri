import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { SecondaryButton, TextButton } from '@/components/buttons';
import { Icon } from '@/components/Icon';
import { OnboardingScreen, stepOf } from '@/components/onboarding';
import { DIAL_CODES } from '@/data/places';
import { loadEverything } from '@/data/sync';
import { isEmail, sendCode, sendEmailCode, SIGN_IN, signInWithGoogle, toE164, useGoogleSignIn } from '@/lib/auth';
import { track } from '@/lib/track';
import { useFamily } from '@/store/family';
import { usePlanner } from '@/store/planner';
import { colors, fonts, radius } from '@/theme/tokens';

/**
 * Saving the plan: Google in one tap, or a code by email (or by text, once SMS is switched on).
 * Asked last, once the plan is worth saving.
 */
export default function PhoneScreen() {
  const kind = usePlanner((s) => s.kind);
  const { phone, update, abroad, livesIn } = usePlanner();
  // Nepal, unless they told us they're planning from abroad (the same rule as Settings).
  const [dial, setDial] = useState(() => {
    const i = DIAL_CODES.findIndex((d) => (abroad ? d.name === livesIn : d.id === 'NP'));
    return i >= 0 ? i : DIAL_CODES.findIndex((d) => d.id === 'NP');
  });
  // A texted code when SMS is on (most couples in Nepal reach for their number), else email.
  const [by, setBy] = useState<'email' | 'phone'>(SIGN_IN.phone || !SIGN_IN.email ? 'phone' : 'email');
  const [email, setEmail] = useState('');
  const [focused, setFocused] = useState(false);
  const d = DIAL_CODES[dial];
  const digits = phone.replace(/\D/g, '');
  const [sending, setSending] = useState(false);
  const [google, setGoogle] = useState(false);
  const [error, setError] = useState('');
  const both = SIGN_IN.email && SIGN_IN.phone;
  const googleOn = useGoogleSignIn();
  const ready = by === 'email' ? isEmail(email) : digits.length >= 7;
  // Joining the family's plan rather than starting one.
  const joining = useFamily((s) => s.joining);

  const next = async () => {
    setSending(true);
    setError('');
    if (by === 'email') {
      const result = await sendEmailCode(email);
      setSending(false);
      if (!result.ok) return setError(result.message);
      router.push({ pathname: '/onboarding/code', params: { to: email.trim(), email: email.trim() } });
      return;
    }
    const e164 = toE164(d.code, phone);
    const result = await sendCode(e164);
    setSending(false);
    if (!result.ok) return setError(result.message);
    router.push({ pathname: '/onboarding/code', params: { to: `${d.code} ${phone}`, e164 } });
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
    track('signed_in', { with: 'google' });
    // The browser's link back may still be settling the screen underneath; let it.
    await new Promise((r) => setTimeout(r, 300));
    await loadEverything();
    setGoogle(false);
    if (!usePlanner.getState().onboarded) router.push(useFamily.getState().joining ? '/onboarding/join' : '/onboarding/ready');
  };

  return (
    <OnboardingScreen
      step={stepOf('signin', kind)}
      eyebrow={joining ? 'परिवारसँगै' : 'योजना बचाऊँ'}
      title={joining ? 'Sign in to join' : 'Save your plan'}
      lead={
        joining
          ? `So the couple knows it’s you. Then you’ll see their plan. Vendors never see your ${by === 'email' ? 'email' : 'number'}.`
          : `Sign in so your plan is on any phone you use. Vendors never see your ${by === 'email' ? 'email' : 'number'} unless you give it to them.`
      }
      cta={sending ? 'Sending…' : 'Send code'}
      ctaDisabled={!ready || sending || google}
      onNext={next}>
      {googleOn ? (
        <>
          <SecondaryButton label={google ? 'Opening Google…' : 'Continue with Google'} icon="google" onPress={google ? undefined : withGoogle} style={styles.google} />
          <View style={styles.or} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={styles.rule} />
            <AppText size={13} color={colors.muted}>
              {`or get a code by ${by === 'email' ? 'email' : 'text'}`}
            </AppText>
            <View style={styles.rule} />
          </View>
        </>
      ) : null}
      {by === 'email' ? (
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
            style={[styles.input, styles.full, (focused || email.length > 0) && styles.inputOn]}
          />
        </>
      ) : (
        <>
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
              onChangeText={(t) => {
                update({ phone: t });
                setError('');
              }}
              keyboardType="phone-pad"
              autoComplete="tel-national"
              textContentType="telephoneNumber"
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              style={[styles.input, (focused || digits.length > 0) && styles.inputOn]}
            />
          </View>
        </>
      )}
      {error ? (
        <AppText size={14} color={colors.sindoor} accessibilityLiveRegion="polite" style={styles.hint}>
          {error}
        </AppText>
      ) : by === 'phone' && d.id !== 'NP' ? (
        <AppText size={13} color={colors.muted} style={styles.hint}>
          Planning with a Nepal number? Choose +977.
        </AppText>
      ) : null}
      {both ? (
        <TextButton
          label={by === 'email' ? 'Use my phone number instead' : 'Use my email instead'}
          onPress={() => {
            setBy(by === 'email' ? 'phone' : 'email');
            setError('');
          }}
          style={styles.switch}
        />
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
  full: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', marginTop: 8 },
  hint: { marginTop: 8 },
  google: { marginTop: 22 },
  or: { marginTop: 22, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rule: { flex: 1, height: 1, backgroundColor: colors.line },
  switch: { marginTop: 10, alignSelf: 'flex-start' },
});
