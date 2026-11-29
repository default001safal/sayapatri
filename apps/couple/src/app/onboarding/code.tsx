import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';

import { AppText } from '@/components/AppText';
import { TextButton } from '@/components/buttons';
import { OnboardingScreen, stepOf } from '@/components/onboarding';
import { loadEverything } from '@/data/sync';
import { EMAIL_CODE_LENGTH, sendCode, sendEmailCode, verifyCode, verifyEmailCode } from '@/lib/auth';
import { useFamily } from '@/store/family';
import { usePlanner } from '@/store/planner';
import { colors, radius } from '@/theme/tokens';

/** The code from a text or an email, with autofill. In demo mode any digits work. */
export default function CodeScreen() {
  const kind = usePlanner((s) => s.kind);
  const { to, e164, email } = useLocalSearchParams<{ to?: string; e164?: string; email?: string }>();
  const LENGTH = email ? EMAIL_CODE_LENGTH : 6;
  const [code, setCode] = useState('');
  const [left, setLeft] = useState(24);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<TextInputInstance>(null);

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const verify = async (value = code) => {
    if (busy) return;
    setBusy(true);
    const result = email ? await verifyEmailCode(email, value) : await verifyCode(e164 ?? '', value);
    if (!result.ok) {
      setBusy(false);
      return setError(result.message);
    }
    // A couple who already has a wedding (a new phone, or signing back in) goes straight to it:
    // loading it opens the app. Everyone else finishes onboarding.
    await loadEverything();
    setBusy(false);
    if (!usePlanner.getState().onboarded) router.push(useFamily.getState().joining ? '/onboarding/join' : '/onboarding/ready');
    // Signing back in on a plan that's already saved: loadEverything has it, so open the app.
    else router.replace('/');
  };

  return (
    <OnboardingScreen
      step={stepOf('signin', kind)}
      eyebrow="कोड हाल्नुहोस्"
      title="Enter the code"
      lead={`We sent ${LENGTH} digits to ${to ?? (email ? 'your email' : 'your phone')}.${email ? ' Check spam if it isn’t there in a minute.' : ''}`}
      cta={busy ? 'Checking…' : 'Verify'}
      ctaDisabled={code.length < LENGTH || busy}
      onNext={() => verify()}>
      <TextButton label={email ? 'Change email' : 'Change number'} onPress={() => router.back()} style={styles.change} />
      <TextInput
        ref={input}
        accessibilityLabel={`${LENGTH}-digit code`}
        value={code}
        onChangeText={(t) => {
          const next = t.replace(/\D/g, '').slice(0, LENGTH);
          setCode(next);
          setError('');
          if (next.length === LENGTH) setTimeout(() => verify(next), 250);
        }}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        autoFocus
        caretHidden
        style={styles.hidden}
      />
      <Pressable accessible={false} onPress={() => input.current?.focus()} style={styles.boxes}>
        {Array.from({ length: LENGTH }, (_, i) => {
          const active = i === Math.min(code.length, LENGTH - 1);
          return (
            <View key={i} style={[styles.box, active && styles.boxOn, error ? styles.boxError : null]}>
              {code[i] ? (
                <AppText size={26} weight="bold" lineHeight={30}>
                  {code[i]}
                </AppText>
              ) : active ? (
                <View style={styles.caret} />
              ) : null}
            </View>
          );
        })}
      </Pressable>
      {error ? (
        <AppText size={14} color={colors.sindoor} style={styles.resend}>
          {error}
        </AppText>
      ) : null}
      {left > 0 ? (
        <AppText size={14} color={colors.muted} style={styles.resend}>
          {`Resend code in 0:${String(left).padStart(2, '0')}`}
        </AppText>
      ) : (
        <TextButton
          label="Resend code"
          onPress={async () => {
            setLeft(24);
            setError('');
            if (!e164 && !email) return;
            const result = email ? await sendEmailCode(email) : await sendCode(e164!);
            if (!result.ok) setError(result.message);
          }}
          style={styles.resendBtn}
        />
      )}
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  change: { alignSelf: 'flex-start' },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  boxes: { marginTop: 14, flexDirection: 'row', gap: 8 },
  // Six boxes for a text, up to ten for an email code: they share the width.
  box: {
    flex: 1,
    maxWidth: 52,
    height: 58,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { borderWidth: 1.5, borderColor: colors.ink },
  boxError: { borderColor: colors.sindoor },
  caret: { width: 2, height: 26, backgroundColor: colors.ink },
  resend: { marginTop: 18 },
  resendBtn: { marginTop: 6, alignSelf: 'flex-start' },
});
