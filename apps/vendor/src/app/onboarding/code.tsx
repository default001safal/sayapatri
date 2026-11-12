import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';

import { AppText } from '@/components/AppText';
import { TextButton } from '@/components/buttons';
import { OnboardingScreen } from '@/components/onboarding';
import { sendCode, verifyCode } from '@/lib/auth';
import { claimListing, completeOnboarding, hasBusiness } from '@/data/sync';
import { DEMO } from '@/lib/mode';
import { track } from '@/lib/track';
import { sendForReview } from '@/lib/review';
import { readyToSubmit, useBusiness } from '@/store/business';
import { colors, radius } from '@/theme/tokens';

const LENGTH = 6;

/** Six-digit code with autofill. In demo mode (no SMS set up yet) any six digits work. */
export default function CodeStep() {
  const { to, e164, returning, claim } = useLocalSearchParams<{ to?: string; e164?: string; returning?: string; claim?: string }>();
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
      setError(result.message);
      return;
    }
    track('signed_in', { returning: Boolean(returning), claim: Boolean(claim) });
    const b = useBusiness.getState();
    if (claim) {
      const claimed = await claimListing(claim);
      setBusy(false);
      if (claimed === 'ok') router.replace('/');
      // Signed in now, so another try at the code claims straight away.
      else router.replace({ pathname: '/onboarding/claim', params: { code: claim, error: claimed === 'nomatch' ? 'nomatch' : undefined } });
      return;
    }
    if (returning) {
      if (!(await hasBusiness())) {
        setBusy(false);
        b.showToast({ text: 'There’s no business on this number yet. Tell us about yours.', icon: 'information-circle' });
        router.replace('/onboarding/business');
        return;
      }
      if (DEMO) b.finishOnboarding();
      const owner = useBusiness.getState().owner;
      b.showToast({ text: owner ? `Welcome back, ${owner}.` : 'Welcome back.', icon: 'checkmark-badge-01' });
      setBusy(false);
      router.replace('/');
      return;
    }
    const send = readyToSubmit(b.verification);
    const ok = await completeOnboarding(send);
    setBusy(false);
    if (!ok) return;
    if (send && DEMO) sendForReview(9000);
    b.showToast({
      text: send ? 'Sent for review. We’ll text you within two working days.' : 'You’re in. Finish verification from Business when you’re ready.',
      icon: 'checkmark-badge-01',
    });
    router.replace('/');
  };

  return (
    <OnboardingScreen
      step={claim ? 3 : returning ? 1 : 4}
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
          onPress={() => {
            setLeft(24);
            if (e164) sendCode(e164);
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
  box: { width: 48, height: 58, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  boxOn: { borderWidth: 1.5, borderColor: colors.ink },
  boxError: { borderColor: colors.sindoor },
  caret: { width: 2, height: 26, backgroundColor: colors.ink },
  resend: { marginTop: 18 },
  resendBtn: { marginTop: 6, alignSelf: 'flex-start' },
});
