import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { SecondaryButton, TextButton } from '@/components/buttons';
import { GoogleButton } from '@/components/GoogleButton';
import { Icon, type IconName } from '@/components/Icon';
import { OnboardingScreen, stepOf } from '@/components/onboarding';
import { DIAL_CODES } from '@/data/places';
import { afterSignIn } from '@/lib/afterSignIn';
import { isEmail, sendCode, sendEmailCode, SIGN_IN, signInWithGoogle, toE164, useGoogleSignIn } from '@/lib/auth';
import { DEMO } from '@/lib/mode';
import { useFamily } from '@/store/family';
import { usePlanner } from '@/store/planner';
import { colors, fonts, radius } from '@/theme/tokens';

/**
 * Saving the plan, asked last, once it's worth saving: Continue with Google. Texted and emailed
 * codes are parked behind EXPO_PUBLIC_SIGN_IN and come back below Google when it lists them.
 */
export default function SignInScreen() {
  const kind = usePlanner((s) => s.kind);
  const { phone, update, abroad, livesIn } = usePlanner();
  const joining = useFamily((s) => s.joining);
  const googleOn = useGoogleSignIn();
  const codes = SIGN_IN.email || SIGN_IN.phone;

  const [google, setGoogle] = useState(false);
  const [error, setError] = useState('');

  // Parked: a code by text or email. Only shown when EXPO_PUBLIC_SIGN_IN lists them.
  const [dial, setDial] = useState(() => {
    const i = DIAL_CODES.findIndex((d) => (abroad ? d.name === livesIn : d.id === 'NP'));
    return i >= 0 ? i : DIAL_CODES.findIndex((d) => d.id === 'NP');
  });
  const [by, setBy] = useState<'email' | 'phone'>(SIGN_IN.phone ? 'phone' : 'email');
  const [email, setEmail] = useState('');
  const [focused, setFocused] = useState(false);
  const [sending, setSending] = useState(false);
  const d = DIAL_CODES[dial];
  const digits = phone.replace(/\D/g, '');
  const ready = by === 'email' ? isEmail(email) : digits.length >= 7;

  const withGoogle = async () => {
    setGoogle(true);
    setError('');
    const result = await signInWithGoogle();
    if (!result.ok) {
      setGoogle(false);
      if (!('cancelled' in result)) setError(result.message);
      return;
    }
    // On a phone the browser's link back may still be settling the screen underneath; let it.
    await new Promise((r) => setTimeout(r, 300));
    await afterSignIn({ by: 'google' });
    setGoogle(false);
  };

  const sendACode = async () => {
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

  // Google switched off in Supabase, or its settings unreachable: say so rather than show nothing.
  const noWayIn = !googleOn && !codes && !DEMO;

  return (
    <OnboardingScreen
      step={stepOf('signin', kind)}
      eyebrow={joining ? 'परिवारसँगै' : 'योजना बचाऊँ'}
      title={joining ? 'Sign in to join' : 'Save your plan'}
      lead={
        joining
          ? 'So the family knows it’s you. Then their plan opens, and you can plan alongside them.'
          : 'One tap with your Google account, and your plan is safe — on this phone and any other you sign in on.'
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
            We only use your name and email. Vendors never see either unless you share them.
          </AppText>
        </View>
      }>
      <View style={styles.points}>
        <Point icon="lock-key" text="Your plan, dates and shortlist on every phone and computer you use" />
        <Point icon="user-group" text={joining ? 'See the family’s plan and vote on vendors together' : 'Bring family in to plan with you, when you’re ready'} />
        <Point icon="bubble-chat" text="Vendors reply to you here, and you can pick up where you left off" />
      </View>

      {codes ? (
        <>
          <View style={styles.or} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={styles.rule} />
            <AppText size={13} color={colors.muted}>{`or get a code by ${by === 'email' ? 'email' : 'text'}`}</AppText>
            <View style={styles.rule} />
          </View>
          {by === 'email' ? (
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
              onSubmitEditing={() => ready && sendACode()}
              style={[styles.input, styles.full, (focused || email.length > 0) && styles.inputOn]}
            />
          ) : (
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
                placeholder="Mobile number"
                placeholderTextColor={colors.placeholder}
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
          )}
          <SecondaryButton label={sending ? 'Sending…' : 'Send code'} onPress={!ready || sending ? undefined : sendACode} style={styles.send} />
          {SIGN_IN.email && SIGN_IN.phone ? (
            <TextButton
              label={by === 'email' ? 'Use my phone number instead' : 'Use my email instead'}
              onPress={() => {
                setBy(by === 'email' ? 'phone' : 'email');
                setError('');
              }}
              style={styles.switch}
            />
          ) : null}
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
  or: { marginTop: 28, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rule: { flex: 1, height: 1, backgroundColor: colors.line },
  row: { marginTop: 14, flexDirection: 'row', gap: 8 },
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
  full: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', marginTop: 14 },
  send: { marginTop: 12 },
  switch: { marginTop: 10, alignSelf: 'flex-start' },
});
