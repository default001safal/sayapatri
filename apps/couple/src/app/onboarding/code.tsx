import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';

import { AppText } from '@/components/AppText';
import { TextButton } from '@/components/buttons';
import { OnboardingScreen } from '@/components/onboarding';
import { loadEverything } from '@/data/sync';
import { sendCode, verifyCode } from '@/lib/auth';
import { usePlanner } from '@/store/planner';
import { colors, radius } from '@/theme/tokens';

const LENGTH = 6;

/** Six-digit code with autofill. In demo mode any six digits work. */
export default function CodeScreen() {
  const { to, e164 } = useLocalSearchParams<{ to?: string; e164?: string }>();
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
    const result = await verifyCode(e164 ?? '', value);
    if (!result.ok) {
      setBusy(false);
      return setError(result.message);
    }
    // A couple who already has a wedding (a new phone, or signing back in) goes straight to it:
    // loading it opens the app. Everyone else finishes onboarding.
    await loadEverything();
    setBusy(false);
    if (!usePlanner.getState().onboarded) router.push('/onboarding/ready');
  };

  return (
    <OnboardingScreen
      step={6}
      eyebrow="कोड हाल्नुहोस्"
      title="Enter the code"
      lead={`We sent ${LENGTH} digits to ${to ?? 'your phone'}.`}
      cta={busy ? 'Checking…' : 'Verify'}
      ctaDisabled={code.length < LENGTH || busy}
      onNext={() => verify()}>
      <TextButton label="Change number" onPress={() => router.back()} style={styles.change} />
      <TextInput
        ref={input}
        accessibilityLabel="6-digit code"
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
            if (!e164) return;
            const result = await sendCode(e164);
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
  boxes: { marginTop: 14, flexDirection: 'row', justifyContent: 'space-between' },
  box: {
    width: 48,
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
